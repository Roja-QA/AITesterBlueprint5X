import Tag from '../ui/Tag.jsx';
import Meter from '../charts/Meter.jsx';
import { AlertIcon, CheckIcon, XCircleIcon } from '../Icons.jsx';
import { LIMITATIONS, scoreBand } from '../../services/matchAnalyzer.js';

const card = 'rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900';

function Section({ id, title, summary, children }) {
  return (
    <section aria-labelledby={id} className={card}>
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-slate-100 px-4 py-2.5 dark:border-slate-800">
        <h3 id={id} className="text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
        {summary && <span className="text-xs text-slate-500 dark:text-slate-400">{summary}</span>}
      </div>
      <div className="px-4 py-3">{children}</div>
    </section>
  );
}

function HowCalculated({ children }) {
  return (
    <details className="mt-2 text-xs">
      <summary className="cursor-pointer font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300">How this was calculated</summary>
      <div className="mt-1 space-y-1 text-slate-600 dark:text-slate-300">{children}</div>
    </details>
  );
}

const STATUS = {
  matched: { icon: <CheckIcon width={14} height={14} />, cls: 'text-emerald-700 dark:text-emerald-400', text: 'Found' },
  related: { icon: <CheckIcon width={14} height={14} />, cls: 'text-amber-700 dark:text-amber-400', text: 'Shown through' },
  missing: { icon: <XCircleIcon width={14} height={14} />, cls: 'text-rose-700 dark:text-rose-400', text: 'Not found' },
};

function SkillRow({ s }) {
  const st = STATUS[s.status];
  let detail = st.text;
  if (s.status === 'matched') detail = `Found as “${s.resumeTerm}”${s.resumeCount > 1 ? ` (${s.resumeCount}×)` : ''}${s.listOnly ? ', only in a skills list' : ''}`;
  if (s.status === 'related') detail = `Shown through ${s.via.join(', ')}`;
  return (
    <li className="flex items-start gap-2 py-1.5 text-sm">
      <span className={`mt-0.5 shrink-0 ${st.cls}`} aria-hidden="true">{st.icon}</span>
      <div className="min-w-0 flex-1">
        <span className="font-medium text-slate-900 dark:text-slate-100">{s.label}</span>
        <span className="sr-only">: {s.status === 'missing' ? 'not found' : s.status === 'related' ? 'partly shown' : 'found'}.</span>
        <span className="block text-xs text-slate-500 dark:text-slate-400">
          {detail} · job says “{s.jdTerm}”{s.jdCount > 1 ? ` ${s.jdCount}×` : ''}
        </span>
      </div>
    </li>
  );
}

function SkillList({ id, title, list }) {
  const found = list.filter((s) => s.status !== 'missing').length;
  return (
    <div className="min-w-0">
      <h4 id={id} className="text-xs font-semibold tracking-wide text-slate-500 uppercase dark:text-slate-400">{title} <span className="normal-case">({found} of {list.length} shown)</span></h4>
      {list.length ? (
        <ul aria-labelledby={id} className="mt-1 divide-y divide-slate-100 dark:divide-slate-800">{list.map((s) => <SkillRow key={s.id} s={s} />)}</ul>
      ) : <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">None found in the job description.</p>}
    </div>
  );
}

function ScoreCard({ id, title, score, children }) {
  return (
    <div className={`${card} p-4`}>
      <Meter id={id} label={title} ratio={(score.value ?? 0) / 100} valueText={score.value === null ? 'Not scored' : `${score.value}%`} />
      <HowCalculated>{children ?? <p>{score.explanation}</p>}</HowCalculated>
    </div>
  );
}

const RECS = [
  ['highlight', 'Skills to highlight', 'Already in your resume: make them easy to find.'],
  ['keywords', 'Keywords to include, when accurate', 'Use the job’s words only where they describe work you really did.'],
  ['experience', 'Experience sections to improve', ''],
  ['gaps', 'Possible gaps to prepare for', 'Not found in your resume. Don’t add skills you don’t have; prepare to discuss them instead.'],
];

const COVERAGE = { yes: ['Shown', 'success'], partly: ['Partly shown', 'warning'], no: ['Not shown', 'danger'] };
const EDU_STATUS = {
  met: ['Meets the requirement', 'success'],
  lower: ['Lower level than asked', 'warning'],
  not_found: ['No degree found in your resume', 'warning'],
  not_stated: ['The job doesn’t mention education', 'neutral'],
};

/** The full result of one analysis (unsaved or saved). */
export default function AnalysisResult({ analysis, headingId = 'analysis-title', actions }) {
  const r = analysis.result;
  const { overall, skills: skillScore, experience: expScore, keywords: kwScore } = r.scores;
  const band = scoreBand(overall.value);
  const technical = r.skills.filter((s) => s.category !== 'soft');
  const soft = r.skills.filter((s) => s.category === 'soft');
  const required = technical.filter((s) => s.level === 'required');
  const preferred = technical.filter((s) => s.level === 'preferred');
  const missingRequired = required.filter((s) => s.status === 'missing');
  const exp = r.experience;
  const edu = r.education;

  return (
    <div className="space-y-4">
      <div className={`${card} p-4`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
          <div className="flex items-center gap-4">
            <div className={`flex h-20 w-20 shrink-0 flex-col items-center justify-center rounded-full border-4 ${band.tone === 'success' ? 'border-emerald-500' : band.tone === 'warning' ? 'border-amber-500' : band.tone === 'danger' ? 'border-rose-500' : 'border-slate-300'}`}>
              <span className="text-2xl font-bold tabular-nums text-slate-900 dark:text-white">{overall.value ?? '–'}</span>
              <span className="text-[10px] text-slate-500 dark:text-slate-400">{overall.value === null ? '' : 'of 100'}</span>
            </div>
            <div className="min-w-0">
              <h2 id={headingId} tabIndex={-1} className="text-base font-semibold text-slate-900 focus:outline-none dark:text-white">
                Overall match: {overall.value === null ? 'not scored' : `${overall.value}%`}
              </h2>
              <p className="text-sm text-slate-600 dark:text-slate-300">{[analysis.jobTitle, analysis.company].filter(Boolean).join(' at ') || 'Job description'} vs <span className="font-medium">{analysis.resumeLabel}</span></p>
              <div className="mt-1 flex flex-wrap gap-1.5">
                <Tag tone={band.tone}>{band.label}</Tag>
                {missingRequired.length > 0 && <Tag tone="danger">{missingRequired.length} required skill{missingRequired.length === 1 ? '' : 's'} not found</Tag>}
                <Tag>Rule-based, not AI</Tag>
              </div>
            </div>
          </div>
          {actions && <div className="flex flex-wrap gap-2 sm:ml-auto sm:justify-end">{actions}</div>}
        </div>
        <HowCalculated>
          <p>Overall = {overall.explanation}</p>
          <p>Weights: technical skills 50%, experience 25%, keywords 25%. 75 and above reads as a strong match, 50–74 partial, below 50 low.</p>
        </HowCalculated>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <ScoreCard id="score-skills" title="Technical skill match" score={skillScore} />
        <ScoreCard id="score-experience" title="Experience match" score={expScore} />
        <ScoreCard id="score-keywords" title="Keyword match" score={kwScore} />
      </div>

      <Section id="sec-skills" title="Skills" summary={`${technical.length} technical skill${technical.length === 1 ? '' : 's'} in the job`}>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <SkillList id="skills-required" title="Required" list={required} />
          <SkillList id="skills-preferred" title="Nice to have" list={preferred} />
        </div>
        {soft.length > 0 && (
          <p className="mt-3 border-t border-slate-100 pt-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
            Soft skills mentioned (not scored): {soft.map((s) => `${s.label} (${s.status === 'missing' ? 'not found' : 'found'})`).join(', ')}.
          </p>
        )}
      </Section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section id="sec-experience" title="Experience">
          <h4 className="text-xs font-semibold text-slate-500 dark:text-slate-400">The job asks for</h4>
          {exp.requirements.length ? (
            <ul className="mt-1 list-disc space-y-0.5 pl-5 text-sm">{exp.requirements.map((q) => <li key={q.text}>{q.text}</li>)}</ul>
          ) : <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">No number of years found.</p>}
          <h4 className="mt-3 text-xs font-semibold text-slate-500 dark:text-slate-400">Your resume shows</h4>
          {exp.resume.source === 'none' && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">No total years or role dates found.</p>}
          {exp.resume.explicit && <p className="mt-1 text-sm">You state <strong>{exp.resume.explicit.years} years</strong>: “{exp.resume.explicit.text}”</p>}
          {exp.resume.ranges.length > 0 && (
            <>
              <p className="mt-1 text-sm">Role dates add up to about <strong>{exp.resume.fromDates} years</strong>{exp.resume.explicit ? ' (your stated total is used)' : ''}:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-5 text-xs text-slate-600 dark:text-slate-300">
                {exp.resume.ranges.map((x, i) => <li key={i}>{x.text}</li>)}
              </ul>
            </>
          )}
        </Section>

        <Section id="sec-education" title="Education">
          <div className="mb-2"><Tag tone={EDU_STATUS[edu.status][1]}>{EDU_STATUS[edu.status][0]}</Tag></div>
          {edu.required && <p className="text-sm"><span className="font-medium">The job:</span> {edu.required.text}</p>}
          {edu.resume ? <p className="mt-1 text-sm"><span className="font-medium">Your resume:</span> {edu.resume.text}</p> : edu.required && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">No degree found in your resume.</p>}
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Shown for information; education is not part of the score.</p>
        </Section>
      </div>

      <Section id="sec-responsibilities" title="Responsibilities" summary={r.responsibilities.length ? `${r.responsibilities.filter((x) => x.coverage === 'yes').length} of ${r.responsibilities.length} shown in your resume` : ''}>
        {r.responsibilities.length ? (
          <ul className="space-y-2">
            {r.responsibilities.map((x) => (
              <li key={x.text} className="flex flex-col gap-1 text-sm sm:flex-row sm:items-start sm:gap-3">
                <Tag tone={COVERAGE[x.coverage][1]} className="w-fit shrink-0">{COVERAGE[x.coverage][0]}</Tag>
                <span className="min-w-0 flex-1">{x.text}</span>
              </li>
            ))}
          </ul>
        ) : <p className="text-sm text-slate-500 dark:text-slate-400">No responsibilities section was recognised in the job description.</p>}
        <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">“Shown” means most of its words or all of its skills appear somewhere in your resume.</p>
      </Section>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Section id="sec-keywords" title="Important keywords" summary={r.keywords.length ? `${kwScore.found} of ${r.keywords.length} in your resume` : ''}>
          {r.keywords.length ? (
            <ul className="flex flex-wrap gap-1.5" aria-label="Keywords">
              {r.keywords.map((k) => (
                <li key={k.term}>
                  <Tag tone={k.present ? 'success' : 'neutral'} icon={k.present ? <CheckIcon width={11} height={11} /> : null}>
                    {k.term}{k.count > 1 ? ` ×${k.count}` : ''}<span className="sr-only">{k.present ? ', in your resume' : ', not in your resume'}</span>
                  </Tag>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500 dark:text-slate-400">No repeated words beyond the skills.</p>}
          {r.titleCheck && <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Job title “{r.titleCheck.title}”: {r.titleCheck.present ? 'similar wording is in your resume' : 'not in your resume'}.</p>}
        </Section>

        <Section id="sec-relevant" title="Relevant experience in your resume">
          {r.relevantExperience.length ? (
            <ul className="space-y-2">
              {r.relevantExperience.map((x) => (
                <li key={x.text} className="border-l-2 border-brand-200 pl-3 text-sm dark:border-brand-800">
                  <p className="text-slate-800 dark:text-slate-200">“{x.text}”</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">{[...x.skills, ...x.keywords].join(', ')}</p>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-slate-500 dark:text-slate-400">No resume lines mention the job’s skills.</p>}
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Quoted from your resume as written.</p>
        </Section>
      </div>

      <Section id="sec-recs" title="Recommendations">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {RECS.map(([key, title, note]) => (
            <div key={key}>
              <h4 id={`rec-${key}`} className="text-sm font-semibold text-slate-800 dark:text-slate-100">{title}</h4>
              {note && <p className="text-xs text-slate-500 dark:text-slate-400">{note}</p>}
              {r.recommendations[key].length ? (
                <ul aria-labelledby={`rec-${key}`} className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-700 dark:text-slate-300">
                  {r.recommendations[key].map((t) => <li key={t}>{t}</li>)}
                </ul>
              ) : <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">Nothing to suggest here.</p>}
            </div>
          ))}
        </div>
      </Section>

      <section aria-labelledby="sec-limits" className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-100">
        <h3 id="sec-limits" className="flex items-center gap-1.5 font-semibold"><AlertIcon width={16} height={16} /> About this score</h3>
        <ul className="mt-1 list-disc space-y-0.5 pl-5">{LIMITATIONS.map((t) => <li key={t}>{t}</li>)}</ul>
      </section>
    </div>
  );
}
