import { useState } from 'react';
import Modal from './Modal.jsx';
import Button from './ui/Button.jsx';
import StatusBadge from './ui/StatusBadge.jsx';
import OutcomeBadge from './ui/OutcomeBadge.jsx';
import Tag from './ui/Tag.jsx';
import PostingLink from './PostingLink.jsx';
import { errorProps, inputClass } from './ui/FormField.jsx';
import { BellIcon, CheckIcon, CloseIcon, EditIcon, MailIcon, PhoneIcon, PlusIcon } from './Icons.jsx';
import { OUTCOMES, OUTCOME_BY_ID } from '../constants.js';
import {
  MANUAL_EVENT_TYPES, TIMELINE_TYPES, cancelFollowUp, completeFollowUp, editFollowUpNotes, followUpBucket, logEvent,
  rescheduleFollowUp, scheduleFollowUp, setOutcome, toLocalDate, todayISO,
} from '../services/jobModel.js';
import { resumeLabel } from '../services/resumeModel.js';
import { INTERVIEW_STATUS_BY_ID, roundTitle } from '../services/interviewModel.js';
import { formatDay, formatTime } from '../utils.js';
import { OFFER_STATUS_BY_ID, formatMoney } from '../services/offerModel.js';

const BUCKET_TAG = {
  overdue: { tone: 'danger', label: 'Overdue' },
  today: { tone: 'warning', label: 'Due today' },
  upcoming: { tone: 'neutral', label: 'Upcoming' },
  closed: { tone: 'neutral', label: 'Application closed' },
  done: { tone: 'success', label: 'Completed' },
  cancelled: { tone: 'neutral', label: 'Cancelled' },
};

const when = (iso) => `${formatDay(toLocalDate(iso))}, ${formatTime(new Date(iso))}`;
const label = 'mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300';
const optional = <span className="font-normal text-slate-500 dark:text-slate-400"> (optional)</span>;

function Section({ title, action, children }) {
  return (
    <section className="border-t border-slate-200 px-5 py-4 dark:border-slate-800">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h3 className="text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">{title}</h3>
        {action}
      </div>
      {children}
    </section>
  );
}

function Fact({ term, children }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] text-slate-500 dark:text-slate-400">{term}</dt>
      <dd className="truncate text-sm text-slate-800 dark:text-slate-100">{children || <span className="text-slate-400 dark:text-slate-500">—</span>}</dd>
    </div>
  );
}

/** Inline form to change a scheduled follow-up's notes. */
function NotesForm({ id, initial, onSubmit, onCancel }) {
  const [notes, setNotes] = useState(initial);
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (notes.trim() === initial) { onCancel(); return; }
    setBusy(true);
    const ok = await onSubmit(notes);
    setBusy(false);
    if (ok) onCancel();
  };
  return (
    <form onSubmit={submit} noValidate className="mt-2 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950/40">
      <div>
        <label htmlFor={`${id}-notes`} className={label}>Notes</label>
        <textarea id={`${id}-notes`} rows={2} value={notes} maxLength={1000} autoFocus onChange={(e) => setNotes(e.target.value)} className={`${inputClass()} resize-y`} />
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">The previous notes stay on the timeline.</p>
      </div>
      <div className="flex justify-end gap-2">
        <Button size="sm" onClick={onCancel}>Cancel</Button>
        <Button size="sm" type="submit" variant="primary" disabled={busy}>Save notes</Button>
      </div>
    </form>
  );
}

/** Inline form: a date (required or optional) and notes. Used to add, complete and reschedule follow-ups. */
function DateNotesForm({ id, dateLabel, dateRequired, notesLabel, notesPlaceholder, submitLabel, minDate, onSubmit, onCancel }) {
  const [date, setDate] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  let error = '';
  if (submitted) {
    if (dateRequired && !date) error = 'Choose a date.';
    else if (date && minDate && date < minDate) error = 'The date can’t be in the past.';
  }
  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if ((dateRequired && !date) || (date && minDate && date < minDate)) {
      document.getElementById(`${id}-date`)?.focus();
      return;
    }
    setBusy(true);
    const ok = await onSubmit({ date, notes });
    setBusy(false);
    if (ok) onCancel();
  };
  return (
    <form onSubmit={submit} noValidate className="mt-2 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950/40">
      <div>
        <label htmlFor={`${id}-date`} className={label}>{dateLabel}{!dateRequired && optional}</label>
        <input id={`${id}-date`} type="date" min={minDate} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass(error)} {...errorProps(`${id}-date`, error)} />
        {error && <p id={`${id}-date-error`} className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      </div>
      <div>
        <label htmlFor={`${id}-notes`} className={label}>{notesLabel}{optional}</label>
        <textarea id={`${id}-notes`} rows={2} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} className={`${inputClass()} resize-y`} placeholder={notesPlaceholder} />
      </div>
      <div className="flex justify-end gap-2">
        <Button size="sm" onClick={onCancel}>Cancel</Button>
        <Button size="sm" type="submit" variant="primary" disabled={busy}>{submitLabel}</Button>
      </div>
    </form>
  );
}

function FollowUpItem({ job, followUp: f, today, open, onOpen, onApply }) {
  const bucket = followUpBucket(f, job, today);
  const tag = BUCKET_TAG[bucket];
  const scheduled = f.status === 'scheduled';
  return (
    <li className="py-3">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className={`text-sm font-medium ${f.status === 'cancelled' ? 'text-slate-500 line-through dark:text-slate-400' : 'text-slate-900 dark:text-slate-100'}`}>
          {formatDay(f.dueDate)}
        </span>
        <Tag tone={tag.tone}>{tag.label}</Tag>
        {f.status === 'done' && <span className="text-xs text-slate-500 dark:text-slate-400">done {when(f.doneAt)}</span>}
      </div>
      {f.notes && <p className="mt-1 text-sm whitespace-pre-line text-slate-700 dark:text-slate-300">{f.notes}</p>}
      {f.doneNotes && <p className="mt-1 text-sm whitespace-pre-line text-slate-700 dark:text-slate-300"><span className="font-medium">Result:</span> {f.doneNotes}</p>}
      {f.reschedules.length > 0 && (
        <ul className="mt-1 space-y-0.5 text-xs text-slate-500 dark:text-slate-400" aria-label="Reschedule history">
          {f.reschedules.map((r) => (
            <li key={r.at}>Moved from {formatDay(r.from)} to {formatDay(r.to)} on {formatDay(toLocalDate(r.at))}{r.notes ? ` – ${r.notes}` : ''}</li>
          ))}
        </ul>
      )}
      {scheduled && !open && (
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Button size="sm" icon={<CheckIcon width={14} height={14} />} onClick={() => onOpen('done')} aria-label={`Mark follow-up due ${formatDay(f.dueDate)} done`}>Done</Button>
          <Button size="sm" variant="ghost" onClick={() => onOpen('notes')} aria-label={`Edit notes of follow-up due ${formatDay(f.dueDate)}`}>Edit notes</Button>
          <Button size="sm" variant="ghost" onClick={() => onOpen('reschedule')} aria-label={`Reschedule follow-up due ${formatDay(f.dueDate)}`}>Reschedule</Button>
          <Button size="sm" variant="ghost" onClick={() => onApply((j, now) => cancelFollowUp(j, f.id, now), 'Follow-up cancelled')} aria-label={`Cancel follow-up due ${formatDay(f.dueDate)}`}>Cancel follow-up</Button>
        </div>
      )}
      {open === 'done' && (
        <DateNotesForm
          id={`done-${f.id}`}
          dateLabel="Next follow-up"
          notesLabel="How did it go?"
          notesPlaceholder="e.g. Recruiter replied, sending the test on Monday"
          submitLabel="Mark done"
          minDate={today}
          onCancel={() => onOpen(null)}
          onSubmit={({ date, notes }) => onApply((j, now) => completeFollowUp(j, f.id, { notes, nextDate: date }, now), date ? 'Follow-up done, next one scheduled' : 'Follow-up marked done')}
        />
      )}
      {open === 'notes' && (
        <NotesForm
          id={`notes-${f.id}`}
          initial={f.notes}
          onCancel={() => onOpen(null)}
          onSubmit={(notes) => onApply((j, now) => editFollowUpNotes(j, f.id, notes, now), 'Follow-up notes saved')}
        />
      )}
      {open === 'reschedule' && (
        <DateNotesForm
          id={`resched-${f.id}`}
          dateLabel="New date"
          dateRequired
          notesLabel="Reason"
          notesPlaceholder="e.g. Recruiter on leave until Monday"
          submitLabel="Reschedule"
          minDate={today}
          onCancel={() => onOpen(null)}
          onSubmit={({ date, notes }) => (date === f.dueDate ? Promise.resolve(true) : onApply((j, now) => rescheduleFollowUp(j, f.id, { dueDate: date, notes }, now), `Follow-up moved to ${formatDay(date)}`))}
        />
      )}
    </li>
  );
}

function OutcomeForm({ job, onApply }) {
  const [value, setValue] = useState(job.outcome);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const changed = value !== job.outcome;
  const willMove = changed && (value === 'rejected' || job.outcome === 'rejected');
  const submit = async (e) => {
    e.preventDefault();
    if (!changed) return;
    setBusy(true);
    const ok = await onApply((j, now) => setOutcome(j, value, now, note), `Outcome set to ${OUTCOME_BY_ID[value].label}`);
    setBusy(false);
    if (ok) setNote('');
  };
  return (
    <form onSubmit={submit} noValidate className="space-y-2">
      <div className="flex flex-wrap items-end gap-2">
        <div className="min-w-40 flex-1">
          <label htmlFor="panel-outcome" className={label}>Outcome</label>
          <select id="panel-outcome" value={value} onChange={(e) => setValue(e.target.value)} className={inputClass()}>
            {OUTCOMES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </div>
        <Button type="submit" variant="primary" disabled={!changed || busy}>Save outcome</Button>
      </div>
      {changed && (
        <div>
          <label htmlFor="panel-outcome-note" className={label}>Note for the timeline{optional}</label>
          <input id="panel-outcome-note" value={note} maxLength={500} onChange={(e) => setNote(e.target.value)} className={inputClass()} placeholder="e.g. Accepted another offer" />
        </div>
      )}
      <p className="text-xs text-slate-500 dark:text-slate-400">
        {willMove
          ? value === 'rejected' ? 'The card moves to the Rejected column.' : 'The card moves back to the column it was in before Rejected.'
          : 'No Response never changes to Rejected on its own: you decide.'}
      </p>
    </form>
  );
}

function EventForm({ job, today, onApply, onDone }) {
  const [type, setType] = useState('recruiter_contacted');
  const [date, setDate] = useState(today);
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const errors = {};
  if (submitted) {
    if (date && date > today) errors.date = 'The date can’t be in the future.';
    if (type === 'note' && !notes.trim()) errors.notes = 'Write the note.';
  }
  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    if ((date && date > today) || (type === 'note' && !notes.trim())) return;
    setBusy(true);
    const ok = await onApply((j, now) => logEvent(j, { type, notes, date }, now), `${TIMELINE_TYPES[type]} added to the timeline`);
    setBusy(false);
    if (ok) onDone();
  };
  return (
    <form onSubmit={submit} noValidate className="mb-3 space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-700 dark:bg-slate-950/40">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor="event-type" className={label}>What happened</label>
          <select id="event-type" value={type} onChange={(e) => setType(e.target.value)} className={inputClass()}>
            {MANUAL_EVENT_TYPES.map((t) => <option key={t} value={t}>{TIMELINE_TYPES[t]}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="event-date" className={label}>When</label>
          <input id="event-date" type="date" max={today} value={date} onChange={(e) => setDate(e.target.value)} className={inputClass(errors.date)} {...errorProps('event-date', errors.date)} />
          {errors.date && <p id="event-date-error" className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.date}</p>}
        </div>
      </div>
      <div>
        <label htmlFor="event-notes" className={label}>Notes{type !== 'note' && optional}</label>
        <textarea id="event-notes" rows={2} value={notes} maxLength={1000} onChange={(e) => setNotes(e.target.value)} className={`${inputClass(errors.notes)} resize-y`} {...errorProps('event-notes', errors.notes)}
          placeholder={type === 'recruiter_contacted' ? `e.g. Called ${job.contactName || 'the recruiter'} about next steps` : type === 'interview_completed' ? 'e.g. Technical round, went well' : ''} />
        {errors.notes && <p id="event-notes-error" className="mt-1 text-xs text-rose-600 dark:text-rose-400">{errors.notes}</p>}
      </div>
      <div className="flex justify-end gap-2">
        <Button size="sm" onClick={onDone}>Cancel</Button>
        <Button size="sm" type="submit" variant="primary" disabled={busy}>Add to timeline</Button>
      </div>
    </form>
  );
}

/** "In Progress → Rejected" for an outcome change carried by a status move. */
function OutcomeChange({ from, to }) {
  const name = (id) => OUTCOME_BY_ID[id]?.label ?? id;
  return (
    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
      Outcome: {from ? <>{name(from)} <span aria-hidden="true">→</span><span className="sr-only">to</span> {name(to)}</> : name(to)}
    </p>
  );
}

/**
 * Side panel for one job: outcome, recruiter, follow-ups and the timeline.
 * Every change here is saved straight away through `onApply(mutate, message)`,
 * which applies `mutate(latestStoredJob, now)` with one timestamp for the action.
 */
export default function JobPanel({ job, resumeById = new Map(), offer = null, onClose, onEdit, onApply, onOpenRound, onOpenOffers }) {
  return job ? <Panel key={job.id} job={job} resumeById={resumeById} offer={offer} onClose={onClose} onEdit={onEdit} onApply={onApply} onOpenRound={onOpenRound} onOpenOffers={onOpenOffers} /> : null;
}

/** The offer linked to this application (Stage 7), managed in My Offers. */
function OfferSummary({ offer, onOpenOffers }) {
  if (!offer) {
    return (
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
        <p className="flex-1 text-sm text-slate-500 dark:text-slate-400">No offer details recorded for this application.</p>
        {onOpenOffers && <Button size="sm" onClick={onOpenOffers}>Open My Offers</Button>}
      </div>
    );
  }
  const s = OFFER_STATUS_BY_ID[offer.status];
  const pay = [
    offer.ctc !== null && `Total CTC ${formatMoney(offer.ctc, offer.currency)}`,
    offer.fixed !== null && `fixed ${formatMoney(offer.fixed, offer.currency)}`,
    offer.variable !== null && `variable ${formatMoney(offer.variable, offer.currency)}`,
  ].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="min-w-0 flex-1 text-sm">
        <p className="flex flex-wrap items-center gap-2"><Tag tone={s.tone}>Offer {s.label}</Tag><span className="text-xs text-slate-500 dark:text-slate-400">{offer.receivedDate ? `received ${formatDay(offer.receivedDate)}` : 'date received not recorded'}{offer.expiryDate ? ` · expires ${formatDay(offer.expiryDate)}` : ''}</span></p>
        {pay && <p className="mt-1 text-slate-800 tabular-nums dark:text-slate-200">{pay}</p>}
      </div>
      {onOpenOffers && <Button size="sm" onClick={onOpenOffers}>Open My Offers</Button>}
    </div>
  );
}

/** Every round of this application, by date (rounds without a date last). */
function InterviewRounds({ job, onOpenRound }) {
  const rounds = [...(job.interviews || [])].sort((a, b) => (a.date ? `${a.date}|${a.time || '99:99'}` : '~').localeCompare(b.date ? `${b.date}|${b.time || '99:99'}` : '~') || a.createdAt.localeCompare(b.createdAt));
  if (!rounds.length) return <p className="text-sm text-slate-500 dark:text-slate-400">No interview rounds yet.</p>;
  return (
    <ol className="divide-y divide-slate-100 dark:divide-slate-800" aria-label="Interview rounds">
      {rounds.map((r, i) => {
        const s = INTERVIEW_STATUS_BY_ID[r.status];
        return (
          <li key={r.id} className="flex flex-col gap-2 py-2.5 sm:flex-row sm:items-center">
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
                <span className="font-medium text-slate-900 dark:text-slate-100">{i + 1}. {roundTitle(r)}</span>
                <Tag tone={s.tone}>{s.label}</Tag>
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {r.date ? `${formatDay(r.date)}${r.time ? `, ${formatTime(r.time)}` : ''}` : 'Date not set'}
                {r.interviewerName && ` · ${r.interviewerName}`}
                {r.reschedules.length > 0 && ` · rescheduled ${r.reschedules.length}×`}
              </p>
            </div>
            <div className="flex shrink-0 gap-1.5">
              <Button size="sm" onClick={() => onOpenRound({ jobId: job.id, roundId: r.id, tab: 'details' })} aria-label={`Update ${roundTitle(r)}`}>Update</Button>
              <Button size="sm" variant="ghost" onClick={() => onOpenRound({ jobId: job.id, roundId: r.id, tab: 'prep' })} aria-label={`Notes for ${roundTitle(r)}`}>Notes</Button>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** The resume sent: the linked library version, or the name typed before the library existed. */
function resumeText(job, resumeById) {
  const linked = job.resumeId ? resumeById.get(job.resumeId) : null;
  if (linked) return `${resumeLabel(linked)} (${linked.fileName})`;
  if (job.resume) return job.resumeId ? `${job.resume} (deleted from My Resumes)` : job.resume;
  return '';
}

function Panel({ job, resumeById, offer, onClose, onEdit, onApply, onOpenRound, onOpenOffers }) {
  const today = todayISO();
  const [openForm, setOpenForm] = useState(null); // { id, mode } for a follow-up, or 'add' / 'event'
  const scheduled = job.followUps.filter((f) => f.status === 'scheduled').sort((a, b) => a.dueDate.localeCompare(b.dueDate));
  const past = job.followUps.filter((f) => f.status !== 'scheduled').sort((a, b) => (b.doneAt || b.cancelledAt).localeCompare(a.doneAt || a.cancelledAt));
  const timeline = [...job.timeline].reverse();

  return (
    <Modal open onClose={onClose} labelledBy="panel-title" size="max-w-xl" placement="right">
      <div className="flex shrink-0 items-start gap-3 px-5 py-4">
        <div className="min-w-0 flex-1">
          <h2 id="panel-title" className="truncate text-base font-semibold">{job.company}</h2>
          <p className="truncate text-sm text-slate-600 dark:text-slate-300">{job.role}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <StatusBadge status={job.status} />
            <OutcomeBadge outcome={job.outcome} always />
            {job.linkedinUrl && <PostingLink job={job} />}
          </div>
        </div>
        <Button size="sm" icon={<EditIcon width={14} height={14} />} onClick={() => onEdit(job)}>Edit</Button>
        <button type="button" onClick={onClose} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800" aria-label="Close details">
          <CloseIcon />
        </button>
      </div>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto">
        <Section title="Application">
          <dl className="grid grid-cols-2 gap-x-4 gap-y-3 sm:grid-cols-3">
            <Fact term="Found on">{job.source}</Fact>
            <Fact term="Applied through">{job.status === 'wishlist' ? 'Not applied yet' : job.appliedVia}</Fact>
            <Fact term="Location">{job.location}</Fact>
            <Fact term="Saved">{formatDay(job.savedAt)}</Fact>
            <Fact term="Applied">{job.appliedAt && formatDay(job.appliedAt)}</Fact>
            <Fact term="Interview">{job.interviewDate && `${formatDay(job.interviewDate)}${job.interviewTime ? `, ${formatTime(job.interviewTime)}` : ''}`}</Fact>
            <div className="col-span-2 min-w-0 sm:col-span-3">
              <dt className="text-[11px] text-slate-500 dark:text-slate-400">Resume used</dt>
              <dd className="text-sm break-words text-slate-800 dark:text-slate-100">{resumeText(job, resumeById) || <span className="text-slate-400 dark:text-slate-500">—</span>}</dd>
            </div>
          </dl>
          <div className="mt-4"><OutcomeForm key={job.outcome} job={job} onApply={onApply} /></div>
        </Section>

        <Section
          title={`Interviews${job.interviews?.length ? ` (${job.interviews.length})` : ''}`}
          action={<Button size="sm" icon={<PlusIcon width={14} height={14} />} onClick={() => onOpenRound({ jobId: job.id, roundId: null, tab: 'details' })}>Add round</Button>}
        >
          <InterviewRounds job={job} onOpenRound={onOpenRound} />
        </Section>

        {(offer || job.status === 'offer' || job.outcome === 'offer_accepted' || job.outcome === 'offer_declined') && (
          <Section title="Offer">
            <OfferSummary offer={offer} onOpenOffers={onOpenOffers} />
          </Section>
        )}

        <Section title="Recruiter">
          {job.contactName || job.contactEmail || job.contactPhone ? (
            <div className="space-y-1 text-sm">
              {job.contactName && <p className="font-medium text-slate-900 dark:text-slate-100">{job.contactName}</p>}
              {job.contactEmail && (
                <p><a href={`mailto:${job.contactEmail}`} className="inline-flex items-center gap-1.5 text-brand-700 hover:underline dark:text-brand-300"><MailIcon width={14} height={14} />{job.contactEmail}</a></p>
              )}
              {job.contactPhone && (
                <p><a href={`tel:${job.contactPhone.replace(/[^\d+]/g, '')}`} className="inline-flex items-center gap-1.5 text-brand-700 hover:underline dark:text-brand-300"><PhoneIcon width={14} height={14} />{job.contactPhone}</a></p>
              )}
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">No recruiter details yet. Add a name, email and phone with Edit.</p>
          )}
        </Section>

        <Section
          title={`Follow-ups${job.followUps.length ? ` (${job.followUps.length})` : ''}`}
          action={openForm !== 'add' && <Button size="sm" icon={<PlusIcon width={14} height={14} />} onClick={() => setOpenForm('add')}>Add follow-up</Button>}
        >
          {openForm === 'add' && (
            <DateNotesForm
              id="new-followup"
              dateLabel="Follow up on"
              dateRequired
              notesLabel="Notes"
              notesPlaceholder="e.g. Email Priya about the technical round"
              submitLabel="Schedule"
              minDate={today}
              onCancel={() => setOpenForm(null)}
              onSubmit={({ date, notes }) => onApply((j, now) => scheduleFollowUp(j, { dueDate: date, notes }, now), `Follow-up scheduled for ${formatDay(date)}`)}
            />
          )}
          {job.followUps.length === 0 && openForm !== 'add' && (
            <p className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400"><BellIcon width={14} height={14} /> No follow-ups yet.</p>
          )}
          {scheduled.length > 0 && (
            <ul className="divide-y divide-slate-100 dark:divide-slate-800" aria-label="Scheduled follow-ups">
              {scheduled.map((f) => (
                <FollowUpItem key={f.id} job={job} followUp={f} today={today}
                  open={openForm?.id === f.id ? openForm.mode : null}
                  onOpen={(mode) => setOpenForm(mode ? { id: f.id, mode } : null)}
                  onApply={onApply} />
              ))}
            </ul>
          )}
          {past.length > 0 && (
            <>
              <h4 className="mt-3 text-xs font-medium text-slate-500 dark:text-slate-400">Completed and cancelled</h4>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800" aria-label="Completed and cancelled follow-ups">
                {past.map((f) => <FollowUpItem key={f.id} job={job} followUp={f} today={today} open={null} onOpen={() => {}} onApply={onApply} />)}
              </ul>
            </>
          )}
        </Section>

        <Section
          title="Timeline"
          action={openForm !== 'event' && <Button size="sm" icon={<PlusIcon width={14} height={14} />} onClick={() => setOpenForm('event')}>Add event</Button>}
        >
          {openForm === 'event' && <EventForm job={job} today={today} onApply={onApply} onDone={() => setOpenForm(null)} />}
          <ol className="relative space-y-4 border-l border-slate-200 pl-4 dark:border-slate-700" aria-label="Timeline, newest first">
            {timeline.map((e) => (
              <li key={e.id} className="relative">
                <span className="absolute top-1.5 -left-[21px] h-2.5 w-2.5 rounded-full border-2 border-white bg-brand-500 dark:border-slate-900 dark:bg-brand-400" aria-hidden="true" />
                <p className="text-sm font-medium text-slate-900 dark:text-slate-100">{TIMELINE_TYPES[e.type]}</p>
                {e.description !== TIMELINE_TYPES[e.type] && <p className="text-sm text-slate-700 dark:text-slate-300">{e.description}</p>}
                {/* Status moves name both statuses in the description; an outcome synced with the move is shown here. */}
                {e.toStatus && e.toOutcome && <OutcomeChange from={e.fromOutcome} to={e.toOutcome} />}
                {e.notes && <p className="mt-1 rounded-md bg-slate-50 px-2 py-1 text-sm whitespace-pre-line text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">{e.notes}</p>}
                <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  <time dateTime={e.at}>{when(e.at)}</time>
                  {e.migrated && <> · from earlier records, exact time unknown</>}
                </p>
              </li>
            ))}
          </ol>
        </Section>
      </div>
    </Modal>
  );
}

