/**
 * Job Match Analyzer: keyword- and rule-based comparison of a job
 * description with the text of a resume. No AI, no network: every result
 * comes from the rules below and can be traced back to words in the two texts.
 *
 * Scores (0–100):
 * - Technical skills: skills from the fixed list (skillCatalog.js) found in
 *   the job. Required ones weigh 2, preferred (nice to have) ones 1. A skill
 *   counts when the resume names it, or names a more specific skill that
 *   shows it (Postman shows API Testing). Soft skills are listed, not scored.
 * - Experience: years the resume shows ÷ the minimum years the job asks for,
 *   capped at 100. Left out when either side has no years.
 * - Keywords: share of the job's most frequent other words and phrases that
 *   also appear in the resume.
 * - Overall: 50% skills, 25% experience, 25% keywords, re-weighted over the
 *   parts that could be worked out.
 *
 * Recommendations only point at what the resume already shows, or ask the
 * user to add something *if it is true*. Nothing is invented.
 */
import { SKILLS, SKILL_BY_ID } from './skillCatalog.js';
import { ENGINE_VERSION, jobKey, normalize } from './matchText.js';

export { ENGINE_VERSION, jobKey, normalize };

export const WEIGHTS = { skills: 50, experience: 25, keywords: 25 };
export const JD_MIN_WORDS = 30;
export const JD_MAX = 30000;
export const FIELD_MAX = 120;
export const KEYWORDS_MIN = 5;

// ---------- Text helpers ----------

const escapeRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const termCache = new Map();
/** Whole-word, case-insensitive pattern for a phrase; also matches a plural "s". */
function termRegex(phrase) {
  if (!termCache.has(phrase)) {
    const body = escapeRe(phrase).replace(/\\?\s+/g, '[\\s-]+');
    const plural = /[a-z]$/.test(phrase) && phrase.length > 3 ? '(?:e?s)?' : '';
    termCache.set(phrase, new RegExp(`(?<![a-z0-9#+.])${body}${plural}(?![a-z0-9#+])`, 'g'));
  }
  const re = termCache.get(phrase);
  re.lastIndex = 0;
  return re;
}
const countTerm = (text, phrase) => (text.match(termRegex(phrase)) || []).length;

/**
 * Text split into short pieces: lines, and long lines into sentences.
 * With `joinWrapped`, a long line that stops mid-sentence is joined to the
 * next one (PDF text wraps sentences across lines).
 */
function segments(original, { joinWrapped = false } = {}) {
  const lines = [];
  for (const raw of String(original || '').replace(/\r\n?/g, '\n').split('\n')) {
    const bullet = /^\s*[•▪◦●■*\-–—>·]/.test(raw);
    const line = raw.replace(/^[\s•▪◦●■*\-–—>·]+/, '').trim();
    if (!line) { lines.push(null); continue; }
    const prev = lines[lines.length - 1];
    if (joinWrapped && prev && !bullet && prev.length >= 60 && !/[.:;!?]$/.test(prev) && !/^[A-Z][A-Za-z ]{0,30}$/.test(line)) {
      lines[lines.length - 1] = `${prev} ${line}`;
    } else lines.push(line);
  }
  const out = [];
  for (const line of lines) {
    if (!line) continue;
    if (line.length > 220) out.push(...line.split(/(?<=[.;!?])\s+(?=[A-Z(])/).map((s) => s.trim()).filter(Boolean));
    else out.push(line);
  }
  return out.map((text) => ({ text, norm: normalize(text) }));
}

const STOP = new Set(`a about above across after again against all also am an and any are as at be because been before being below between both but by can could did do does doing down during each few for from further had has have having he her here hers him his how i if in into is it its itself just me more most my no nor not now of off on once only or other our ours out over own same she should so some such than that the their them then there these they this those through to too under until up very was we were what when where which while who whom why will with would you your yours yourself etc e.g i.e via per within without upon onto among including include includes like well able must may might shall need needs needed get gets got make makes made`.split(/\s+/));
const GENERIC = new Set(`experience experiences experienced year years yrs work working works worked team teams role roles candidate candidates ability abilities strong good great excellent solid proven knowledge skills skill understanding using use used company opportunity opportunities join looking ensure ensuring across new high key plus preferred required requirement requirements responsibilities responsibility qualifications qualification job jobs position apply benefits environment related relevant various day days time times one two three four five six seven eight nine ten first based level levels help helps including within least minimum maximum us we our you your they their best part full hands-on hands familiarity exposure nice have bonus desired desirable similar equivalent field fields degree bachelor bachelors master masters other others etc via way ways world people culture mission salary location remote hybrid onsite office offer offers looking seeking want wants like learn learning growth grow career careers apply applying application applications employer equal diverse diversity inclusion competitive package collaborative senior junior mid-level principal fast-paced dynamic passionate passion motivated self-motivated individual ideal ideally plus bonus must-have nice-to-have`.split(/\s+/));

function stem(w) {
  if (w.length > 5 && w.endsWith('ies')) return `${w.slice(0, -3)}y`;
  if (w.length > 5 && w.endsWith('ing')) return w.slice(0, -3);
  if (w.length > 4 && w.endsWith('ed')) return w.slice(0, -2);
  if (w.length > 4 && w.endsWith('es') && /(ss|sh|ch|x|z)es$/.test(w)) return w.slice(0, -2);
  if (w.length > 3 && w.endsWith('s') && !w.endsWith('ss')) return w.slice(0, -1);
  return w;
}
const words = (norm) => norm.match(/[a-z][a-z0-9+#.-]*[a-z0-9+#]|[a-z]/g) || [];
const VERBS = new Set(`build builds building built drive drives driving execute executes executing improve improves improving write writes writing design designs designing maintain maintains maintaining develop develops developing create creates creating run runs running report reports reporting perform performs performing support supports supporting manage manages managing lead leads leading deliver delivers delivering help helps identify identifies define defines review reviews reviewing participate participates contribute contributes partner partners own owns owning implement implements implementing provide provides providing collaborate collaborates collaborating communicate understand drive take takes make set sets keep keeps think thrive enjoy love`.split(/\s+/));
const contentWord = (w) => w.length >= 3 && !STOP.has(w) && !GENERIC.has(w) && !VERBS.has(w) && !/^\d/.test(w);

// ---------- Job description structure ----------
const H_PREFERRED = /nice[- ]to[- ]have|preferred|bonus|good[- ]to[- ]have|desirable|desired|\bplus\b|advantage|optional/;
const H_REQUIRED = /requirement|required|must[- ]have|qualification|what you('|’)?ll (bring|need)|what you (bring|need)|what we('|’)?re looking for|what we are looking for|skills|experience|who you are|you have|about you|eligibility|essential|competenc|technical stack|tech stack/;
const H_RESP = /responsibilit|what you('|’)?ll do|what you will do|what you('|’)?ll be doing|duties|your role|the role|key tasks|day[- ]to[- ]day|in this role|you will|accountabilit|job description|role overview|what the job involves/;
const H_OTHER = /about (us|the company|the team|our)|benefits|perks|what we offer|why (join|work)|compensation|salary|equal (opportunity|employment)|how to apply|our (culture|values|mission)|who we are/;
const INLINE_PREFERRED = /nice to have|nice-to-have|preferred|is a plus|are a plus|a plus\b|bonus|good to have|desirable|added advantage|an advantage|would be great|ideally|familiarity with|exposure to/;

function headingKind(seg) {
  const t = seg.text;
  if (t.length > 70 || /[.!?]$/.test(t)) return null;
  const n = seg.norm.replace(/[:\-–—]+$/, '').trim();
  const looksHeading = /:$/.test(t) || t === t.toUpperCase() || n.split(/\s+/).length <= 6;
  if (!looksHeading) return null;
  if (H_OTHER.test(n)) return 'other';
  if (H_PREFERRED.test(n)) return 'preferred';
  if (H_RESP.test(n)) return 'responsibilities';
  if (H_REQUIRED.test(n)) return 'required';
  return null;
}

/** Each piece of the job with its section: required | preferred | responsibilities | other | body. */
function structureJob(text) {
  let section = 'body';
  return segments(text).map((seg) => {
    const kind = headingKind(seg);
    if (kind && seg.text.length <= 70 && (/:$/.test(seg.text) || seg.text.split(/\s+/).length <= 6)) {
      section = kind;
      return { ...seg, section, heading: true };
    }
    return { ...seg, section, heading: false };
  });
}

// ---------- Skills ----------
function skillHits(norm) {
  const hits = new Map(); // id -> { count, term }
  for (const s of SKILLS) {
    let count = 0;
    let term = '';
    for (const alias of s.aliases) {
      const n = countTerm(norm, alias);
      if (n) { count += n; if (!term) term = alias; }
    }
    if (count) hits.set(s.id, { count, term });
  }
  // A longer skill name that contains a shorter one ("selenium grid" vs "selenium") is fine:
  // both are real mentions. "REST Assured" also contains "rest": REST APIs needs "rest api" or "restful".
  return hits;
}

/** The original spelling of a term in a text, for display ("Selenium WebDriver"). */
function originalTerm(original, norm, alias) {
  const re = termRegex(alias);
  const m = re.exec(norm);
  if (!m) return alias;
  return (String(original).replace(/\r\n?/g, '\n').slice(m.index, m.index + m[0].length) || alias).replace(/\s+/g, ' ');
}

function jobSkills(jobSegs) {
  const found = new Map();
  for (const seg of jobSegs) {
    if (seg.section === 'other') continue;
    const inlinePreferred = INLINE_PREFERRED.test(seg.norm);
    const level = seg.section === 'preferred' || inlinePreferred ? 'preferred' : 'required';
    for (const [id, hit] of skillHits(seg.norm)) {
      const cur = found.get(id) || { id, count: 0, level: 'preferred', alias: hit.term, segText: seg.text };
      cur.count += hit.count;
      if (level === 'required') cur.level = 'required';
      found.set(id, cur);
    }
  }
  return found;
}

function isListLine(text) {
  const separators = (text.match(/[,|;•·]/g) || []).length;
  if (separators < 3) return false;
  const parts = text.split(/[,|;•·]/).map((p) => p.trim()).filter(Boolean);
  return parts.length && parts.reduce((n, p) => n + p.length, 0) / parts.length < 28;
}

// ---------- Experience ----------
const MONTHS = { jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11 };
const MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DATE_RE = `(?:${MONTH_RE}\\.?,?\\s*(\\d{4})|(\\d{1,2})[/.](\\d{4})|(\\d{4}))`;
const RANGE_RE = new RegExp(`${DATE_RE}\\s*(?:-+|to|until|till)\\s*(?:${DATE_RE}|(present|current|now|today|till date|to date|ongoing|date))`, 'g');
const EDU_LINE = /\b(b\.?\s?tech|b\.?\s?e\b|bachelor|master|m\.?\s?tech|mca|bca|b\.?\s?sc|m\.?\s?sc|mba|ph\.?\s?d|degree|university|college|school|institute|diploma|hsc|ssc|cgpa|gpa|class (x|xii|10|12)|12th|10th|graduat|education|academic|course|certificat)/;

function monthIndex(m, fromIdx) {
  // groups: monthName, yearAfterMonth, numMonth, yearAfterNum, yearOnly
  const [name, y1, num, y2, y3] = m.slice(fromIdx, fromIdx + 5);
  if (name && y1) return { y: Number(y1), mo: MONTHS[name.slice(0, 3)] ?? 0, exact: true };
  if (num && y2) return { y: Number(y2), mo: Math.min(Math.max(Number(num) - 1, 0), 11), exact: true };
  if (y3) return { y: Number(y3), mo: 0, exact: false };
  return null;
}

function resumeExperience(resumeSegs, now) {
  const nowIdx = now.getFullYear() * 12 + now.getMonth();
  // Stated total ("6 years of experience", "over 5 years in software testing")
  let explicit = null;
  const statedRe = /(?:over|more than|nearly|almost|around|about)?\s*(\d{1,2}(?:\.\d)?)\s*\+?\s*(?:years?|yrs?)(?:\s+(?:and\s+)?\d{1,2}\s+months?)?\s+(?:of\s+)?(?:[a-z/&-]+\s+){0,4}?(?:experience|exp\b|in (?:the )?(?:software|it|qa|testing|quality|industry))/;
  for (const seg of resumeSegs) {
    const m = statedRe.exec(seg.norm);
    if (m) {
      const y = Number(m[1]);
      if (y > 0 && y <= 45 && (!explicit || y > explicit.years)) explicit = { years: y, text: seg.text };
    }
  }
  // Date ranges of roles (education lines left out)
  const ranges = [];
  resumeSegs.forEach((seg, i) => {
    RANGE_RE.lastIndex = 0;
    let m;
    while ((m = RANGE_RE.exec(seg.norm))) {
      const around = `${resumeSegs[i - 1]?.norm || ''} ${seg.norm}`;
      if (EDU_LINE.test(around) && !/\b(engineer|tester|analyst|developer|intern|lead|manager|consultant|associate|specialist|qa)\b/.test(seg.norm)) continue;
      const start = monthIndex(m, 1);
      const endDate = monthIndex(m, 6);
      const open = Boolean(m[11]);
      if (!start) continue;
      const s = start.y * 12 + start.mo;
      let e;
      if (open) e = nowIdx;
      else if (endDate) e = endDate.y * 12 + (endDate.exact ? endDate.mo : (start.exact ? start.mo : 0));
      else continue;
      if (start.y < 1970 || s > nowIdx || e < s || e > nowIdx + 1 || e - s > 45 * 12) continue;
      ranges.push({ start: s, end: Math.min(e, nowIdx), text: seg.text.slice(0, 160), match: m[0] });
    }
  });
  // Merge overlaps
  const sorted = [...ranges].sort((a, b) => a.start - b.start);
  let total = 0;
  let curS = null;
  let curE = null;
  for (const r of sorted) {
    if (curS === null) { curS = r.start; curE = r.end; continue; }
    if (r.start <= curE) curE = Math.max(curE, r.end);
    else { total += curE - curS; curS = r.start; curE = r.end; }
  }
  if (curS !== null) total += curE - curS;
  const fromDates = ranges.length ? Math.round((total / 12) * 10) / 10 : null;
  const years = explicit ? explicit.years : fromDates;
  return {
    years,
    source: explicit ? 'stated' : fromDates !== null ? 'dates' : 'none',
    explicit,
    fromDates,
    ranges: ranges.map((r) => ({ text: r.text, match: r.match, months: r.end - r.start })),
  };
}

function jobExperience(jobSegs) {
  const reqs = [];
  const rangeRe = /(\d{1,2})\s*\+?\s*(?:-|to)\s*(\d{1,2})\s*\+?\s*(?:years?|yrs?)/g;
  const singleRe = /(?:minimum(?:\s+of)?|at least|min\.?)?\s*(\d{1,2})\s*\+?\s*(?:years?|yrs?)/g;
  for (const seg of jobSegs) {
    if (seg.section === 'other' || !/experience|\bexp\b|years? (in|of|with|working)|yrs/.test(seg.norm)) continue;
    let found = false;
    let m;
    rangeRe.lastIndex = 0;
    while ((m = rangeRe.exec(seg.norm))) {
      const min = Number(m[1]);
      if (min > 0 && min <= 30) { reqs.push({ text: seg.text, min, max: Number(m[2]) }); found = true; }
    }
    if (found) continue;
    singleRe.lastIndex = 0;
    while ((m = singleRe.exec(seg.norm))) {
      const min = Number(m[1]);
      if (min > 0 && min <= 30) reqs.push({ text: seg.text, min, max: null });
    }
  }
  const required = reqs.length ? Math.max(...reqs.map((r) => r.min)) : null;
  const byText = new Map();
  for (const r of reqs) if (!byText.has(r.text) || byText.get(r.text).min < r.min) byText.set(r.text, r);
  return { requirements: [...byText.values()].slice(0, 6), required };
}

// ---------- Education ----------
const EDU_LEVELS = [
  { level: 3, label: 'Doctorate', re: /\b(ph\.?\s?d|doctorate|doctoral)\b/ },
  { level: 2, label: "Master's degree", re: /\b(master'?s?|m\.?\s?tech|m\.\s?e\.|m\.?\s?sc|mca|mba|m\.s\.|ms in|m\.?s\. in)\b/ },
  { level: 1, label: "Bachelor's degree", re: /\b(bachelor'?s?|b\.?\s?tech|b\.\s?e\.|\bbe in\b|b\.?\s?sc|bca|b\.?\s?com|b\.s\.|bs in|undergraduate degree|graduate degree|engineering degree|degree in|university degree|college degree)\b/ },
  { level: 0.5, label: 'Diploma', re: /\b(diploma)\b/ },
];
function findEducation(segs, mode) {
  const hits = [];
  for (const seg of segs) {
    for (const l of EDU_LEVELS) {
      if (l.re.test(seg.norm)) hits.push({ level: l.level, label: l.label, text: seg.text.slice(0, 200), norm: seg.norm });
    }
  }
  if (!hits.length) return null;
  // The job's lowest accepted level ("Bachelor's or Master's" -> Bachelor's); the resume's highest.
  const pick = hits.reduce((a, b) => (mode === 'min' ? (b.level < a.level ? b : a) : (b.level > a.level ? b : a)));
  return { level: pick.level, label: pick.label, text: pick.text, equivalent: mode === 'min' && hits.some((h) => /equivalent|or related experience|or similar experience/.test(h.norm)) };
}

// ---------- Keywords ----------
function jobKeywords(jobSegs, skillAliasWords, exclude = new Set()) {
  const uni = new Map();
  const bi = new Map();
  for (const seg of jobSegs) {
    if (seg.heading || seg.section === 'other') continue;
    const ws = words(seg.norm);
    for (let k = 0; k < ws.length; k += 1) {
      const w = ws[k];
      if (!contentWord(w) || skillAliasWords.has(w) || exclude.has(w)) continue;
      const s = stem(w);
      const u = uni.get(s) || { term: w, count: 0 };
      u.count += 1;
      uni.set(s, u);
      const n = ws[k + 1];
      if (n && contentWord(n) && !skillAliasWords.has(n) && !exclude.has(n)) {
        const key = `${s} ${stem(n)}`;
        const b = bi.get(key) || { term: `${w} ${n}`, count: 0 };
        b.count += 1;
        bi.set(key, b);
      }
    }
  }
  // Repeated phrases, then repeated words, then (to reach about 10) single phrases and words.
  const chosen = [];
  const used = new Set();
  const byCount = (a, b) => b[1].count - a[1].count || a[1].term.localeCompare(b[1].term);
  const take = (list, limit, isBigram) => {
    for (const [key, v] of list) {
      if (chosen.length >= limit) return;
      if (isBigram ? key.split(' ').every((w) => used.has(w)) : used.has(key)) continue;
      chosen.push({ key, term: v.term, count: v.count });
      key.split(' ').forEach((w) => used.add(w));
    }
  };
  take([...bi].filter(([, b]) => b.count >= 2).sort(byCount), 6, true);
  take([...uni].filter(([, u]) => u.count >= 2).sort(byCount), 15, false);
  take([...bi].filter(([, b]) => b.count === 1).sort(byCount), 10, true);
  take([...uni].filter(([, u]) => u.count === 1).sort(byCount), 10, false);
  return chosen;
}

function stemStream(norm) {
  return ` ${words(norm).map(stem).join(' ')} `;
}

// ---------- Main ----------
export function validateAnalysisInput(f) {
  const errors = {};
  const jd = String(f.jobDescription || '').trim();
  const n = (jd.match(/\S+/g) || []).length;
  if (!jd) errors.jobDescription = 'Paste the job description.';
  else if (n < JD_MIN_WORDS) errors.jobDescription = `Paste the full job description (at least ${JD_MIN_WORDS} words; this has ${n}).`;
  else if (jd.length > JD_MAX) errors.jobDescription = `Keep the job description under ${JD_MAX.toLocaleString()} characters.`;
  if (!f.resumeId) errors.resumeId = 'Choose a resume from My Resumes.';
  for (const k of ['jobTitle', 'company']) if (String(f[k] || '').trim().length > FIELD_MAX) errors[k] = `Keep this under ${FIELD_MAX} characters.`;
  return errors;
}


const pct = (x) => Math.round(x * 100);
const uniqueBy = (list, key) => { const seen = new Set(); return list.filter((x) => { const k = key(x); if (seen.has(k)) return false; seen.add(k); return true; }); };
export function scoreBand(v) {
  if (v === null || v === undefined) return { label: 'Not scored', tone: 'neutral' };
  if (v >= 75) return { label: 'Strong match', tone: 'success' };
  if (v >= 50) return { label: 'Partial match', tone: 'warning' };
  return { label: 'Low match', tone: 'danger' };
}

/**
 * Compare a job description with resume text.
 * @returns a plain, serialisable result (see README "Analysis record").
 */
export function analyzeMatch({ jobDescription, jobTitle = '', company = '', resumeText }, now = new Date()) {
  const jobSegs = structureJob(jobDescription);
  const resumeSegs = segments(resumeText, { joinWrapped: true });
  const resumeNorm = normalize(resumeText);
  const resumeStems = stemStream(resumeNorm);

  // Skills
  const inJob = jobSkills(jobSegs);
  const inResume = skillHits(resumeNorm);
  const shownBy = new Map(); // broad id -> [specific ids in resume]
  for (const id of inResume.keys()) for (const b of SKILL_BY_ID[id].implies) shownBy.set(b, [...(shownBy.get(b) || []), id]);
  const listOnly = (alias) => {
    const lines = resumeSegs.filter((s) => countTerm(s.norm, alias));
    return lines.length > 0 && lines.every((s) => isListLine(s.text));
  };
  const skills = [...inJob.values()].map((j) => {
    const s = SKILL_BY_ID[j.id];
    const r = inResume.get(j.id);
    const via = !r ? (shownBy.get(j.id) || []).map((id) => SKILL_BY_ID[id].label) : [];
    return {
      id: j.id,
      label: s.label,
      category: s.category,
      level: j.level,
      jdCount: j.count,
      jdTerm: originalTerm(jobDescription, normalize(jobDescription), j.alias),
      status: r ? 'matched' : via.length ? 'related' : 'missing',
      resumeTerm: r ? originalTerm(resumeText, resumeNorm, r.term) : '',
      resumeCount: r?.count || 0,
      via,
      listOnly: r ? listOnly(r.term) : false,
    };
  }).sort((a, b) => (a.level === b.level ? 0 : a.level === 'required' ? -1 : 1) || b.jdCount - a.jdCount || a.label.localeCompare(b.label));

  const scored = skills.filter((s) => s.category !== 'soft');
  const weightOf = (s) => (s.level === 'required' ? 2 : 1);
  const totalWeight = scored.reduce((n, s) => n + weightOf(s), 0);
  const matchedWeight = scored.filter((s) => s.status !== 'missing').reduce((n, s) => n + weightOf(s), 0);
  const req = scored.filter((s) => s.level === 'required');
  const pref = scored.filter((s) => s.level === 'preferred');
  const skillScore = totalWeight ? pct(matchedWeight / totalWeight) : null;

  // Experience
  const jobExp = jobExperience(jobSegs);
  const resExp = resumeExperience(resumeSegs, now);
  let expScore = null;
  let expExplanation;
  if (jobExp.required === null) expExplanation = 'The job doesn’t state a number of years, so experience isn’t scored.';
  else if (resExp.years === null) expExplanation = `The job asks for ${jobExp.required}+ years, but no total years or role dates were found in your resume, so experience isn’t scored.`;
  else {
    expScore = pct(Math.min(1, resExp.years / jobExp.required));
    expExplanation = `${resExp.source === 'stated' ? `Your resume states ${resExp.years} years` : `Your role dates add up to about ${resExp.years} years`} ÷ the ${jobExp.required} years the job asks for = ${expScore}%${resExp.years >= jobExp.required ? ' (capped at 100%)' : ''}.`;
  }

  // Keywords (words of the job that are not already skills)
  const skillAliasWords = new Set();
  for (const s of SKILLS) for (const a of s.aliases) for (const w of words(a)) skillAliasWords.add(w);
  // The company's own name is not a keyword to add to a resume.
  const companyWords = new Set(words(normalize(company)));
  const keywords = jobKeywords(jobSegs, skillAliasWords, companyWords).map((k) => ({
    term: k.term,
    count: k.count,
    present: resumeStems.includes(` ${k.key} `),
  }));
  const kwFound = keywords.filter((k) => k.present).length;
  const kwScore = keywords.length >= KEYWORDS_MIN ? pct(kwFound / keywords.length) : null;

  // Overall
  const parts = [
    { key: 'skills', label: 'Technical skills', value: skillScore, weight: WEIGHTS.skills },
    { key: 'experience', label: 'Experience', value: expScore, weight: WEIGHTS.experience },
    { key: 'keywords', label: 'Keywords', value: kwScore, weight: WEIGHTS.keywords },
  ];
  const usable = parts.filter((p) => p.value !== null);
  const usedWeight = usable.reduce((n, p) => n + p.weight, 0);
  const overall = usable.length ? Math.round(usable.reduce((n, p) => n + p.value * p.weight, 0) / usedWeight) : null;
  const overallExplanation = usable.length
    ? `(${usable.map((p) => `${p.value} × ${p.weight}%`).join(' + ')}) ÷ ${usedWeight}% = ${overall}.${usable.length < parts.length ? ` ${parts.filter((p) => p.value === null).map((p) => p.label).join(' and ')} couldn’t be worked out, so the other parts were re-weighted.` : ''}`
    : 'Nothing could be scored: no known skills, years or keywords were found in the job description.';

  // Education
  const eduJob = findEducation(jobSegs.filter((s) => s.section !== 'other'), 'min');
  const eduResume = findEducation(resumeSegs, 'max');
  let eduStatus = 'not_stated';
  if (eduJob) eduStatus = !eduResume ? 'not_found' : eduResume.level >= eduJob.level ? 'met' : 'lower';
  const strip = (e) => (e ? { level: e.level, label: e.label, text: e.text, ...(e.equivalent ? { equivalent: true } : {}) } : null);

  // Responsibilities
  let respSegs = jobSegs.filter((s) => s.section === 'responsibilities' && !s.heading);
  if (!respSegs.length) {
    const VERB = /^(design|develop|build|create|execute|perform|write|maintain|collaborate|work|lead|own|test|automate|review|analy[sz]e|participate|ensure|implement|support|mentor|drive|identify|report|define|contribute|manage|plan|prepare|conduct|investigate|validate|verify|coordinate|monitor|improve|establish|partner|communicate|track|document|deliver|set up|integrate)\b/;
    respSegs = jobSegs.filter((s) => !s.heading && s.section !== 'other' && s.section !== 'preferred' && VERB.test(s.norm));
  }
  // A posting can repeat a line (or be pasted twice): list each one once.
  const responsibilities = uniqueBy(respSegs, (seg) => seg.norm).slice(0, 12).map((seg) => {
    const ws = [...new Set(words(seg.norm).filter(contentWord).map(stem))];
    const present = ws.filter((w) => resumeStems.includes(` ${w} `));
    const segSkills = [...skillHits(seg.norm).keys()].map((id) => skills.find((s) => s.id === id)).filter(Boolean);
    const skillsMet = segSkills.filter((s) => s.status !== 'missing');
    const ratio = ws.length ? present.length / ws.length : 0;
    let coverage = 'no';
    if ((segSkills.length && skillsMet.length === segSkills.length && ratio >= 0.3) || ratio >= 0.6) coverage = 'yes';
    else if (skillsMet.length || ratio >= 0.3) coverage = 'partly';
    return { text: seg.text, skills: segSkills.map((s) => ({ label: s.label, status: s.status })), coverage };
  });

  // Relevant experience: resume lines that mention the job's skills or keywords
  const matchedSkills = skills.filter((s) => s.status === 'matched');
  const relevant = uniqueBy(resumeSegs, (seg) => seg.norm)
    .filter((s) => s.text.length >= 25 && s.text.length <= 400 && !/@|\+?\d[\d\s-]{8,}\d|linkedin\.com|github\.com/.test(s.norm) && !EDU_LINE.test(s.norm))
    .map((seg) => {
      const sk = matchedSkills.filter((s) => SKILL_BY_ID[s.id].aliases.some((a) => countTerm(seg.norm, a)));
      const kw = keywords.filter((k) => k.present && stemStream(seg.norm).includes(` ${k.term.split(' ').map(stem).join(' ')} `));
      return { text: seg.text, skills: sk.map((s) => s.label), keywords: kw.map((k) => k.term), score: sk.length * 2 + kw.length - (isListLine(seg.text) ? 3 : 0), list: isListLine(seg.text) };
    })
    .filter((r) => (r.skills.length || r.keywords.length >= 2) && !r.list)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8)
    .map(({ text, skills: sk, keywords: kw }) => ({ text, skills: sk, keywords: kw }));

  // Job title
  let titleCheck = null;
  const title = normalize(jobTitle).replace(/\b(senior|sr\.?|junior|jr\.?|lead|principal|staff|ii|iii|iv|i)\b/g, ' ').replace(/[^a-z0-9+# ]/g, ' ').replace(/\s+/g, ' ').trim();
  if (title) titleCheck = { title: jobTitle.trim(), present: resumeStems.includes(` ${words(title).map(stem).join(' ')} `) };

  const recommendations = recommend({ skills, jobExp, resExp, eduJob, eduResume, eduStatus, keywords, responsibilities, relevant, titleCheck });

  return {
    engineVersion: ENGINE_VERSION,
    scores: {
      overall: { value: overall, explanation: overallExplanation, parts },
      skills: {
        value: skillScore,
        matchedWeight,
        totalWeight,
        explanation: totalWeight
          ? `${req.filter((s) => s.status !== 'missing').length} of ${req.length} required skills × 2 points + ${pref.filter((s) => s.status !== 'missing').length} of ${pref.length} preferred × 1 point = ${matchedWeight} of ${totalWeight} points = ${skillScore}%. A skill counts when your resume names it or a more specific skill that shows it.`
          : 'No skills from the analyzer’s list were found in the job description, so this isn’t scored.',
      },
      experience: { value: expScore, required: jobExp.required, years: resExp.years, source: resExp.source, explanation: expExplanation },
      keywords: {
        value: kwScore,
        found: kwFound,
        total: keywords.length,
        explanation: keywords.length >= KEYWORDS_MIN
          ? `${kwFound} of the job’s ${keywords.length} most frequent other words and phrases appear in your resume = ${kwScore}%. Word endings are ignored (test, tests, testing).`
          : `Only ${keywords.length} job word${keywords.length === 1 ? '' : 's'} beyond the skills were found, too few to score fairly (at least ${KEYWORDS_MIN} are needed). They’re still listed below.`,
      },
    },
    skills,
    experience: { requirements: jobExp.requirements, required: jobExp.required, resume: resExp },
    education: { required: strip(eduJob), resume: strip(eduResume), status: eduStatus },
    responsibilities,
    keywords,
    relevantExperience: relevant,
    titleCheck,
    recommendations,
    stats: { jobWords: words(normalize(jobDescription)).length, resumeWords: words(resumeNorm).length },
  };
}

// ---------- Recommendations ----------
function recommend({ skills, jobExp, resExp, eduJob, eduResume, eduStatus, keywords, responsibilities, relevant, titleCheck }) {
  const highlight = [];
  const wording = [];
  const experience = [];
  const gaps = [];
  const technical = skills.filter((s) => s.category !== 'soft');

  const shown = [];
  for (const s of technical.filter((x) => x.status === 'matched')) {
    if (s.listOnly) highlight.push(`${s.label}: it’s only in a skills list in your resume. The job mentions it ${s.jdCount === 1 ? 'once' : `${s.jdCount} times`}; show it in a role or project where you used it.`);
    else if (s.resumeCount === 1 && s.jdCount >= 2) highlight.push(`${s.label}: mentioned once in your resume and ${s.jdCount} times in the job. If it’s a strength, describe what you did with it.`);
    else if (s.level === 'required') shown.push(s.label);
    if (s.resumeTerm && stemStream(normalize(s.resumeTerm)) !== stemStream(normalize(s.jdTerm)) && !s.listOnly) {
      wording.push(`The job writes “${s.jdTerm}”; your resume writes “${s.resumeTerm}”. Using the job’s wording can help keyword searches.`);
    }
  }
  if (shown.length) highlight.unshift(`Required skills your resume already shows: ${shown.join(', ')}. Keep them easy to find, for example in your summary and most recent role.`);
  for (const s of technical.filter((x) => x.status === 'related')) {
    highlight.push(`${s.label}: the job asks for it and your resume shows ${s.via.join(', ')}. If that work was ${s.label}, name it in those words.`);
  }
  const missingKw = keywords.filter((k) => !k.present).map((k) => k.term);
  if (missingKw.length) wording.push(`Job words not in your resume: ${missingKw.slice(0, 10).map((k) => `“${k}”`).join(', ')}. Add one only where it truly describes your work.`);
  if (titleCheck && !titleCheck.present) wording.push(`Your resume doesn’t use the job title “${titleCheck.title}”. If a past role matches it, you can use similar wording; don’t change real job titles.`);

  if (resExp.source === 'none') experience.push('No role dates were found. Add a start and end month and year to each role so your experience can be counted.');
  if (jobExp.required !== null && resExp.years !== null && resExp.years < jobExp.required) {
    experience.push(`The job asks for ${jobExp.required}+ years and your resume shows about ${resExp.years}. Check that all relevant roles, internships and projects are listed with dates.`);
  }
  for (const r of responsibilities.filter((x) => x.coverage === 'no').slice(0, 3)) {
    experience.push(`The job expects: “${r.text.length > 110 ? `${r.text.slice(0, 110)}…` : r.text}”. If you’ve done similar work, describe it in a bullet with the tools used and the result.`);
  }
  if (relevant.length && !relevant.some((r) => /\d/.test(r.text))) {
    experience.push('Your most relevant bullets have no numbers. Where you have them, add measurable results (tests automated, defects found, time saved).');
  }

  const missingReq = technical.filter((x) => x.level === 'required' && x.status === 'missing');
  const missingPref = technical.filter((x) => x.level === 'preferred' && x.status === 'missing');
  if (missingReq.length) gaps.push(`Required but not found in your resume: ${missingReq.map((s) => s.label).join(', ')}. If you have these skills, add them with an example. If not, prepare to talk about related experience or how you would learn them.`);
  if (missingPref.length) gaps.push(`Nice-to-have skills not found: ${missingPref.map((s) => s.label).join(', ')}. Not essential, but worth preparing for questions on them.`);
  if (jobExp.required !== null && resExp.years !== null && resExp.years < jobExp.required) {
    gaps.push(`Experience: about ${resExp.years} of ${jobExp.required}+ years. Prepare examples that show depth and impact.`);
  }
  if (eduStatus === 'not_found') gaps.push(`Education: the job mentions a ${eduJob.label.toLowerCase()}${eduJob.equivalent ? ' (or equivalent experience)' : ''}, and no degree was found in your resume. If you have one, list it in an Education section.`);
  if (eduStatus === 'lower') gaps.push(`Education: the job mentions a ${eduJob.label.toLowerCase()}; your resume shows a ${eduResume.label.toLowerCase()}${eduJob.equivalent ? '. The job accepts equivalent experience' : ''}.`);
  const once = (list) => [...new Set(list)];
  return { highlight: once(highlight).slice(0, 8), keywords: once(wording).slice(0, 6), experience: once(experience), gaps: once(gaps) };
}

export const LIMITATIONS = [
  'This is keyword and rule-based matching, not AI. Nothing is sent anywhere; it runs in this browser.',
  `Skills come from a fixed list of about ${Math.round(SKILLS.length / 10) * 10} testing and software skills. Skills that aren’t on the list, or are written very differently, are missed.`,
  'It checks whether words appear, not how well you know a skill or how recently you used it.',
  'Years and degrees are read with simple patterns. Unusual date formats or layouts can be missed or misread.',
  'Text read from a PDF can lose its layout; columns and tables may come out in a different order.',
  'Employers and applicant-tracking systems use their own rules. Treat the score as a guide, not a verdict.',
];
