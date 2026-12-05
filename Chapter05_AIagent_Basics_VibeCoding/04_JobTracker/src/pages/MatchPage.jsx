import { useEffect, useMemo, useRef, useState } from 'react';
import PageHeader from '../components/ui/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import Segmented from '../components/ui/Segmented.jsx';
import Tag from '../components/ui/Tag.jsx';
import { FormField, errorProps, inputClass } from '../components/ui/FormField.jsx';
import { AlertIcon, CheckIcon, FileIcon, HistoryIcon, TargetIcon, TrashIcon } from '../components/Icons.jsx';
import AnalysisResult from '../components/match/AnalysisResult.jsx';
import CompareTable from '../components/match/CompareTable.jsx';
import { FIELD_MAX, JD_MAX, analyzeMatch, scoreBand, validateAnalysisInput } from '../services/matchAnalyzer.js';
import { analysisTitle, createAnalysis, filterAnalyses, groupAnalyses, latestPerResume } from '../services/analysisModel.js';
import { resumeLabel, suggestResumes } from '../services/resumeModel.js';
import { ResumeTextError, resumeText } from '../services/resumeText.js';
import { isValidUrl } from '../services/jobValidation.js';
import { formatDay } from '../utils.js';

const EMPTY = { jobId: '', jobTitle: '', company: '', jobUrl: '', jobDescription: '', resumeId: '' };
const card = 'rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900';
const dateOf = (iso) => formatDay(iso.slice(0, 10));

function families(resumes) {
  const by = new Map();
  for (const r of resumes) by.set(r.familyId, [...(by.get(r.familyId) || []), r]);
  return [...by.values()].map((v) => v.sort((a, b) => b.version - a.version)).sort((a, b) => a[0].name.localeCompare(b[0].name));
}

function validate(form) {
  const errors = validateAnalysisInput(form);
  if (form.jobUrl.trim() && !isValidUrl(form.jobUrl.trim())) errors.jobUrl = 'Enter the full link, e.g. https://www.linkedin.com/jobs/view/…';
  return errors;
}

/** Read the resume and compare it; throws ResumeTextError with a message for the user. */
async function runAnalysis(form, resume) {
  const text = await resumeText(resume);
  const result = analyzeMatch({ jobDescription: form.jobDescription, jobTitle: form.jobTitle, company: form.company, resumeText: text });
  return createAnalysis(form, resume, result);
}

// ---------- New analysis ----------
function AnalysisForm({ form, setForm, jobs, resumes, errors, busy, textError, onSubmit, onClear }) {
  const fams = useMemo(() => families(resumes), [resumes]);
  const withJd = useMemo(() => [...jobs].sort((a, b) => a.company.localeCompare(b.company) || a.role.localeCompare(b.role)), [jobs]);
  const suggestion = suggestResumes(resumes, form.jobTitle)[0];
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));
  const pickJob = (id) => {
    const job = jobs.find((j) => j.id === id);
    if (!job) { setForm((f) => ({ ...f, jobId: '' })); return; }
    setForm((f) => ({
      ...f,
      jobId: job.id,
      jobTitle: job.role,
      company: job.company,
      jobUrl: job.linkedinUrl || '',
      jobDescription: job.jobDescription || f.jobDescription,
      resumeId: f.resumeId || (job.resumeId && resumes.some((r) => r.id === job.resumeId) ? job.resumeId : ''),
    }));
  };
  const picked = jobs.find((j) => j.id === form.jobId);
  const wordCount = (form.jobDescription.match(/\S+/g) || []).length;

  return (
    <form onSubmit={onSubmit} noValidate aria-label="Job and resume to compare" className={`${card} p-4 sm:p-5`}>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <FormField label="Start from an application" htmlFor="m-job" className="sm:col-span-2" hint={picked && !picked.jobDescription ? 'This application has no job description saved. Paste it below.' : 'Optional. Fills in the job details saved with the application.'}>
          <select id="m-job" value={form.jobId} onChange={(e) => pickJob(e.target.value)} className={inputClass()}>
            <option value="">None: enter the job below</option>
            {withJd.map((j) => <option key={j.id} value={j.id}>{j.company} – {j.role}{j.jobDescription ? '' : ' (no description saved)'}</option>)}
          </select>
        </FormField>
        <FormField label="Job title" htmlFor="m-jobTitle" error={errors.jobTitle}>
          <input id="m-jobTitle" value={form.jobTitle} maxLength={FIELD_MAX} onChange={set('jobTitle')} className={inputClass(errors.jobTitle)} placeholder="e.g. Senior QA Automation Engineer" {...errorProps('m-jobTitle', errors.jobTitle)} />
        </FormField>
        <FormField label="Company name" htmlFor="m-company" error={errors.company}>
          <input id="m-company" value={form.company} maxLength={FIELD_MAX} onChange={set('company')} className={inputClass(errors.company)} {...errorProps('m-company', errors.company)} />
        </FormField>
        <FormField label="Job URL" htmlFor="m-jobUrl" error={errors.jobUrl} className="sm:col-span-2">
          <input id="m-jobUrl" type="url" value={form.jobUrl} onChange={set('jobUrl')} className={inputClass(errors.jobUrl)} placeholder="https://…" {...errorProps('m-jobUrl', errors.jobUrl)} />
        </FormField>
        <FormField label="Job description" htmlFor="m-jobDescription" required error={errors.jobDescription} className="sm:col-span-2"
          hint={`${wordCount} word${wordCount === 1 ? '' : 's'}. Paste the whole posting, including requirements and responsibilities.`}>
          <textarea id="m-jobDescription" rows={10} maxLength={JD_MAX} value={form.jobDescription} onChange={set('jobDescription')} className={`${inputClass(errors.jobDescription)} resize-y`} {...errorProps('m-jobDescription', errors.jobDescription)} />
        </FormField>
        <FormField label="Resume" htmlFor="m-resumeId" required error={errors.resumeId} className="sm:col-span-2"
          hint={suggestion && suggestion.id !== form.resumeId ? undefined : 'A version from My Resumes. Its text is read in this browser only.'}>
          <select id="m-resumeId" value={form.resumeId} onChange={set('resumeId')} className={inputClass(errors.resumeId)} {...errorProps('m-resumeId', errors.resumeId)}>
            <option value="">Choose a resume…</option>
            {fams.map((versions) => (
              <optgroup key={versions[0].familyId} label={versions[0].name}>
                {versions.map((r, i) => <option key={r.id} value={r.id}>{resumeLabel(r)}{i === 0 ? ' (latest)' : ''} · {r.fileType.toUpperCase()}</option>)}
              </optgroup>
            ))}
          </select>
          {suggestion && suggestion.id !== form.resumeId && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              Suggested for this title: <span className="font-medium text-slate-700 dark:text-slate-200">{resumeLabel(suggestion)}</span>{' '}
              <button type="button" onClick={() => setForm((f) => ({ ...f, resumeId: suggestion.id }))} className="font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300">Use it</button>
            </p>
          )}
        </FormField>
      </div>
      {textError && (
        <p role="alert" className="mt-4 flex items-start gap-2 rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
          <AlertIcon width={16} height={16} className="mt-0.5 shrink-0" /> <span>{textError}</span>
        </p>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button type="submit" variant="primary" icon={<TargetIcon />} disabled={Boolean(busy)}>{busy ? 'Analyzing…' : 'Analyze match'}</Button>
        <Button onClick={onClear} disabled={Boolean(busy)}>Clear</Button>
        <p className="text-xs text-slate-500 dark:text-slate-400 sm:ml-auto">Keyword and rule-based matching, done in this browser. Nothing is uploaded.</p>
      </div>
    </form>
  );
}

function ComparePicker({ current, resumes, onRun, onCancel, busy }) {
  const others = resumes.filter((r) => r.id !== current.resumeId);
  const sameFamily = others.filter((r) => r.familyId === current.resumeFamilyId).map((r) => r.id);
  const [picked, setPicked] = useState(() => new Set(sameFamily.length ? sameFamily : others.slice(0, 3).map((r) => r.id)));
  const toggle = (id) => setPicked((p) => { const n = new Set(p); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  if (!others.length) {
    return <p className={`${card} p-4 text-sm text-slate-600 dark:text-slate-300`}>You have only one resume version. Upload another version in My Resumes to compare. <Button size="sm" variant="ghost" onClick={onCancel}>Close</Button></p>;
  }
  return (
    <fieldset className={`${card} p-4`}>
      <legend className="sr-only">Resume versions to compare</legend>
      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">Compare other resume versions with this job</p>
      <div className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2">
        {families(others).flat().map((r) => (
          <label key={r.id} className="flex items-center gap-2 rounded-md px-2 py-1 text-sm hover:bg-slate-50 dark:hover:bg-slate-800">
            <input type="checkbox" checked={picked.has(r.id)} onChange={() => toggle(r.id)} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
            {resumeLabel(r)} <span className="text-xs text-slate-500 dark:text-slate-400">{r.fileType.toUpperCase()}</span>
          </label>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <Button variant="primary" disabled={!picked.size || busy} onClick={() => onRun([...picked])}>{busy ? 'Comparing…' : `Compare ${picked.size || ''}`.trim()}</Button>
        <Button onClick={onCancel}>Cancel</Button>
      </div>
    </fieldset>
  );
}

// ---------- Saved analyses ----------
function SavedGroup({ group, onOpen, onDelete, onDeleteGroup, onNewVersion }) {
  const latest = latestPerResume(group.analyses);
  const best = latest[0];
  const band = scoreBand(best.result.scores.overall.value);
  return (
    <li className={card}>
      <details>
        <summary className="flex cursor-pointer list-none flex-wrap items-center gap-x-3 gap-y-1 px-4 py-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{group.title}</span>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              {group.analyses.length} analys{group.analyses.length === 1 ? 'is' : 'es'} · {group.resumes} resume version{group.resumes === 1 ? '' : 's'} · last {dateOf(group.latest.createdAt)}
            </span>
          </span>
          <Tag tone={band.tone}>Best {best.result.scores.overall.value ?? '–'}% · {best.resumeLabel}</Tag>
        </summary>
        <div className="space-y-3 border-t border-slate-100 px-4 py-3 dark:border-slate-800">
          <CompareTable analyses={latest} caption="Latest result per resume version" onOpen={onOpen} />
          <ul className="divide-y divide-slate-100 dark:divide-slate-800" aria-label={`Analyses of ${group.title}`}>
            {group.analyses.map((a) => (
              <li key={a.id} className="flex flex-wrap items-center gap-2 py-2 text-sm">
                <span className="min-w-0 flex-1">
                  <span className="font-medium">{a.resumeLabel}</span>
                  <span className="text-xs text-slate-500 dark:text-slate-400"> · {dateOf(a.createdAt)} · overall {a.result.scores.overall.value ?? '–'}%, skills {a.result.scores.skills.value ?? '–'}%</span>
                </span>
                <Button size="sm" onClick={() => onOpen(a)} aria-label={`Open analysis of ${a.resumeLabel} for ${group.title}`}>Open</Button>
                <Button size="sm" variant="ghost" onClick={() => onDelete(a)} aria-label={`Delete analysis of ${a.resumeLabel} for ${group.title}`} className="hover:!text-rose-600"><TrashIcon width={14} height={14} /></Button>
              </li>
            ))}
          </ul>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" icon={<FileIcon width={14} height={14} />} onClick={() => onNewVersion(group.latest)}>Analyze another resume for this job</Button>
            <Button size="sm" variant="ghost" onClick={() => onDeleteGroup(group)} className="hover:!text-rose-600">Delete all for this job</Button>
          </div>
        </div>
      </details>
    </li>
  );
}

/** Job Match Analyzer: compare a job description with a resume version, save and compare results. */
export default function MatchPage({ jobs, resumes, resumesStatus, analyses, analysesStatus, onSave, onRemove, requestConfirm, notify, onNavigate }) {
  const [view, setView] = useState('new');
  const [form, setForm] = useState(EMPTY);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState('');
  const [textError, setTextError] = useState('');
  const [current, setCurrent] = useState(null);
  const [fromHistory, setFromHistory] = useState(false); // current was opened from Saved
  const [compareOpen, setCompareOpen] = useState(false);
  const [compared, setCompared] = useState([]);
  const [compareErrors, setCompareErrors] = useState([]);
  const [query, setQuery] = useState('');
  const focusResult = useRef(false);

  const savedIds = useMemo(() => new Set(analyses.map((a) => a.id)), [analyses]);
  const groups = useMemo(() => filterAnalyses(groupAnalyses(analyses), query), [analyses, query]);
  const allGroups = useMemo(() => groupAnalyses(analyses), [analyses]);
  const errors = submitted ? validate(form) : {};
  const resumeById = useMemo(() => new Map(resumes.map((r) => [r.id, r])), [resumes]);

  useEffect(() => {
    if (current && focusResult.current) {
      focusResult.current = false;
      const h = document.getElementById('analysis-title');
      h?.focus();
      h?.scrollIntoView?.({ block: 'start', behavior: 'smooth' });
    }
  }, [current]);

  // A chosen resume deleted elsewhere is cleared from the form.
  useEffect(() => {
    if (form.resumeId && resumesStatus === 'ready' && !resumeById.has(form.resumeId)) setForm((f) => ({ ...f, resumeId: '' }));
  }, [form.resumeId, resumeById, resumesStatus]);

  const analyze = async (e) => {
    e?.preventDefault();
    setSubmitted(true);
    setTextError('');
    const errs = validate(form);
    if (Object.keys(errs).length) {
      document.getElementById(`m-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    const resume = resumeById.get(form.resumeId);
    setBusy('analyze');
    try {
      const rec = await runAnalysis(form, resume);
      focusResult.current = true;
      setFromHistory(false);
      setCurrent(rec);
      setCompared([]);
      setCompareErrors([]);
      setCompareOpen(false);
    } catch (err) {
      setTextError(err instanceof ResumeTextError ? err.message : `The analysis failed: ${err?.message || err}`);
      document.getElementById('m-resumeId')?.focus();
    } finally {
      setBusy('');
    }
  };

  const clear = () => {
    setForm(EMPTY);
    setSubmitted(false);
    setTextError('');
    setCurrent(null);
    setCompared([]);
    setCompareErrors([]);
    setCompareOpen(false);
  };

  const save = async (rec) => {
    if (await onSave(rec)) notify(`Analysis saved: ${rec.resumeLabel}`);
  };

  const runCompare = async (ids) => {
    setBusy('compare');
    const done = [];
    const failed = [];
    for (const id of ids) {
      const resume = resumeById.get(id);
      if (!resume) continue;
      try {
        // eslint-disable-next-line no-await-in-loop
        done.push(await runAnalysis({ ...form, jobDescription: current.jobDescription, jobTitle: current.jobTitle, company: current.company, jobUrl: current.jobUrl, jobId: current.jobId }, resume));
      } catch (err) {
        failed.push({ label: resumeLabel(resume), message: err instanceof ResumeTextError ? err.message : String(err?.message || err) });
      }
    }
    setCompared(done);
    setCompareErrors(failed);
    setCompareOpen(false);
    setBusy('');
  };

  const saveAll = async () => {
    const unsaved = [current, ...compared].filter((a) => !savedIds.has(a.id));
    let n = 0;
    for (const a of unsaved) {
      // eslint-disable-next-line no-await-in-loop
      if (await onSave(a)) n += 1;
    }
    if (n) notify(`${n} analys${n === 1 ? 'is' : 'es'} saved`);
  };

  const openSaved = (a) => {
    setForm({ jobId: a.jobId, jobTitle: a.jobTitle, company: a.company, jobUrl: a.jobUrl, jobDescription: a.jobDescription, resumeId: resumeById.has(a.resumeId) ? a.resumeId : '' });
    setSubmitted(false);
    setTextError('');
    setCompared([]);
    setCompareErrors([]);
    setCompareOpen(false);
    focusResult.current = true;
    setFromHistory(true);
    setCurrent(a);
    setView('new');
  };

  const newVersion = (a) => {
    setForm({ jobId: a.jobId, jobTitle: a.jobTitle, company: a.company, jobUrl: a.jobUrl, jobDescription: a.jobDescription, resumeId: '' });
    setSubmitted(false);
    setCurrent(null);
    setCompared([]);
    setView('new');
    setTimeout(() => document.getElementById('m-resumeId')?.focus(), 0);
  };

  const askDelete = (list, title) => requestConfirm({
    title: list.length === 1 ? 'Delete this analysis?' : `Delete ${list.length} analyses?`,
    message: `${title} will be removed from your saved analyses. Your resumes and applications are not changed.`,
    confirmLabel: 'Delete',
    tone: 'danger',
    onConfirm: async () => {
      requestConfirm(null);
      if (await onRemove(list.map((a) => a.id))) {
        notify(list.length === 1 ? 'Analysis deleted' : `${list.length} analyses deleted`);
        if (current && list.some((a) => a.id === current.id)) setCurrent(null);
      }
    },
  });

  const currentSaved = current && savedIds.has(current.id);
  const viewingSaved = current && currentSaved && fromHistory && !busy;
  const others = current ? analyses.filter((a) => a.jobKey === current.jobKey && a.id !== current.id && !compared.some((c) => c.resumeId === a.resumeId)) : [];
  const compareSet = current ? latestPerResume([current, ...compared, ...others.filter((a) => a.resumeId !== current.resumeId)]) : [];
  const unsavedCount = current ? [current, ...compared].filter((a) => !savedIds.has(a.id)).length : 0;

  const noResumes = resumesStatus === 'ready' && resumes.length === 0;

  return (
    <>
      <PageHeader
        title="Job Match Analyzer"
        description="Compare a job description with one of your resumes. Keyword and rule-based matching, done entirely in this browser."
        actions={<Segmented label="View" value={view} onChange={setView} options={[{ id: 'new', label: 'Analyze' }, { id: 'saved', label: `Saved (${analyses.length})` }]} />}
      />
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-5xl space-y-5">
          {view === 'new' && (
            <>
              {noResumes ? (
                <EmptyState icon={<FileIcon width={20} height={20} />} title="Upload a resume first" action={<Button variant="primary" onClick={() => onNavigate('resumes')}>Go to My Resumes</Button>}>
                  The analyzer compares a job description with a PDF or DOCX resume from My Resumes.
                </EmptyState>
              ) : (
                <AnalysisForm form={form} setForm={setForm} jobs={jobs} resumes={resumes} errors={errors} busy={busy} textError={textError} onSubmit={analyze} onClear={clear} />
              )}

              {current && (
                <div className="space-y-4" aria-live="polite">
                  {viewingSaved && (
                    <p className="flex flex-wrap items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-200">
                      <HistoryIcon width={16} height={16} /> Saved analysis from {dateOf(current.createdAt)}. It shows the result at that time.
                      {resumeById.has(current.resumeId)
                        ? <Button size="sm" className="sm:ml-auto" onClick={() => analyze()}>Run again now</Button>
                        : <span className="text-xs text-slate-500 sm:ml-auto">The resume version was deleted, so it can’t be run again.</span>}
                    </p>
                  )}
                  <AnalysisResult
                    analysis={current}
                    actions={(
                      <>
                        {currentSaved
                          ? <Tag tone="success" icon={<CheckIcon width={12} height={12} />}>Saved</Tag>
                          : <Button variant="primary" onClick={() => save(current)}>Save analysis</Button>}
                        {resumes.length > 1 && <Button onClick={() => setCompareOpen((o) => !o)} aria-expanded={compareOpen}>Compare versions</Button>}
                      </>
                    )}
                  />
                  {compareOpen && <ComparePicker key={current.id} current={current} resumes={resumes} busy={busy === 'compare'} onRun={runCompare} onCancel={() => setCompareOpen(false)} />}
                  {compareErrors.length > 0 && (
                    <div role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-3 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
                      {compareErrors.map((x) => <p key={x.label}><strong>{x.label}:</strong> {x.message}</p>)}
                    </div>
                  )}
                  {compareSet.length > 1 && (
                    <div className="space-y-2">
                      <CompareTable analyses={compareSet} onOpen={(a) => { focusResult.current = true; setCurrent(a); }} />
                      <p className="text-xs text-slate-500 dark:text-slate-400">Each column is the same job description against a different resume version, scored the same way. Open a version to see its details.</p>
                      {unsavedCount > 0 && <Button size="sm" onClick={saveAll}>Save {unsavedCount === 1 ? 'this analysis' : `all ${unsavedCount} analyses`}</Button>}
                    </div>
                  )}
                </div>
              )}
            </>
          )}

          {view === 'saved' && (
            <>
              {analysesStatus === 'error' && <p role="alert" className="text-sm text-rose-700">Saved analyses couldn’t be loaded. Reload the page to try again.</p>}
              {analysesStatus === 'ready' && analyses.length === 0 && (
                <EmptyState icon={<HistoryIcon width={20} height={20} />} title="No saved analyses yet" action={<Button variant="primary" onClick={() => setView('new')}>Analyze a job</Button>}>
                  Save an analysis to keep its result. Analyses of the same job description are grouped, so you can compare resume versions.
                </EmptyState>
              )}
              {analyses.length > 0 && (
                <>
                  <SearchInput value={query} onChange={setQuery} placeholder="Search job, company or resume…" label="Search saved analyses" className="w-full sm:w-80" />
                  {groups.length === 0 ? (
                    <p className="text-sm text-slate-500 dark:text-slate-400">No saved analyses match “{query}”.</p>
                  ) : (
                    <ul className="space-y-3" aria-label="Saved analyses by job">
                      {groups.map((g) => (
                        <SavedGroup
                          key={g.jobKey}
                          group={g}
                          onOpen={openSaved}
                          onNewVersion={newVersion}
                          onDelete={(a) => askDelete([a], `The analysis of ${a.resumeLabel} for ${analysisTitle(a)}`)}
                          onDeleteGroup={(grp) => askDelete(grp.analyses, `All ${grp.analyses.length} analyses for ${grp.title}`)}
                        />
                      ))}
                    </ul>
                  )}
                  <p className="text-xs text-slate-500 dark:text-slate-400">{allGroups.length} job{allGroups.length === 1 ? '' : 's'}, {analyses.length} analys{analyses.length === 1 ? 'is' : 'es'}. Saved analyses are included in backups.</p>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
