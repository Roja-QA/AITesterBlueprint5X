import { useMemo, useState } from 'react';
import PageHeader from '../components/ui/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import Segmented from '../components/ui/Segmented.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import Tag from '../components/ui/Tag.jsx';
import { inputClass } from '../components/ui/FormField.jsx';
import { CalendarIcon, ExternalLinkIcon, HistoryIcon, NoteIcon, PlusIcon } from '../components/Icons.jsx';
import {
  INTERVIEW_STATUS_BY_ID, MODE_BY_ID, allRounds, monthGrid, roundPosition, roundTitle,
} from '../services/interviewModel.js';
import { isOpenJob, toLocalDate } from '../services/jobModel.js';
import { isValidUrl } from '../services/jobValidation.js';
import { formatDay, formatTime } from '../utils.js';

const SECTIONS = [
  { id: 'needs_update', title: 'Needs an update', empty: '', tone: 'text-amber-800 dark:text-amber-300', hint: 'The date has passed. Mark these Completed, Passed or Failed, or reschedule them.' },
  { id: 'today', title: 'Today', empty: 'No interviews today.', tone: 'text-brand-700 dark:text-brand-300' },
  { id: 'upcoming', title: 'Upcoming', empty: 'No upcoming interviews.', tone: 'text-slate-800 dark:text-slate-100' },
  { id: 'not_scheduled', title: 'Not scheduled yet', empty: '', tone: 'text-slate-800 dark:text-slate-100' },
  { id: 'done', title: 'Completed', empty: 'No completed rounds yet.', tone: 'text-emerald-700 dark:text-emerald-300' },
];
const DONE_PAGE = 10;
const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const byDate = (a, b) => `${a.round.date}|${a.round.time || '99:99'}`.localeCompare(`${b.round.date}|${b.round.time || '99:99'}`);
const matches = (item, q) => !q || [item.job.company, item.job.role, roundTitle(item.round), item.round.interviewerName].some((v) => String(v || '').toLowerCase().includes(q));

function RoundRow({ item, onOpen, onDetails }) {
  const { job, round: r, bucket } = item;
  const status = INTERVIEW_STATUS_BY_ID[r.status];
  const pos = roundPosition(job, r.id);
  const open = bucket !== 'done' && bucket !== 'closed';
  return (
    <li className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center">
      <div className="w-24 shrink-0 text-sm">
        {r.date ? (
          <>
            <p className="font-semibold text-slate-900 dark:text-slate-100">{formatDay(r.date)}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">{r.time ? formatTime(r.time) : 'Time not set'}</p>
          </>
        ) : <p className="text-xs text-slate-500 dark:text-slate-400">No date yet</p>}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm">
          <span className="font-semibold text-slate-900 dark:text-slate-100">{job.company}</span>
          <span className="text-slate-500 dark:text-slate-400"> – {job.role}</span>
        </p>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
          <span className="font-medium text-slate-700 dark:text-slate-200">{roundTitle(r)}</span>
          {pos.total > 1 && <span>· round {pos.index} of {pos.total}</span>}
          <Tag tone={status.tone}>{status.label}</Tag>
          {r.mode && <Tag>{MODE_BY_ID[r.mode].label}</Tag>}
          {r.interviewerName && <span>· with {r.interviewerName}</span>}
          {r.reschedules.length > 0 && <span>· rescheduled {r.reschedules.length}×</span>}
          {bucket === 'closed' && <StatusBadge status={job.status} />}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap gap-1.5">
        {/* Only http(s) links: a restored backup could hold any text here. */}
        {open && isValidUrl(r.meetingUrl) && (
          <a href={r.meetingUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300 dark:hover:bg-brand-500/15">
            <ExternalLinkIcon width={14} height={14} /> Join
          </a>
        )}
        <Button size="sm" onClick={() => onOpen(job, r, 'details')} aria-label={`Update ${roundTitle(r)} with ${job.company}`}>Update</Button>
        <Button size="sm" variant="ghost" icon={<NoteIcon width={14} height={14} />} onClick={() => onOpen(job, r, 'prep')} aria-label={`Preparation and feedback for ${roundTitle(r)} with ${job.company}`}>Notes</Button>
        <Button size="sm" variant="ghost" onClick={() => onDetails(job)} aria-label={`Open the ${job.company} application`} title="Application details and timeline"><HistoryIcon /></Button>
      </div>
    </li>
  );
}

/** Pick the application, then the round dialog opens for it. */
function AddRoundPicker({ jobs, onPick, onCancel }) {
  const options = useMemo(() => jobs.filter((j) => isOpenJob(j)).sort((a, b) => a.company.localeCompare(b.company) || a.role.localeCompare(b.role)), [jobs]);
  const [jobId, setJobId] = useState('');
  const [error, setError] = useState('');
  if (!options.length) {
    return <p className="rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-400">There are no open applications. Add a job first, then schedule its interviews.</p>;
  }
  const submit = (e) => {
    e.preventDefault();
    if (!jobId) { setError('Choose the application this interview is for.'); document.getElementById('iv-job')?.focus(); return; }
    onPick(options.find((j) => j.id === jobId));
  };
  return (
    <form onSubmit={submit} noValidate aria-label="Add interview round" className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row sm:items-end dark:border-slate-800 dark:bg-slate-900">
      <div className="min-w-0 flex-1">
        <label htmlFor="iv-job" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Application</label>
        <select id="iv-job" value={jobId} onChange={(e) => { setJobId(e.target.value); setError(''); }} className={inputClass(error)} aria-invalid={error ? true : undefined} aria-describedby={error ? 'iv-job-error' : undefined}>
          <option value="">Choose…</option>
          {options.map((j) => <option key={j.id} value={j.id}>{j.company} – {j.role}</option>)}
        </select>
        {error && <p id="iv-job-error" className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      </div>
      <div className="flex gap-2">
        <Button onClick={onCancel}>Cancel</Button>
        <Button type="submit" variant="primary">Continue</Button>
      </div>
    </form>
  );
}

function Calendar({ items, onOpen, onDetails, today }) {
  const [month, setMonth] = useState(() => { const [y, m] = today.split('-').map(Number); return { y, m: m - 1 }; });
  const [selected, setSelected] = useState(today);
  const byDay = useMemo(() => {
    const m = new Map();
    for (const it of items) if (it.round.date) (m.get(it.round.date) || m.set(it.round.date, []).get(it.round.date)).push(it);
    for (const list of m.values()) list.sort(byDate);
    return m;
  }, [items]);
  const weeks = monthGrid(month.y, month.m);
  const title = new Date(month.y, month.m, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
  const shift = (n) => setMonth(({ y, m }) => { const d = new Date(y, m + n, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  const dayItems = byDay.get(selected) || [];

  return (
    <div className="space-y-4">
      <section aria-label={`Interview calendar, ${title}`} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2 border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
          <h2 className="mr-auto text-sm font-semibold" aria-live="polite">{title}</h2>
          <Button size="sm" variant="ghost" onClick={() => shift(-1)} aria-label="Previous month">‹</Button>
          <Button size="sm" onClick={() => { const [y, m] = today.split('-').map(Number); setMonth({ y, m: m - 1 }); setSelected(today); }}>Today</Button>
          <Button size="sm" variant="ghost" onClick={() => shift(1)} aria-label="Next month">›</Button>
        </div>
        <div className="text-xs">
          <div aria-hidden="true" className="grid grid-cols-7 border-b border-slate-200 bg-slate-50 text-center font-medium text-slate-500 dark:border-slate-800 dark:bg-slate-950/40 dark:text-slate-400">
            {WEEKDAYS.map((d) => <div key={d} className="py-1.5">{d}</div>)}
          </div>
          {weeks.map((week) => (
            <div key={week[0].date} className="grid grid-cols-7 border-b border-slate-100 last:border-b-0 dark:border-slate-800">
              {week.map(({ date, inMonth }) => {
                const list = byDay.get(date) || [];
                const isToday = date === today;
                const isSel = date === selected;
                const label = `${formatDay(date)}${list.length ? `, ${list.length} interview${list.length === 1 ? '' : 's'}` : ''}`;
                return (
                  <div key={date} className={`min-h-16 border-r border-slate-100 p-1 last:border-r-0 sm:min-h-24 dark:border-slate-800 ${inMonth ? '' : 'bg-slate-50/70 dark:bg-slate-950/40'} ${isSel ? 'ring-2 ring-brand-500 ring-inset' : ''}`}>
                    <button type="button" onClick={() => setSelected(date)} aria-label={label} aria-pressed={isSel}
                      className={`flex h-6 w-6 items-center justify-center rounded-full text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500
                        ${isToday ? 'bg-brand-600 text-white' : inMonth ? 'text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800' : 'text-slate-400 dark:text-slate-500'}`}>
                      {Number(date.slice(8))}
                    </button>
                    {list.length > 0 && (
                      <>
                        <div className="mt-1 flex flex-wrap gap-0.5 sm:hidden" aria-hidden="true">
                          {list.slice(0, 4).map((it) => <span key={it.round.id} className="h-1.5 w-1.5 rounded-full bg-brand-500" />)}
                        </div>
                        <ul className="mt-1 hidden space-y-0.5 sm:block">
                          {list.slice(0, 2).map((it) => {
                            const s = INTERVIEW_STATUS_BY_ID[it.round.status];
                            return (
                              <li key={it.round.id}>
                                <button type="button" onClick={() => onOpen(it.job, it.round, 'details')} title={`${it.job.company} – ${roundTitle(it.round)} (${s.label})`}
                                  className={`block w-full truncate rounded px-1 py-0.5 text-left text-[11px] font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500
                                    ${s.tone === 'success' ? 'bg-emerald-50 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300' : s.tone === 'danger' ? 'bg-rose-50 text-rose-800 dark:bg-rose-500/15 dark:text-rose-300' : s.tone === 'warning' ? 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' : 'bg-brand-50 text-brand-800 dark:bg-brand-500/15 dark:text-brand-200'}`}>
                                  {it.round.time ? `${formatTime(it.round.time)} ` : ''}{it.job.company}
                                </button>
                              </li>
                            );
                          })}
                          {list.length > 2 && <li><button type="button" onClick={() => setSelected(date)} className="px-1 text-[11px] text-slate-500 hover:underline dark:text-slate-400">+{list.length - 2} more</button></li>}
                        </ul>
                      </>
                    )}
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </section>
      <section aria-labelledby="day-title" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 id="day-title" className="border-b border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-slate-800">
          {selected === today ? 'Today' : formatDay(selected)} <span className="font-normal text-slate-500 dark:text-slate-400">· {dayItems.length} interview{dayItems.length === 1 ? '' : 's'}</span>
        </h2>
        {dayItems.length ? (
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {dayItems.map((it) => <RoundRow key={it.round.id} item={it} onOpen={onOpen} onDetails={onDetails} />)}
          </ul>
        ) : <p className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">No interviews on this day.</p>}
      </section>
    </div>
  );
}

/** Interview Calendar: every round of every application, as a list or a month calendar. */
export default function InterviewsPage({ jobs, today = toLocalDate(new Date()), onOpenRound, onDetails }) {
  const [view, setView] = useState('list');
  const [query, setQuery] = useState('');
  const [adding, setAdding] = useState(false);
  const [doneShown, setDoneShown] = useState(DONE_PAGE);
  // `today` changes at midnight, which moves rounds from Upcoming to Today to Needs an update.
  const items = useMemo(() => allRounds(jobs, new Date(), isOpenJob), [jobs, today]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = query.trim().toLowerCase();
  const visible = useMemo(() => items.filter((it) => matches(it, q)), [items, q]);
  const groups = useMemo(() => {
    const g = { needs_update: [], today: [], upcoming: [], not_scheduled: [], done: [], closed: [] };
    for (const it of visible) g[it.bucket].push(it);
    g.needs_update.sort(byDate);
    g.today.sort(byDate);
    g.upcoming.sort(byDate);
    g.not_scheduled.sort((a, b) => a.job.company.localeCompare(b.job.company));
    g.done.sort((a, b) => byDate(b, a));
    g.closed.sort(byDate);
    return g;
  }, [visible]);
  const open = (job, round, tab) => onOpenRound({ jobId: job.id, roundId: round?.id ?? null, tab });
  const counts = { upcoming: items.filter((i) => i.bucket === 'upcoming' || i.bucket === 'today').length, needs: items.filter((i) => i.bucket === 'needs_update').length };

  return (
    <>
      <PageHeader
        title="Interview Calendar"
        description={items.length
          ? `${counts.upcoming} upcoming${counts.needs ? `, ${counts.needs} need an update` : ''}. Each round has its own date, status and feedback.`
          : 'Plan every interview round of every application, with notes and feedback.'}
        actions={
          <>
            {items.length > 0 && <Segmented label="View" value={view} onChange={setView} options={[{ id: 'list', label: 'List' }, { id: 'calendar', label: 'Calendar' }]} />}
            {!adding && <Button variant="primary" icon={<PlusIcon />} onClick={() => setAdding(true)}>Add interview</Button>}
          </>
        }
      >
        {items.length > 0 && view === 'list' && <SearchInput value={query} onChange={setQuery} placeholder="Search company, role, round, interviewer…" label="Search interviews" className="w-full sm:w-80" />}
      </PageHeader>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-5xl space-y-5">
          {adding && <AddRoundPicker jobs={jobs} onCancel={() => setAdding(false)} onPick={(job) => { setAdding(false); open(job, null, 'details'); }} />}
          {items.length === 0 && !adding ? (
            <EmptyState icon={<CalendarIcon width={20} height={20} />} title="No interviews yet" action={<Button variant="primary" icon={<PlusIcon />} onClick={() => setAdding(true)}>Add interview</Button>}>
              Add each round (HR, technical, managerial, client or your own) to the application it belongs to. You can also add rounds from an application’s details.
            </EmptyState>
          ) : view === 'calendar' ? (
            <>
              <Calendar items={items} onOpen={open} onDetails={onDetails} today={today} />
              {groups.not_scheduled.length > 0 && <p className="text-xs text-slate-500 dark:text-slate-400">{groups.not_scheduled.length} round{groups.not_scheduled.length === 1 ? '' : 's'} without a date {groups.not_scheduled.length === 1 ? 'isn’t' : 'aren’t'} shown on the calendar. See them in the List view.</p>}
            </>
          ) : (
            <>
              {q && visible.length === 0 && <EmptyState title="No matches">No interview matches “{query.trim()}”.</EmptyState>}
              {SECTIONS.map((s) => {
                const list = s.id === 'done' ? groups.done.slice(0, doneShown) : groups[s.id];
                if (!groups[s.id].length && (!s.empty || q)) return null;
                return (
                  <section key={s.id} aria-labelledby={`iv-${s.id}`} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                    <h2 id={`iv-${s.id}`} className={`flex items-center gap-2 border-b border-slate-200 px-4 py-2.5 text-sm font-semibold dark:border-slate-800 ${s.tone}`}>
                      {s.title}
                      <span className="rounded-full bg-slate-100 px-1.5 text-[11px] font-medium text-slate-600 tabular-nums dark:bg-slate-800 dark:text-slate-300">{groups[s.id].length}</span>
                    </h2>
                    {s.hint && <p className="px-4 pt-2 text-xs text-slate-500 dark:text-slate-400">{s.hint}</p>}
                    {list.length ? (
                      <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                        {list.map((it) => <RoundRow key={it.round.id} item={it} onOpen={open} onDetails={onDetails} />)}
                      </ul>
                    ) : <p className="px-4 py-3 text-sm text-slate-500 dark:text-slate-400">{s.empty}</p>}
                    {s.id === 'done' && groups.done.length > doneShown && (
                      <button type="button" onClick={() => setDoneShown((n) => n + DONE_PAGE)} className="w-full border-t border-slate-100 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-inset dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800">
                        Show more ({groups.done.length - doneShown} older)
                      </button>
                    )}
                  </section>
                );
              })}
              {groups.closed.length > 0 && (
                <details className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
                  <summary className="cursor-pointer px-4 py-2.5 text-sm font-semibold text-slate-700 dark:text-slate-200">On closed applications ({groups.closed.length})</summary>
                  <p className="px-4 pb-2 text-xs text-slate-500 dark:text-slate-400">Rounds still open on applications that are rejected, withdrawn or decided.</p>
                  <ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
                    {groups.closed.map((it) => <RoundRow key={it.round.id} item={it} onOpen={open} onDetails={onDetails} />)}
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

