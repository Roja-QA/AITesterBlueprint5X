/**
 * Resume library records (Stage 4) and the pure functions around them.
 * No IndexedDB or React here.
 *
 * Resume (one record per uploaded version; the file bytes live in the
 * `resumeFiles` store under the same id):
 * { id, familyId, name, version,
 *   fileName, fileType: 'pdf' | 'docx', fileSize,
 *   targetRole, skills: string[], experienceLevel, notes,
 *   uploadDate: 'YYYY-MM-DD', createdAt: ISO, updatedAt: ISO }
 *
 * Versions of the same resume share `familyId` and `name` ("Automation QA
 * Resume" v1, v2…). Renaming renames every version. A job links to one
 * version through `job.resumeId`; its `job.resume` text keeps the name, so
 * it still reads correctly if the version is deleted later.
 */
import { jobFacts } from './analytics.js';
import { isDateString, isIsoTime, newId, str, toLocalDate } from './core.js';

export const EXPERIENCE_LEVELS = [
  { id: 'entry', label: 'Entry level (0–2 years)' },
  { id: 'mid', label: 'Mid level (3–5 years)' },
  { id: 'senior', label: 'Senior (6–9 years)' },
  { id: 'lead', label: 'Lead / Manager (10+ years)' },
];
export const EXPERIENCE_BY_ID = Object.fromEntries(EXPERIENCE_LEVELS.map((l) => [l.id, l]));

export const NAME_MAX = 120;
export const ROLE_MAX = 120;
export const NOTES_MAX = 2000;
export const SKILLS_MAX = 40;
export const SKILL_MAX = 50;

const norm = (v) => str(v).trim().toLowerCase().replace(/\s+/g, ' ');

/** "Automation QA Resume – Version 2". Stored in `job.resume` when a job links to it. */
export const resumeLabel = (r) => `${r.name} – Version ${r.version}`;

/** Split "Selenium, Playwright; API testing" into a clean list, duplicates (any case) removed. */
export function parseSkills(text) {
  const list = Array.isArray(text) ? text : str(text).split(/[,;\n]/);
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const s = str(raw).trim().replace(/\s+/g, ' ').slice(0, SKILL_MAX);
    if (!s || seen.has(s.toLowerCase())) continue;
    seen.add(s.toLowerCase());
    out.push(s);
  }
  return out;
}

/** "Automation_QA-resume v2.pdf" → "Automation QA resume v2". */
export function nameFromFileName(fileName) {
  return str(fileName).replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
}

/** The next version number in a family: one more than the highest kept. */
export function nextVersion(resumes, familyId) {
  return resumes.filter((r) => r.familyId === familyId).reduce((max, r) => Math.max(max, r.version), 0) + 1;
}

/** Another resume family already using this name (case and spacing ignored), or null. */
export function findFamilyByName(resumes, name, excludeFamilyId = null) {
  const key = norm(name);
  if (!key) return null;
  return resumes.find((r) => r.familyId !== excludeFamilyId && norm(r.name) === key) ?? null;
}

/** Errors for the upload / edit form: { field: message }. */
export function validateResumeForm(f, { resumes = [], familyId = null, isNewFamily = false } = {}) {
  const errors = {};
  const name = str(f.name).trim();
  if (isNewFamily || f.name !== undefined) {
    if (!name) errors.name = 'Enter a name for this resume, e.g. Automation QA Resume.';
    else if (name.length > NAME_MAX) errors.name = `Keep the name under ${NAME_MAX} characters.`;
    else {
      const other = findFamilyByName(resumes, name, familyId);
      if (other) errors.name = `You already have a resume called “${other.name}”. Choose another name, or upload this file as a new version of it.`;
    }
  }
  if (str(f.targetRole).trim().length > ROLE_MAX) errors.targetRole = `Keep the target role under ${ROLE_MAX} characters.`;
  if (parseSkills(f.skills).length > SKILLS_MAX) errors.skills = `Up to ${SKILLS_MAX} skills.`;
  if (str(f.notes).length > NOTES_MAX) errors.notes = `Keep notes under ${NOTES_MAX} characters.`;
  if (f.experienceLevel && !EXPERIENCE_BY_ID[f.experienceLevel]) errors.experienceLevel = 'Choose a level from the list.';
  return errors;
}

/**
 * A new version record. `family` is { familyId, name } of an existing resume
 * for a new version, or null for a brand-new resume.
 */
export function createResume({ name, targetRole, skills, experienceLevel, notes }, file, { family = null, resumes = [] } = {}, now = new Date()) {
  const at = now.toISOString();
  const familyId = family?.familyId || newId();
  return {
    id: newId(),
    familyId,
    name: (family?.name ?? str(name)).trim(),
    version: family ? nextVersion(resumes, familyId) : 1,
    fileName: str(file.name),
    fileType: file.fileType,
    fileSize: Number(file.size) || 0,
    targetRole: str(targetRole).trim(),
    skills: parseSkills(skills),
    experienceLevel: EXPERIENCE_BY_ID[experienceLevel] ? experienceLevel : '',
    notes: str(notes).trim(),
    uploadDate: toLocalDate(now),
    createdAt: at,
    updatedAt: at,
  };
}

/** Apply edits to one version's details. Name, file and version are not changed here. */
export function updateResumeDetails(resume, changes, now = new Date()) {
  const next = { ...resume, updatedAt: now.toISOString() };
  if ('targetRole' in changes) next.targetRole = str(changes.targetRole).trim();
  if ('skills' in changes) next.skills = parseSkills(changes.skills);
  if ('experienceLevel' in changes) next.experienceLevel = EXPERIENCE_BY_ID[changes.experienceLevel] ? changes.experienceLevel : '';
  if ('notes' in changes) next.notes = str(changes.notes).trim();
  return next;
}

/** Clean a stored record (defensive: e.g. one written by a newer or damaged tab). Null if unusable. */
export function normalizeResume(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !raw.id) return null;
  const createdAt = isIsoTime(raw.createdAt) ? raw.createdAt : new Date(0).toISOString();
  return {
    id: raw.id,
    familyId: str(raw.familyId) || raw.id,
    name: str(raw.name).trim() || nameFromFileName(raw.fileName) || 'Untitled resume',
    version: Number.isInteger(raw.version) && raw.version > 0 ? raw.version : 1,
    fileName: str(raw.fileName),
    fileType: raw.fileType === 'docx' ? 'docx' : 'pdf',
    fileSize: Number(raw.fileSize) || 0,
    targetRole: str(raw.targetRole),
    skills: parseSkills(raw.skills),
    experienceLevel: EXPERIENCE_BY_ID[raw.experienceLevel] ? raw.experienceLevel : '',
    notes: str(raw.notes),
    uploadDate: isDateString(raw.uploadDate) ? raw.uploadDate : toLocalDate(createdAt),
    createdAt,
    updatedAt: isIsoTime(raw.updatedAt) ? raw.updatedAt : createdAt,
  };
}

// ---------- Analytics ----------
const OFFER_OUTCOMES = new Set(['offer_accepted', 'offer_declined']);

/**
 * Usage per resume version: Map(resumeId → { applications, planned,
 * interviews, offers, jobs }). An application is a linked job that has left
 * Wishlist; a linked Wishlist job counts as "planned". Interviews and offers
 * use the dashboard's rules (ever reached Interview / Offer).
 */
export function resumeUsage(jobs, now = new Date()) {
  const usage = new Map();
  for (const job of jobs) {
    if (!job.resumeId) continue;
    if (!usage.has(job.resumeId)) usage.set(job.resumeId, { applications: 0, planned: 0, interviews: 0, offers: 0, jobs: [] });
    const u = usage.get(job.resumeId);
    u.jobs.push(job);
    if (job.status === 'wishlist') {
      u.planned += 1;
      continue;
    }
    const f = jobFacts(job, now);
    u.applications += 1;
    if (f.reachedInterview) u.interviews += 1;
    if (f.reachedOffer || OFFER_OUTCOMES.has(job.outcome)) u.offers += 1;
  }
  return usage;
}

export const EMPTY_USAGE = Object.freeze({ applications: 0, planned: 0, interviews: 0, offers: 0, jobs: [] });

/**
 * Submitted applications whose resume was typed by hand (before Stage 4, or
 * not in the library): [{ name, count }], most used first.
 */
export function unlinkedResumeNames(jobs, resumeIds) {
  const groups = new Map();
  for (const job of jobs) {
    if (job.status === 'wishlist' || !job.resume || (job.resumeId && resumeIds.has(job.resumeId))) continue;
    const key = norm(job.resume);
    if (!groups.has(key)) groups.set(key, { name: job.resume, count: 0 });
    groups.get(key).count += 1;
  }
  return [...groups.values()].sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

// ---------- Library view: group, search, filter, sort ----------
export const EMPTY_RESUME_FILTERS = { fileType: '', experienceLevel: '', usage: '' };

export const RESUME_SORTS = [
  { id: 'recent', label: 'Recently uploaded' },
  { id: 'name', label: 'Name (A–Z)' },
  { id: 'applications', label: 'Most applications' },
  { id: 'interviews', label: 'Most interviews' },
  { id: 'offers', label: 'Most offers' },
];

/** Case-insensitive match on name, file name, target role, skills or notes. */
export function matchesResume(r, q) {
  if (!q) return true;
  const needle = norm(q);
  return [r.name, r.fileName, r.targetRole, r.notes, ...r.skills, `version ${r.version}`, `v${r.version}`]
    .some((v) => norm(v).includes(needle));
}

function passesFilters(r, filters, usage) {
  if (filters.fileType && r.fileType !== filters.fileType) return false;
  if (filters.experienceLevel && r.experienceLevel !== filters.experienceLevel) return false;
  const used = (usage.get(r.id)?.jobs.length ?? 0) > 0;
  if (filters.usage === 'used' && !used) return false;
  if (filters.usage === 'unused' && used) return false;
  return true;
}

/**
 * Resume families for the library page. Each family lists the versions that
 * match the search and filters (newest version first) and keeps its totals
 * across all versions. Families with no matching version are left out.
 */
export function buildLibrary(resumes, usage, { query = '', filters = EMPTY_RESUME_FILTERS, sort = 'recent' } = {}) {
  const byFamily = new Map();
  for (const r of resumes) {
    if (!byFamily.has(r.familyId)) byFamily.set(r.familyId, []);
    byFamily.get(r.familyId).push(r);
  }
  const families = [];
  for (const [familyId, all] of byFamily) {
    all.sort((a, b) => b.version - a.version);
    const visible = all.filter((r) => matchesResume(r, query.trim()) && passesFilters(r, filters, usage));
    if (!visible.length) continue;
    const totals = { applications: 0, planned: 0, interviews: 0, offers: 0 };
    for (const r of all) {
      const u = usage.get(r.id);
      if (!u) continue;
      for (const k of Object.keys(totals)) totals[k] += u[k];
    }
    families.push({
      familyId,
      name: all[0].name,
      latest: all[0],
      versions: all,
      visible,
      lastUpload: all.reduce((m, r) => (r.createdAt > m ? r.createdAt : m), ''),
      totals,
    });
  }
  const cmp = {
    recent: (a, b) => b.lastUpload.localeCompare(a.lastUpload),
    name: (a, b) => a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }),
    applications: (a, b) => b.totals.applications - a.totals.applications,
    interviews: (a, b) => b.totals.interviews - a.totals.interviews,
    offers: (a, b) => b.totals.offers - a.totals.offers,
  }[sort] || (() => 0);
  return families.sort((a, b) => cmp(a, b) || a.name.localeCompare(b.name, undefined, { sensitivity: 'base' }));
}

// ---------- Choosing a resume for a job ----------
const words = (v) => new Set(norm(v).split(/[^a-z0-9+#.]+/).filter((w) => w.length > 1 && !['and', 'the', 'for', 'of', 'resume', 'cv'].includes(w)));

/**
 * Resumes whose target role shares words with the job title (e.g. "AI QA
 * Engineer" and a resume targeting "AI QA"), best match first, latest
 * version of each resume only.
 */
export function suggestResumes(resumes, jobRole) {
  const roleWords = words(jobRole);
  if (!roleWords.size) return [];
  const latest = new Map();
  for (const r of resumes) if (!latest.has(r.familyId) || latest.get(r.familyId).version < r.version) latest.set(r.familyId, r);
  return [...latest.values()]
    .map((r) => {
      const target = words(r.targetRole || r.name);
      let score = 0;
      for (const w of target) if (roleWords.has(w)) score += 1;
      return { r, score: target.size ? score / target.size : 0 };
    })
    .filter((x) => x.score >= 0.5)
    .sort((a, b) => b.score - a.score || a.r.name.localeCompare(b.r.name))
    .map((x) => x.r);
}
