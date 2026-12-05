import { useMemo, useState } from 'react';
import PageHeader from '../components/ui/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import OutcomeBadge from '../components/ui/OutcomeBadge.jsx';
import { errorProps, inputClass } from '../components/ui/FormField.jsx';
import { BellIcon, CheckIcon, HistoryIcon, PlusIcon } from '../components/Icons.jsx';
import { allFollowUps, isOpenJob, scheduleFollowUp, toLocalDate, todayISO } from '../services/jobModel.js';
import { daysSince, formatDay, formatTime } from '../utils.js';

const SECTIONS = [
  { id: 'overdue', title: 'Overdue', empty: 'Nothing overdue.', tone: 'text-rose-700 dark:text-rose-300' },
  { id: 'today', title: 'Due today', empty: 'Nothing due today.', tone: 'text-amber-800 dark:text-amber-300' },
  { id: 'upcoming', title: 'Upcoming', empty: 'No upcoming follow-ups.', tone: 'text-slate-800 dark:text-slate-100' },
  { id: 'done', title: 'Completed', empty: 'No completed follow-ups yet.', tone: 'text-emerald-700 dark:text-emerald-300' },
];
const COMPLETED_PAGE = 10;

function dueText(bucket, dueDate) {
  if (bucket === 'today') return 'Due today';
  if (bucket === 'cancelled') return `Cancelled · was due ${formatDay(dueDate)}`;
  if (bucket === 'closed') return `Was due ${formatDay(dueDate)} · application closed`;
  if (bucket === 'overdue') {
    const n = daysSince(dueDate);
    return `${formatDay(dueDate)} · ${n} day${n === 1 ? '' : 's'} overdue`;
  }
  return formatDay(dueDate);
}

function Row({ item, onDetails, onDone }) {
  const { job, followUp: f, bucket } = item;
  return (
    <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-semibold text-slate-900 dark:text-slate-100">{job.company}</span>
          <span className="text-slate-500 dark:text-slate-400"> – {job.role}</span>
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          {bucket === 'done'
            ? <span>Done {formatDay(toLocalDate(f.doneAt))}, {formatTime(new Date(f.doneAt))} · was due {formatDay(f.dueDate)}</span>
            : <span className={bucket === 'overdue' ? 'font-medium text-rose-700 dark:text-rose-300' : ''}>{dueText(bucket, f.dueDate)}</span>}
          {f.reschedules.length > 0 && <span>· rescheduled {f.reschedules.length}×</span>}
          <StatusBadge status={job.status} />
          <OutcomeBadge outcome={job.outcome} />
          {job.contactName && <span>· {job.contactName}</span>}
        </div>
        {f.notes && <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">{f.notes}</p>}
        {f.doneNotes && <p className="mt-1 text-sm text-slate-700 dark:text-slate-300"><span className="font-medium">Result:</span> {f.doneNotes}</p>}
      </div>
      <div className="flex shrink-0 gap-1.5">
        {f.status === 'scheduled' && (
          <Button size="sm" icon={<CheckIcon width={14} height={14} />} onClick={() => onDone(job, f.id)} aria-label={`Mark follow-up for ${job.company} due ${formatDay(f.dueDate)} done`}>Done</Button>
        )}
        <Button size="sm" variant="ghost" icon={<HistoryIcon width={14} height={14} />} onClick={() => onDetails(job)} aria-label={`Open ${job.company}: reschedule, notes and timeline`}>Open</Button>
      </div>
    </li>
  );
}

function AddFollowUp({ jobs, onApply, onDone }) {
  const today = todayISO();
  const options = useMemo(() => jobs.filter(isOpenJob).sort((a, b) => a.company.localeCompare(b.company) || a.role.localeCompare(b.role)), [jobs]);
  const [jobId, setJobId] = useState('');
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const errors = {};
  if (submitted) {
    if (!jobId) errors.job = 'Choose the application.';
    if (!date) errors.date = 'Choose a date.';
    else if (date < today) errors.date = 'The date can’t be in the past.';
  }
  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (!jobId || !date || date < today) {
      document.getElementById(!jobId ? 'fu-job' : 'fu-date')?.focus();
      return;
    }
    const job = options.find((j) => j.id === jobId);
    if (await onApply(jobId, (j, now) => scheduleFollowUp(j, { dueDate: date, notes }, now), `Follow-up with ${job?.company ?? 'the company'} scheduled for ${formatDay(date)}`)) onDone();
  };
  if (!options.length) {
    return <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">There are no open applications to follow up on.</p>;
  }
  return (
    <form onSubmit={submit} noValidate aria-label="Add follow-up" className="grid grid-cols-1 gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 dark:border-slate-800 dark:bg-slate-900">
      <div>
        <label htmlFor="fu-job" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Application</label>
        <select id="fu-job" value={jobId} onChange={(e) => setJobId(e.target.value)} className={inputClass(errors.job)} {...errorProps('fu-job', errors.job)}>
          <option value="">Choose…</option>
          {options.map((j) => <option key={j.id} value={j.id}>{j.company} – {j.role}</option>)}
        </select>
        {errors.job && <p id="fu-job-error" className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.job}</p>}
      </div>
      <div>
        <label htmlFor="fu-date" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Follow up on</label>
        <input id="fu-date" type="date" min={today} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass(errors.date)} {...errorProps('fu-date', errors.date)} />
        {errors.date && <p id="fu-date-error" className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.date}</p>}
      </div>
      <div className="sm:col-span-2">
        <label htmlFor="fu-notes" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Notes <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span></label>
        <input id="fu-notes" value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} className={inputClass()} placeholder="e.g. Ask about the interview feedback" />
      </div>
      <div className="flex justify-end gap-2 sm:col-span-2">
        <Button size="sm" onClick={onDone}>Cancel</Button>
        <Button size="sm" type="submit" variant="primary">Schedule follow-up</Button>
      </div>
    </form>
  );
}

/** "Follow-up Reminders": every follow-up across applications, by when it's due. */
export default function FollowUpsPage({ jobs, onDetails, onFollowUpDone, onApplyTo }) {
  const today = todayISO();
  const [adding, setAdding] = useState(false);
  const [completedShown, setCompletedShown] = useState(COMPLETED_PAGE);
  const groups = useMemo(() => {
    const g = { overdue: [], today: [], upcoming: [], done: [], closed: [], cancelled: [] };
    for (const item of allFollowUps(jobs, today)) g[item.bucket].push(item);
    const byDue = (a, b) => a.followUp.dueDate.localeCompare(b.followUp.dueDate) || a.job.company.localeCompare(b.job.company);
    for (const k of ['overdue', 'today', 'upcoming', 'closed']) g[k].sort(byDue);
    g.done.sort((a, b) => b.followUp.doneAt.localeCompare(a.followUp.doneAt));
    g.cancelled.sort((a, b) => b.followUp.cancelledAt.localeCompare(a.followUp.cancelledAt));
    return g;
  }, [jobs, today]);
  const total = jobs.reduce((n, j) => n + j.followUps.length, 0);
  const pending = groups.overdue.length + groups.today.length + groups.upcoming.length;

  return (
    <>
      <PageHeader
        title="Follow-up Reminders"
        description={`${pending} to do${groups.overdue.length ? `, ${groups.overdue.length} overdue` : ''}. Shown here and on your cards while CareerFlow is open; no notifications are sent when the browser is closed.`}
        actions={!adding && <Button variant="primary" icon={<PlusIcon />} onClick={() => setAdding(true)}>Add follow-up</Button>}
      />
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-4xl space-y-5">
          {adding && <AddFollowUp jobs={jobs} onApply={onApplyTo} onDone={() => setAdding(false)} />}
          {total === 0 && !adding ? (
            <EmptyState icon={<BellIcon width={20} height={20} />} title="No follow-ups yet" action={<Button variant="primary" icon={<PlusIcon />} onClick={() => setAdding(true)}>Add follow-up</Button>}>
              Plan when to check in with a recruiter. Add a follow-up here, from a job's details, or when you add a job.
            </EmptyState>
          ) : (
            <>
              {SECTIONS.map((s) => {
                const items = s.id === 'done' ? groups.done.slice(0, completedShown) : groups[s.id];
                return (
                  <section key={s.id} aria-labelledby={`fu-${s.id}`} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <h2 id={`fu-${s.id}`} className={`flex items-center gap-2 border-b border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-slate-800 ${s.tone}`}>
                      {s.title}
                      <span className="rounded-full bg-slate-100 px-1.5 text-[11px] font-medium text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">{groups[s.id].length}</span>
                    </h2>
                    {items.length ? (
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                        {items.map((item) => <Row key={`${item.job.id}:${item.followUp.id}`} item={item} onDetails={onDetails} onDone={onFollowUpDone} />)}
                      </ul>
                    ) : (
                      <p className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">{s.empty}</p>
                    )}
                    {s.id === 'done' && groups.done.length > completedShown && (
                      <button type="button" onClick={() => setCompletedShown((n) => n + COMPLETED_PAGE)} className="w-full border-t border-slate-100 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-inset dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800">
                        Show more ({groups.done.length - completedShown} older)
                      </button>
                    )}
                  </section>
                );
              })}
              {(groups.closed.length > 0 || groups.cancelled.length > 0) && (
                <details className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <summary className="cursor-pointer px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200">
                    Closed applications and cancelled ({groups.closed.length + groups.cancelled.length})
                  </summary>
                  <p className="px-4 pb-2 text-xs text-slate-500 dark:text-slate-400">Follow-ups still scheduled on applications that are rejected, withdrawn or decided are kept here, not counted as due.</p>
                  <ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                    {[...groups.closed, ...groups.cancelled].map((item) => <Row key={`${item.job.id}:${item.followUp.id}`} item={item} onDetails={onDetails} onDone={onFollowUpDone} />)}
                  </ul>
                </details>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}
