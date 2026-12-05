import { useMemo, useState } from 'react';
import Button from '../ui/Button.jsx';
import OutcomeBadge from '../ui/OutcomeBadge.jsx';
import { FormField, inputClass } from '../ui/FormField.jsx';
import { PlusIcon } from '../Icons.jsx';
import { OUTCOME_BY_ID, STATUS_BY_ID } from '../../constants.js';
import { formatDay } from '../../utils.js';
import { setOutcome } from '../../services/jobModel.js';
import { OUTCOME_GROUPS, outcomeGroups, outcomeSince } from '../../services/offerModel.js';

const RECORDABLE = ['no_response', 'rejected', 'withdrawn'];

/** Record that an open application was rejected, withdrawn or got no response. */
function RecordOutcome({ jobs, onApplyTo }) {
  const open = useMemo(() => jobs.filter((j) => j.status !== 'wishlist' && (j.outcome === 'in_progress' || j.outcome === 'no_response'))
    .sort((a, b) => a.company.localeCompare(b.company) || a.role.localeCompare(b.role)), [jobs]);
  const [jobId, setJobId] = useState('');
  const [outcome, setOutcomeValue] = useState('rejected');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const job = open.find((j) => j.id === jobId);

  const submit = async (e) => {
    e.preventDefault();
    if (!job) { setError('Choose an application.'); document.getElementById('ro-job')?.focus(); return; }
    if (job.outcome === outcome) { setError(`This application is already marked ${OUTCOME_BY_ID[outcome].label}.`); return; }
    setError('');
    setBusy(true);
    const ok = await onApplyTo(job.id, (latest, now) => setOutcome(latest, outcome, now, note), `${job.company}: ${OUTCOME_BY_ID[outcome].label}`);
    setBusy(false);
    if (ok) { setJobId(''); setNote(''); }
  };

  if (!open.length) return null;
  return (
    <form onSubmit={submit} noValidate aria-label="Record an application outcome" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h3 className="text-sm font-semibold text-slate-900 dark:text-white">Record an outcome</h3>
      <p className="text-xs text-slate-500 dark:text-slate-400">For an open application. It’s added to the application’s timeline; nothing is changed automatically.</p>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[2fr_1fr]">
        <FormField label="Application" htmlFor="ro-job" required error={error}>
          <select id="ro-job" value={jobId} onChange={(e) => { setJobId(e.target.value); setError(''); }} className={inputClass(error)} aria-invalid={error ? true : undefined} aria-describedby={error ? 'ro-job-error' : undefined}>
            <option value="">Choose…</option>
            {open.map((j) => <option key={j.id} value={j.id}>{j.company} – {j.role} ({OUTCOME_BY_ID[j.outcome].label})</option>)}
          </select>
        </FormField>
        <FormField label="Outcome" htmlFor="ro-outcome" required>
          <select id="ro-outcome" value={outcome} onChange={(e) => setOutcomeValue(e.target.value)} className={inputClass()}>
            {RECORDABLE.map((o) => <option key={o} value={o}>{OUTCOME_BY_ID[o].label}</option>)}
          </select>
        </FormField>
        <FormField label="Note for the timeline" htmlFor="ro-note" className="sm:col-span-2" hint={outcome === 'rejected' ? 'The application moves to the Rejected column.' : undefined}>
          <input id="ro-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className={inputClass()} placeholder="e.g. Position filled internally" />
        </FormField>
      </div>
      <div className="mt-3 flex justify-end"><Button type="submit" variant="primary" disabled={busy}>Save outcome</Button></div>
    </form>
  );
}

function JobRow({ job, onDetails, action }) {
  const since = outcomeSince(job);
  return (
    <li className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-center sm:gap-3">
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">{job.company} <span className="font-normal text-slate-600 dark:text-slate-300">– {job.role}</span></p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {STATUS_BY_ID[job.status].label} column{since ? ` · since ${formatDay(since.at.slice(0, 10))}` : ''}{since?.notes ? ` · “${since.notes}”` : ''}
        </p>
      </div>
      <div className="flex shrink-0 gap-1">
        {action}
        <Button size="sm" variant="ghost" onClick={() => onDetails(job)} aria-label={`Details and outcome for ${job.company}`}>Details</Button>
      </div>
    </li>
  );
}

/** Application outcomes: offers accepted or declined, rejections, withdrawals, no response. */
export default function OutcomesView({ jobs, offers, onDetails, onApplyTo, onAddOffer }) {
  const groups = useMemo(() => outcomeGroups(jobs), [jobs]);
  const withOffer = new Set(offers.map((o) => o.jobId).filter(Boolean));
  const missingDetails = jobs.filter((j) => j.status === 'offer' && !withOffer.has(j.id));
  const applications = jobs.filter((j) => j.status !== 'wishlist').length;

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6" aria-label="Applications by outcome">
        {['in_progress', ...OUTCOME_GROUPS].map((k) => (
          <div key={k} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <dt className="text-xs font-medium text-slate-600 dark:text-slate-300">{OUTCOME_BY_ID[k].label}</dt>
            <dd className="mt-1 text-2xl font-semibold text-slate-900 tabular-nums dark:text-white">{groups[k].length}</dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-slate-500 dark:text-slate-400">{applications} application{applications === 1 ? '' : 's'} (Wishlist jobs aren’t counted). Change an outcome from an application’s details.</p>

      {missingDetails.length > 0 && (
        <section aria-labelledby="oc-missing" className="rounded-xl border border-amber-300 bg-amber-50/60 shadow-sm dark:border-amber-500/40 dark:bg-amber-500/10">
          <h3 id="oc-missing" className="px-4 pt-3 text-sm font-semibold text-amber-900 dark:text-amber-200">In the Offer column without offer details ({missingDetails.length})</h3>
          <ul className="divide-y divide-amber-200/60 dark:divide-amber-500/20">
            {missingDetails.map((j) => (
              <JobRow key={j.id} job={j} onDetails={onDetails} action={<Button size="sm" icon={<PlusIcon />} onClick={() => onAddOffer(j.id)} aria-label={`Add offer details for ${j.company}`}>Add offer details</Button>} />
            ))}
          </ul>
        </section>
      )}

      <RecordOutcome jobs={jobs} onApplyTo={onApplyTo} />

      {OUTCOME_GROUPS.map((k) => (
        <section key={k} aria-labelledby={`oc-${k}`} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 id={`oc-${k}`} className="flex items-center gap-2 border-b border-slate-100 px-4 py-2.5 text-sm font-semibold text-slate-900 dark:border-slate-800 dark:text-white">
            <OutcomeBadge outcome={k} always /> <span className="tabular-nums text-slate-500 dark:text-slate-400">{groups[k].length}</span>
          </h3>
          {groups[k].length
            ? <ul className="divide-y divide-slate-100 dark:divide-slate-800">{groups[k].map((j) => <JobRow key={j.id} job={j} onDetails={onDetails} />)}</ul>
            : <p className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">None.</p>}
        </section>
      ))}
    </div>
  );
}
