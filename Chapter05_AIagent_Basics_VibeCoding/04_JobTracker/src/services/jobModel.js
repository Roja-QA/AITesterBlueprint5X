/**
 * Job record shape (schema v4) and the pure functions that create, change
 * and upgrade it. No IndexedDB or React here, so the rules are easy to test.
 *
 * v4 job:
 * { id, company, role, linkedinUrl, location, resume, resumeId, salary, jobDescription, notes,
 *   source: where the job was found, appliedVia: where the application was sent,
 *   status, outcome: OUTCOMES id,
 *   contactName, contactEmail, contactPhone (the recruiter),
 *   savedAt: 'YYYY-MM-DD', appliedAt: 'YYYY-MM-DD' | '',
 *   interviewDate: 'YYYY-MM-DD' | '', interviewTime: 'HH:MM' | '',
 *   followUps: [{ id, dueDate, notes, status: 'scheduled' | 'done' | 'cancelled',
 *                 createdAt, doneAt, doneNotes, cancelledAt,
 *                 reschedules: [{ from, to, at, notes }], migrated? }],
 *   timeline: [{ id, at, type, description, notes, fromStatus, toStatus,
 *                fromOutcome, toOutcome, followUpId, migrated? }],
 *   statusHistory: [{ status, at: ISO, migrated?: true }],
 *   createdAt: ISO, updatedAt: ISO }
 *
 * `resume` is the resume's name as text (kept from v1 for backward
 * compatibility); `resumeId` (Stage 4, optional) links the job to one version
 * in the resume library, and `resume` then holds that version's label.
 *
 * Every timestamp is a full ISO time (UTC); every calendar date is the
 * user's local YYYY-MM-DD. History is append-only: rescheduling keeps the old
 * date in `reschedules`, cancelling keeps the follow-up, and the timeline only
 * grows.
 *
 * Older shapes: v1 had a single `dateApplied`; v2/v3 had one `followUpDate`
 * plus a `followUpLog` of completed follow-ups and no timeline. upgradeJobRecord
 * converts all of them (the database snapshots the originals first).
 */
import { JOB_SOURCES, OUTCOME_BY_ID, STATUS_BY_ID } from '../constants.js';
import { dateOr, describeDay, describeTime, isDateString, isIsoTime, isTimeString, newId, str, toLocalDate, todayISO } from './core.js';

export { isDateString, isTimeString, newId, toLocalDate, todayISO };
export { JOB_SOURCES };

const validStatus = (s) => (STATUS_BY_ID[s] ? s : 'wishlist');
const validOutcome = (o) => (OUTCOME_BY_ID[o] ? o : 'in_progress');
const statusLabel = (s) => STATUS_BY_ID[s]?.label ?? s;
const outcomeLabel = (o) => OUTCOME_BY_ID[o]?.label ?? o;

// ---------- Sources ----------
const SOURCE_ALIASES = { 'company website': 'Company Career Page', 'company site': 'Company Career Page', 'career page': 'Company Career Page' };

/**
 * The listed spelling of a known source ("linkedin" → "LinkedIn", the old
 * "Company website" → "Company Career Page"). Any other text is the user's
 * own source and is kept as typed; it is grouped under "Other".
 */
export function canonicalSource(value) {
  const v = str(value).trim();
  if (!v) return '';
  const key = v.toLowerCase().replace(/\s+/g, ' ');
  return SOURCE_ALIASES[key] || JOB_SOURCES.find((s) => s.toLowerCase() === key) || v;
}

/** The list option a stored source falls under: itself, or "Other" for custom text. */
export const sourceOption = (value) => (!value ? '' : JOB_SOURCES.includes(value) ? value : 'Other');

// ---------- Outcomes ----------
/** In Progress and No Response still need action; the others close the application. */
export const isOpenJob = (job) => (OUTCOME_BY_ID[job.outcome]?.open ?? true) && job.status !== 'rejected';

/** The status to return to when a rejection is undone: the last non-rejected one. */
function statusBeforeRejection(job) {
  const history = job.statusHistory || [];
  for (let i = history.length - 1; i >= 0; i -= 1) if (history[i].status !== 'rejected') return history[i].status;
  return job.appliedAt ? 'applied' : 'wishlist';
}

/**
 * Keep status and outcome consistent: the Rejected column and the Rejected
 * outcome always go together. Whichever one the user changed wins.
 * No other outcome moves the card, and nothing is ever set to Rejected
 * automatically (No Response stays No Response).
 */
function syncStatusAndOutcome(prev, next) {
  const statusChanged = next.status !== prev.status;
  const outcomeChanged = next.outcome !== prev.outcome;
  if (outcomeChanged && next.outcome === 'rejected') next.status = 'rejected';
  else if (outcomeChanged && prev.outcome === 'rejected' && next.status === 'rejected') next.status = statusBeforeRejection(prev);
  else if (statusChanged && next.status === 'rejected') next.outcome = 'rejected';
  else if (statusChanged && prev.status === 'rejected' && next.outcome === 'rejected') next.outcome = 'in_progress';
  // Records that broke the rule elsewhere (e.g. an edited backup).
  if (next.status === 'rejected') next.outcome = 'rejected';
  else if (next.outcome === 'rejected') next.status = 'rejected';
}

// ---------- Timeline ----------
export const TIMELINE_TYPES = {
  wishlist_added: 'Job added to Wishlist',
  applied: 'Application submitted',
  status_changed: 'Status changed',
  followup_scheduled: 'Follow-up scheduled',
  followup_rescheduled: 'Follow-up rescheduled',
  followup_edited: 'Follow-up notes edited',
  followup_completed: 'Follow-up completed',
  followup_cancelled: 'Follow-up cancelled',
  recruiter_contacted: 'Recruiter contacted',
  interview_scheduled: 'Interview scheduled',
  interview_rescheduled: 'Interview rescheduled',
  interview_cancelled: 'Interview date removed',
  interview_completed: 'Interview completed',
  offer_received: 'Offer received',
  rejected: 'Application rejected',
  withdrawn: 'Application withdrawn',
  outcome_changed: 'Outcome changed',
  note: 'Note',
};

/** Events the user can add by hand from the job panel. */
export const MANUAL_EVENT_TYPES = ['recruiter_contacted', 'interview_completed', 'note'];

function makeEvent(type, at, fields = {}) {
  return {
    id: newId(),
    at,
    type,
    description: fields.description || TIMELINE_TYPES[type],
    notes: str(fields.notes).trim(),
    fromStatus: fields.fromStatus || '',
    toStatus: fields.toStatus || '',
    fromOutcome: fields.fromOutcome || '',
    toOutcome: fields.toOutcome || '',
    followUpId: fields.followUpId || '',
    ...(fields.migrated ? { migrated: true } : {}),
  };
}

const REPEAT_WINDOW_MS = 5000;
/** The same event recorded twice within a few seconds (double click, two tabs) is kept once. */
function isRepeat(a, b) {
  return a.type === b.type && a.description === b.description && a.notes === b.notes
    && a.followUpId === b.followUpId && a.toStatus === b.toStatus && a.toOutcome === b.toOutcome
    && Math.abs(Date.parse(a.at) - Date.parse(b.at)) < REPEAT_WINDOW_MS;
}

function appendEvents(timeline, events) {
  const out = [...(timeline || [])];
  for (const e of events) if (!out.slice(-10).some((old) => isRepeat(old, e))) out.push(e);
  return out;
}

const interviewWhen = (date, time) => `${describeDay(date)}${time ? ` at ${describeTime(time)}` : ''}`;

/** The event for a status move, or null. `history` is the status history before the move. */
function statusEvent(prev, next, at) {
  const from = prev.status;
  const to = next.status;
  const base = { fromStatus: from, toStatus: to };
  const seen = (prev.statusHistory || []).some((h) => h.status === to);
  const move = seen ? `Moved back to ${statusLabel(to)} from ${statusLabel(from)}` : `Moved from ${statusLabel(from)} to ${statusLabel(to)}`;
  if (to === 'rejected') return makeEvent('rejected', at, { ...base, description: move });
  if (to === 'offer' && !seen) return makeEvent('offer_received', at, { ...base, description: move });
  const neverApplied = !(prev.statusHistory || []).some((h) => h.status !== 'wishlist');
  if (to === 'applied' && from === 'wishlist' && neverApplied) return makeEvent('applied', at, { ...base, description: move });
  return makeEvent('status_changed', at, { ...base, description: move });
}

function outcomeType(outcome) {
  if (outcome === 'rejected') return 'rejected';
  if (outcome === 'withdrawn') return 'withdrawn';
  return 'outcome_changed';
}

/** One event for an interview date being set, moved or removed; null when unchanged. */
function interviewEvent(prev, next, at) {
  const before = prev.interviewDate || '';
  const after = next.interviewDate || '';
  if (before === after && (prev.interviewTime || '') === (next.interviewTime || '')) return null;
  if (!after) return makeEvent('interview_cancelled', at, { description: `Interview date removed (was ${interviewWhen(before, prev.interviewTime)})` });
  if (!before) return makeEvent('interview_scheduled', at, { description: `Interview scheduled for ${interviewWhen(after, next.interviewTime)}` });
  return makeEvent('interview_rescheduled', at, {
    description: `Interview moved from ${interviewWhen(before, prev.interviewTime)} to ${interviewWhen(after, next.interviewTime)}`,
  });
}

// ---------- Field helpers ----------
/** Interview time only makes sense with a date. */
function interviewFields(dateValue, timeValue) {
  const interviewDate = dateOr(dateValue);
  return { interviewDate, interviewTime: interviewDate && isTimeString(timeValue) ? timeValue : '' };
}

/** A job cannot be applied to before it was saved. */
function clampSavedAt(job) {
  if (job.appliedAt && job.savedAt && job.savedAt > job.appliedAt) return { ...job, savedAt: job.appliedAt };
  return job;
}

const TEXT_FIELDS = ['company', 'role', 'linkedinUrl', 'location', 'resume', 'resumeId', 'salary', 'contactName', 'contactEmail', 'contactPhone'];

/** The date a card shows and sorts by: saved date in Wishlist, applied date elsewhere. */
export function primaryDate(job) {
  return job.status === 'wishlist' ? job.savedAt : job.appliedAt || job.savedAt;
}

// ---------- Create / update ----------
/**
 * Build a new v4 job from form data. The first timeline event is "Job added
 * to Wishlist", or "Application submitted" when it starts in a later column.
 * A `followUpDate` (and `followUpNotes`) in the data schedules the first follow-up.
 */
export function createJob(data, now = new Date()) {
  const at = now.toISOString();
  const status = validStatus(data.status);
  let job = {
    id: newId(),
    company: str(data.company).trim(),
    role: str(data.role).trim(),
    linkedinUrl: str(data.linkedinUrl).trim(),
    source: canonicalSource(data.source),
    appliedVia: status === 'wishlist' ? '' : canonicalSource(data.appliedVia),
    location: str(data.location).trim(),
    resume: str(data.resume).trim(),
    resumeId: str(data.resumeId).trim(),
    salary: str(data.salary).trim(),
    jobDescription: str(data.jobDescription),
    notes: str(data.notes),
    contactName: str(data.contactName).trim(),
    contactEmail: str(data.contactEmail).trim(),
    contactPhone: str(data.contactPhone).trim(),
    ...interviewFields(data.interviewDate, data.interviewTime),
    status,
    outcome: status === 'rejected' ? 'rejected' : validOutcome(data.outcome),
    savedAt: isDateString(data.savedAt) ? data.savedAt : toLocalDate(now),
    appliedAt: status === 'wishlist' ? '' : isDateString(data.appliedAt) ? data.appliedAt : toLocalDate(now),
    followUps: [],
    timeline: [],
    statusHistory: [{ status, at }],
    createdAt: at,
    updatedAt: at,
  };
  if (job.outcome === 'rejected') job.status = 'rejected';

  const events = [
    status === 'wishlist'
      ? makeEvent('wishlist_added', at, { toStatus: status })
      : makeEvent('applied', at, { toStatus: status, description: status === 'applied' ? 'Application submitted' : `Application submitted · added as ${statusLabel(status)}` }),
  ];
  if (job.outcome !== 'in_progress' && job.outcome !== 'rejected') {
    events.push(makeEvent(outcomeType(job.outcome), at, { toOutcome: job.outcome, description: `Outcome set to ${outcomeLabel(job.outcome)}` }));
  }
  if (job.interviewDate) events.push(interviewEvent({}, job, at));
  job.timeline = appendEvents([], events);
  job = clampSavedAt(job);
  if (isDateString(data.followUpDate)) job = scheduleFollowUp(job, { dueDate: data.followUpDate, notes: data.followUpNotes }, now);
  return job;
}

/**
 * Apply edits (from the form, a drag or the outcome menu) to an existing job.
 * Follow-ups, the timeline and status history can't be overwritten from here.
 * Each kind of change adds one timeline event: a status move (with the
 * previous and new status), an outcome change and an interview date change.
 * A status move to Interview that also sets the date is one "Interview
 * scheduled" event. `note` is attached to the first event, or saved as a Note.
 */
export function updateJob(rawJob, changes, now = new Date(), { note = '' } = {}) {
  const job = Array.isArray(rawJob.timeline) ? rawJob : upgradeJobRecord(rawJob, now);
  const at = now.toISOString();
  const next = { ...job, ...changes, updatedAt: at };
  next.followUps = job.followUps || [];
  next.timeline = job.timeline || [];
  next.statusHistory = job.statusHistory || [];
  next.createdAt = job.createdAt;
  next.id = job.id;
  next.status = validStatus(next.status);
  next.outcome = validOutcome(next.outcome);
  for (const k of TEXT_FIELDS) next[k] = str(next[k]).trim();
  next.source = canonicalSource(next.source);
  next.appliedVia = canonicalSource(next.appliedVia);
  Object.assign(next, interviewFields(next.interviewDate, next.interviewTime));
  syncStatusAndOutcome(job, next);

  const statusChanged = next.status !== job.status;
  const outcomeChanged = next.outcome !== job.outcome;
  if (statusChanged) next.statusHistory = [...next.statusHistory, { status: next.status, at }];
  if (next.status === 'wishlist') next.appliedAt = '';
  else if (!isDateString(next.appliedAt)) next.appliedAt = toLocalDate(now);

  const events = [];
  if (statusChanged) {
    const e = statusEvent(job, next, at);
    if (outcomeChanged) Object.assign(e, { fromOutcome: job.outcome, toOutcome: next.outcome });
    events.push(e);
  } else if (outcomeChanged) {
    events.push(makeEvent(outcomeType(next.outcome), at, {
      fromOutcome: job.outcome,
      toOutcome: next.outcome,
      description: `Outcome changed from ${outcomeLabel(job.outcome)} to ${outcomeLabel(next.outcome)}`,
    }));
  }
  const iv = interviewEvent(job, next, at);
  if (iv) {
    const moveToInterview = events[0]?.toStatus === 'interview' && iv.type === 'interview_scheduled';
    if (moveToInterview) Object.assign(events[0], { type: 'interview_scheduled', description: `${iv.description} · ${events[0].description}` });
    else events.push(iv);
  }
  const noteText = str(note).trim();
  if (noteText) {
    if (events.length) events[0].notes = noteText;
    else events.push(makeEvent('note', at, { notes: noteText }));
  }
  next.timeline = appendEvents(next.timeline, events);
  return clampSavedAt(next);
}

/** Convenience wrapper for drag-and-drop. */
export const moveJob = (job, status, now = new Date()) => (job.status === status ? job : updateJob(job, { status }, now));

/** Change only the outcome (job panel). */
export const setOutcome = (job, outcome, now = new Date(), note = '') =>
  (job.outcome === outcome ? job : updateJob(job, { outcome }, now, { note }));

/**
 * Add a hand-written event: Recruiter contacted, Interview completed or Note.
 * `date` (optional, not in the future) records when it happened; today uses the current time.
 */
export function logEvent(job, { type, notes = '', date = '' }, now = new Date()) {
  if (!MANUAL_EVENT_TYPES.includes(type)) return job;
  const text = str(notes).trim();
  if (type === 'note' && !text) return job;
  const today = toLocalDate(now);
  let at = now.toISOString();
  if (isDateString(date) && date < today) {
    const [y, m, d] = date.split('-').map(Number);
    at = new Date(y, m - 1, d, 12).toISOString();
  }
  const description = type === 'recruiter_contacted' && job.contactName ? `Contacted ${job.contactName}` : TIMELINE_TYPES[type];
  const timeline = appendEvents(job.timeline, [makeEvent(type, at, { notes: text, description })]);
  if (timeline.length === (job.timeline || []).length) return job;
  return { ...job, timeline: timeline.sort((a, b) => a.at.localeCompare(b.at)), updatedAt: now.toISOString() };
}

// ---------- Follow-ups ----------
const findFollowUp = (job, id) => (job.followUps || []).find((f) => f.id === id);
function replaceFollowUp(job, id, fn) {
  return (job.followUps || []).map((f) => (f.id === id ? fn(f) : f));
}

/** Schedule a follow-up on a date. Returns the job unchanged for an invalid date. */
export function scheduleFollowUp(job, { dueDate, notes = '' }, now = new Date()) {
  if (!isDateString(dueDate)) return job;
  const at = now.toISOString();
  const followUp = { id: newId(), dueDate, notes: str(notes).trim(), status: 'scheduled', createdAt: at, doneAt: '', doneNotes: '', cancelledAt: '', reschedules: [] };
  return {
    ...job,
    followUps: [...(job.followUps || []), followUp],
    timeline: appendEvents(job.timeline, [makeEvent('followup_scheduled', at, { followUpId: followUp.id, notes: followUp.notes, description: `Follow-up scheduled for ${describeDay(dueDate)}` })]),
    updatedAt: at,
  };
}

/**
 * Mark a scheduled follow-up done, with optional notes on how it went, and
 * optionally schedule the next one. Completing one that is already done (a
 * double click, another tab) changes nothing.
 */
export function completeFollowUp(job, followUpId, { notes = '', nextDate = '', nextNotes = '' } = {}, now = new Date()) {
  const f = findFollowUp(job, followUpId);
  if (!f || f.status !== 'scheduled') return job;
  const at = now.toISOString();
  const doneNotes = str(notes).trim();
  let next = {
    ...job,
    followUps: replaceFollowUp(job, followUpId, (x) => ({ ...x, status: 'done', doneAt: at, doneNotes })),
    timeline: appendEvents(job.timeline, [makeEvent('followup_completed', at, { followUpId, notes: doneNotes, description: `Follow-up completed (due ${describeDay(f.dueDate)})` })]),
    updatedAt: at,
  };
  if (isDateString(nextDate)) next = scheduleFollowUp(next, { dueDate: nextDate, notes: nextNotes }, now);
  return next;
}

/** Move a scheduled follow-up to a new date. The old date is kept in `reschedules` and on the timeline. */
export function rescheduleFollowUp(job, followUpId, { dueDate, notes = '' }, now = new Date()) {
  const f = findFollowUp(job, followUpId);
  if (!f || f.status !== 'scheduled' || !isDateString(dueDate) || dueDate === f.dueDate) return job;
  const at = now.toISOString();
  const reason = str(notes).trim();
  return {
    ...job,
    followUps: replaceFollowUp(job, followUpId, (x) => ({ ...x, dueDate, reschedules: [...(x.reschedules || []), { from: x.dueDate, to: dueDate, at, notes: reason }] })),
    timeline: appendEvents(job.timeline, [makeEvent('followup_rescheduled', at, {
      followUpId, notes: reason, description: `Follow-up moved from ${describeDay(f.dueDate)} to ${describeDay(dueDate)}`,
    })]),
    updatedAt: at,
  };
}

/**
 * Change a scheduled follow-up's notes. The previous text is kept in the
 * timeline event, so nothing written earlier is lost.
 */
export function editFollowUpNotes(job, followUpId, notes, now = new Date()) {
  const f = findFollowUp(job, followUpId);
  const text = str(notes).trim();
  if (!f || f.status !== 'scheduled' || text === f.notes) return job;
  const at = now.toISOString();
  return {
    ...job,
    followUps: replaceFollowUp(job, followUpId, (x) => ({ ...x, notes: text })),
    timeline: appendEvents(job.timeline, [makeEvent('followup_edited', at, {
      followUpId,
      notes: text,
      description: `Notes changed for the follow-up due ${describeDay(f.dueDate)}${f.notes ? ` (was: “${f.notes}”)` : ''}`,
    })]),
    updatedAt: at,
  };
}

/** Cancel a scheduled follow-up. It stays in the list as cancelled. */
export function cancelFollowUp(job, followUpId, now = new Date()) {
  const f = findFollowUp(job, followUpId);
  if (!f || f.status !== 'scheduled') return job;
  const at = now.toISOString();
  return {
    ...job,
    followUps: replaceFollowUp(job, followUpId, (x) => ({ ...x, status: 'cancelled', cancelledAt: at })),
    timeline: appendEvents(job.timeline, [makeEvent('followup_cancelled', at, { followUpId, description: `Follow-up for ${describeDay(f.dueDate)} cancelled` })]),
    updatedAt: at,
  };
}

/** The earliest scheduled follow-up, or null. */
export function nextFollowUp(job) {
  let best = null;
  for (const f of job.followUps || []) if (f.status === 'scheduled' && (!best || f.dueDate < best.dueDate)) best = f;
  return best;
}

/**
 * Which list a follow-up belongs in: 'overdue' | 'today' | 'upcoming' for a
 * scheduled one on an open application, 'closed' for a scheduled one on a
 * closed application (Rejected, Withdrawn, an accepted or declined offer),
 * 'done' or 'cancelled' otherwise.
 */
export function followUpBucket(followUp, job, today = todayISO()) {
  if (followUp.status === 'done') return 'done';
  if (followUp.status === 'cancelled') return 'cancelled';
  if (!isOpenJob(job)) return 'closed';
  if (followUp.dueDate < today) return 'overdue';
  if (followUp.dueDate === today) return 'today';
  return 'upcoming';
}

/** Every follow-up across jobs, with its job and list. */
export function allFollowUps(jobs, today = todayISO()) {
  const out = [];
  for (const job of jobs) for (const f of job.followUps || []) out.push({ job, followUp: f, bucket: followUpBucket(f, job, today) });
  return out;
}

// ---------- Upgrade / import ----------
function cleanReschedules(list) {
  if (!Array.isArray(list)) return [];
  return list.filter((r) => r && isDateString(r.from) && isDateString(r.to) && isIsoTime(r.at)).map((r) => ({ from: r.from, to: r.to, at: r.at, notes: str(r.notes) }));
}

function cleanFollowUps(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const f of list) {
    if (!f || !isDateString(f.dueDate)) continue;
    const id = typeof f.id === 'string' && f.id && !seen.has(f.id) ? f.id : newId();
    seen.add(id);
    const status = ['scheduled', 'done', 'cancelled'].includes(f.status) ? f.status : 'scheduled';
    const doneAt = status === 'done' && isIsoTime(f.doneAt) ? f.doneAt : '';
    out.push({
      id,
      dueDate: f.dueDate,
      notes: str(f.notes),
      status: status === 'done' && !doneAt ? 'scheduled' : status,
      createdAt: isIsoTime(f.createdAt) ? f.createdAt : doneAt || new Date().toISOString(),
      doneAt,
      doneNotes: str(f.doneNotes),
      cancelledAt: status === 'cancelled' && isIsoTime(f.cancelledAt) ? f.cancelledAt : '',
      reschedules: cleanReschedules(f.reschedules),
      ...(f.migrated ? { migrated: true } : {}),
    });
  }
  return out;
}

function cleanTimeline(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  return list
    .filter((e) => e && TIMELINE_TYPES[e.type] && isIsoTime(e.at))
    .map((e) => {
      const id = typeof e.id === 'string' && e.id && !seen.has(e.id) ? e.id : newId();
      seen.add(id);
      return {
        ...makeEvent(e.type, e.at, {
          description: str(e.description) || TIMELINE_TYPES[e.type],
          notes: e.notes,
          fromStatus: STATUS_BY_ID[e.fromStatus] ? e.fromStatus : '',
          toStatus: STATUS_BY_ID[e.toStatus] ? e.toStatus : '',
          fromOutcome: OUTCOME_BY_ID[e.fromOutcome] ? e.fromOutcome : '',
          toOutcome: OUTCOME_BY_ID[e.toOutcome] ? e.toOutcome : '',
          followUpId: str(e.followUpId),
          migrated: e.migrated,
        }),
        id,
      };
    })
    .sort((a, b) => a.at.localeCompare(b.at));
}

/** v2/v3 follow-ups: the completed log plus the one pending date. */
function legacyFollowUps(raw, updatedAt) {
  const out = [];
  if (Array.isArray(raw.followUpLog)) {
    for (const e of raw.followUpLog) {
      if (!e || !isIsoTime(e.doneAt)) continue;
      out.push({ id: newId(), dueDate: dateOr(e.due) || toLocalDate(e.doneAt), notes: '', status: 'done', createdAt: e.doneAt, doneAt: e.doneAt, doneNotes: '', cancelledAt: '', reschedules: [], migrated: true });
    }
  }
  if (isDateString(raw.followUpDate)) {
    out.push({ id: newId(), dueDate: raw.followUpDate, notes: '', status: 'scheduled', createdAt: updatedAt, doneAt: '', doneNotes: '', cancelledAt: '', reschedules: [], migrated: true });
  }
  return out;
}

/**
 * A timeline for a record from before timelines existed. Status history with
 * real times becomes the same events a move makes today; completed follow-ups
 * keep the time they were done. Anything whose real time is unknown (v1
 * history, a pending follow-up, an interview date) is flagged `migrated`.
 */
function deriveTimeline(job, createdAt) {
  const events = [];
  let prev = null;
  const history = job.statusHistory;
  history.forEach((h, i) => {
    const migrated = Boolean(h.migrated);
    if (i === 0) {
      events.push(h.status === 'wishlist'
        // The creation time is real even when the history isn't, so "added to Wishlist" is not flagged.
        ? makeEvent('wishlist_added', migrated ? createdAt : h.at, { toStatus: h.status })
        : makeEvent('applied', migrated ? createdAt : h.at, { toStatus: h.status, migrated, description: h.status === 'applied' ? 'Application submitted' : `Application submitted · added as ${statusLabel(h.status)}` }));
    } else {
      const e = statusEvent({ status: prev.status, statusHistory: history.slice(0, i) }, { status: h.status }, h.at);
      if (migrated) e.migrated = true;
      events.push(e);
    }
    prev = h;
  });
  for (const f of job.followUps) {
    if (f.status === 'done') events.push(makeEvent('followup_completed', f.doneAt, { followUpId: f.id, description: `Follow-up completed (due ${describeDay(f.dueDate)})` }));
    else events.push(makeEvent('followup_scheduled', f.createdAt, { followUpId: f.id, migrated: true, description: `Follow-up scheduled for ${describeDay(f.dueDate)}` }));
  }
  if (job.interviewDate) events.push(makeEvent('interview_scheduled', job.updatedAt, { migrated: true, description: `Interview scheduled for ${interviewWhen(job.interviewDate, job.interviewTime)}` }));
  return events.sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * Convert any stored or imported record (v1–v4) to the v4 shape.
 * Used by the IndexedDB migrations and by JSON import, and safe to run on a
 * v4 record (it only cleans it). Nothing the user entered is dropped:
 * v1 `dateApplied` becomes `savedAt` (Wishlist) or `appliedAt`; v2/v3
 * `followUpDate` / `followUpLog` become entries in `followUps`.
 */
export function upgradeJobRecord(raw, now = new Date()) {
  const nowIso = now.toISOString();
  let status = validStatus(raw.status);
  const createdAt = isIsoTime(raw.createdAt) ? raw.createdAt : nowIso;
  const updatedAt = isIsoTime(raw.updatedAt) ? raw.updatedAt : createdAt;

  let outcome = OUTCOME_BY_ID[raw.outcome] ? raw.outcome : status === 'rejected' ? 'rejected' : 'in_progress';
  if (status === 'rejected') outcome = 'rejected';
  else if (outcome === 'rejected') status = 'rejected';

  let appliedAt = '';
  if (status !== 'wishlist') {
    appliedAt = isDateString(raw.appliedAt) ? raw.appliedAt : isDateString(raw.dateApplied) ? raw.dateApplied : '';
  }

  let savedAt;
  if (isDateString(raw.savedAt)) savedAt = raw.savedAt;
  else if (status === 'wishlist' && isDateString(raw.dateApplied)) savedAt = raw.dateApplied;
  else savedAt = toLocalDate(createdAt) || appliedAt || toLocalDate(now);

  const history = Array.isArray(raw.statusHistory)
    ? raw.statusHistory.filter((h) => h && STATUS_BY_ID[h.status] && isIsoTime(h.at))
    : [];

  const job = {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    company: str(raw.company).trim(),
    role: str(raw.role).trim(),
    linkedinUrl: str(raw.linkedinUrl).trim(),
    source: canonicalSource(raw.source),
    appliedVia: canonicalSource(raw.appliedVia),
    location: str(raw.location).trim(),
    resume: str(raw.resume).trim(),
    resumeId: str(raw.resumeId).trim(),
    salary: str(raw.salary).trim(),
    jobDescription: str(raw.jobDescription),
    notes: str(raw.notes),
    contactName: str(raw.contactName).trim(),
    contactEmail: str(raw.contactEmail).trim(),
    contactPhone: str(raw.contactPhone).trim(),
    ...interviewFields(raw.interviewDate, raw.interviewTime),
    status,
    outcome,
    savedAt,
    appliedAt,
    followUps: Array.isArray(raw.followUps) ? cleanFollowUps(raw.followUps) : legacyFollowUps(raw, updatedAt),
    timeline: [],
    // v1 kept no history: record the current status, flagged as migrated.
    statusHistory: history.length ? history : [{ status, at: updatedAt, migrated: true }],
    createdAt,
    updatedAt,
  };
  job.timeline = Array.isArray(raw.timeline) ? cleanTimeline(raw.timeline) : deriveTimeline(job, createdAt);
  return clampSavedAt(job);
}

/** Validate + upgrade an imported record; null if it lacks company or role. */
export function normalizeImportedJob(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const job = upgradeJobRecord(raw);
  return job.company && job.role ? job : null;
}
