/**
 * Interview rounds (Stage 5). Pure functions, no React or IndexedDB.
 *
 * Rounds live inside their job (`job.interviews`), like follow-ups, so every
 * round belongs to exactly one application and is saved, exported and
 * deleted with it.
 *
 * Round:
 * { id, type: ROUND_TYPES id, name,
 *   date: 'YYYY-MM-DD' | '', time: 'HH:MM' | '',
 *   mode: 'online' | 'phone' | 'in_person' | '', meetingUrl,
 *   interviewerName, interviewerContact,
 *   status: INTERVIEW_STATUSES id, notes,
 *   prep: { questions: [{ id, question, answer }], topics, feedback, personalNotes },
 *   reschedules: [{ fromDate, fromTime, toDate, toTime, at, reason }],
 *   history: [{ status, at, migrated? }],
 *   createdAt, updatedAt, migrated? }
 *
 * Nothing is lost on a change: a new date keeps the old one in `reschedules`,
 * every status change is added to `history`, and the job timeline gets one
 * event per change. The job's `interviewDate` / `interviewTime` are kept as a
 * summary of the rounds (the next scheduled one, else the latest one) so the
 * board cards and the dashboard keep working as before.
 */
import { describeDay, describeTime, isDateString, isIsoTime, isTimeString, newId, str, toLocalDate } from './core.js';
import { appendEvents, makeEvent } from './timeline.js';
import { isValidEmail, isValidPhone, isValidUrl } from './jobValidation.js';

export const ROUND_TYPES = [
  { id: 'hr', label: 'HR Round' },
  { id: 'technical', label: 'Technical Round' },
  { id: 'managerial', label: 'Managerial Round' },
  { id: 'client', label: 'Client Round' },
  { id: 'custom', label: 'Custom Round' },
];
export const ROUND_TYPE_BY_ID = Object.fromEntries(ROUND_TYPES.map((t) => [t.id, t]));

export const INTERVIEW_MODES = [
  { id: 'online', label: 'Online' },
  { id: 'phone', label: 'Phone' },
  { id: 'in_person', label: 'In Person' },
];
export const MODE_BY_ID = Object.fromEntries(INTERVIEW_MODES.map((m) => [m.id, m]));

export const INTERVIEW_STATUSES = [
  { id: 'not_scheduled', label: 'Not Scheduled', tone: 'neutral' },
  { id: 'scheduled', label: 'Scheduled', tone: 'accent' },
  { id: 'rescheduled', label: 'Rescheduled', tone: 'warning' },
  { id: 'completed', label: 'Completed', tone: 'neutral' },
  { id: 'passed', label: 'Passed', tone: 'success' },
  { id: 'failed', label: 'Failed', tone: 'danger' },
];
export const INTERVIEW_STATUS_BY_ID = Object.fromEntries(INTERVIEW_STATUSES.map((s) => [s.id, s]));

/** Rounds still to happen. */
export const OPEN_STATUSES = new Set(['scheduled', 'rescheduled']);
/** Rounds that have happened. */
export const DONE_STATUSES = new Set(['completed', 'passed', 'failed']);

export const NAME_MAX = 100;
export const TEXT_MAX = 2000;
export const PREP_MAX = 5000;

const pad = (n) => String(n).padStart(2, '0');
const nowHHMM = (now) => `${pad(now.getHours())}:${pad(now.getMinutes())}`;
const statusLabel = (s) => INTERVIEW_STATUS_BY_ID[s]?.label ?? s;

/** "Technical screening", or the type's label when no name was given. */
export const roundTitle = (r) => (str(r.name).trim() || ROUND_TYPE_BY_ID[r.type]?.label || 'Interview');

/** "10 Dec 2026 at 2:30 PM", "10 Dec 2026", or "no date". */
export const roundWhen = (date, time) => (date ? `${describeDay(date)}${time ? ` at ${describeTime(time)}` : ''}` : 'no date');

/** True when the round's date (and time, if set) is after `now`. */
export function isInFuture(date, time, now = new Date()) {
  const today = toLocalDate(now);
  if (date > today) return true;
  if (date < today) return false;
  return Boolean(time) && time > nowHHMM(now);
}

// ---------- Validation ----------
/** Email or phone number. */
export function isValidContact(value) {
  const v = str(value).trim();
  return v.includes('@') ? isValidEmail(v) : isValidPhone(v);
}

/**
 * Errors for the round form: { field: message }. `job` gives the date
 * applied (a round can't be before it); `now` decides what is in the future.
 */
export function validateRound(f, { job = null, now = new Date() } = {}) {
  const errors = {};
  const text = (k) => str(f[k]).trim();
  if (!ROUND_TYPE_BY_ID[f.type]) errors.type = 'Choose the kind of round.';
  if (f.type === 'custom' && !text('name')) errors.name = 'Name this round, e.g. Automation coding.';
  else if (text('name').length > NAME_MAX) errors.name = `Keep the name under ${NAME_MAX} characters.`;
  if (!INTERVIEW_STATUS_BY_ID[f.status]) errors.status = 'Choose a status.';

  if (f.status === 'not_scheduled') {
    if (f.date) errors.date = 'Clear the date, or set the status to Scheduled.';
  } else if (!f.date) {
    errors.date = 'Choose the interview date, or set the status to Not Scheduled.';
  } else if (!isDateString(f.date)) {
    errors.date = 'Enter a valid date.';
  } else if (job && job.status !== 'wishlist' && isDateString(job.appliedAt) && f.date < job.appliedAt) {
    errors.date = `The interview can’t be before the date you applied (${describeDay(job.appliedAt)}).`;
  } else if (DONE_STATUSES.has(f.status) && isInFuture(f.date, isTimeString(f.time) ? f.time : '', now)) {
    errors.status = `A round can’t be ${statusLabel(f.status)} before it happens. Change the date, or keep it Scheduled.`;
  }
  if (f.time && !isTimeString(f.time)) errors.time = 'Enter a valid time.';
  else if (f.time && !f.date && !errors.date) errors.time = 'Add the date too, or clear the time.';

  if (f.mode && !MODE_BY_ID[f.mode]) errors.mode = 'Choose Online, Phone or In Person.';
  if (text('meetingUrl') && !isValidUrl(text('meetingUrl'))) errors.meetingUrl = 'Enter the full meeting link, e.g. https://meet.google.com/abc-defg-hij';
  if (text('interviewerContact') && !isValidContact(text('interviewerContact'))) {
    errors.interviewerContact = 'Enter an email address or a phone number (7–15 digits).';
  }
  if (text('interviewerName').length > NAME_MAX) errors.interviewerName = `Keep the name under ${NAME_MAX} characters.`;
  if (str(f.notes).length > TEXT_MAX) errors.notes = `Keep notes under ${TEXT_MAX} characters.`;
  if (str(f.reason).length > 500) errors.reason = 'Keep the reason under 500 characters.';
  return errors;
}

// ---------- Record helpers ----------
const EMPTY_PREP = Object.freeze({ questions: [], topics: '', feedback: '', personalNotes: '' });

function cleanPrep(p) {
  const prep = p && typeof p === 'object' ? p : {};
  const seen = new Set();
  const questions = (Array.isArray(prep.questions) ? prep.questions : [])
    .filter((q) => q && (str(q.question).trim() || str(q.answer).trim()))
    .map((q) => {
      const id = typeof q.id === 'string' && q.id && !seen.has(q.id) ? q.id : newId();
      seen.add(id);
      return { id, question: str(q.question).trim().slice(0, 1000), answer: str(q.answer).trim().slice(0, PREP_MAX) };
    });
  return {
    questions,
    topics: str(prep.topics).trim().slice(0, PREP_MAX),
    feedback: str(prep.feedback).trim().slice(0, PREP_MAX),
    personalNotes: str(prep.personalNotes).trim().slice(0, PREP_MAX),
  };
}

/** The editable fields of a round, cleaned. */
function details(data) {
  const date = isDateString(data.date) ? data.date : '';
  return {
    type: ROUND_TYPE_BY_ID[data.type] ? data.type : 'custom',
    name: str(data.name).trim().slice(0, NAME_MAX),
    date,
    time: date && isTimeString(data.time) ? data.time : '',
    mode: MODE_BY_ID[data.mode] ? data.mode : '',
    meetingUrl: str(data.meetingUrl).trim(),
    interviewerName: str(data.interviewerName).trim(),
    interviewerContact: str(data.interviewerContact).trim(),
    notes: str(data.notes).trim(),
  };
}

/** A round without a date is Not Scheduled; one with a date can't be Not Scheduled. */
function fitStatus(status, date) {
  const s = INTERVIEW_STATUS_BY_ID[status] ? status : 'scheduled';
  if (!date) return 'not_scheduled';
  return s === 'not_scheduled' ? 'scheduled' : s;
}

const sortKey = (r) => `${r.date}|${r.time || '99:99'}`;

/**
 * Keep the job's legacy `interviewDate` / `interviewTime` in step with the
 * rounds: the earliest Scheduled / Rescheduled round, else the latest dated
 * round, else empty.
 */
export function syncInterviewFields(job) {
  const dated = (job.interviews || []).filter((r) => r.date);
  const open = dated.filter((r) => OPEN_STATUSES.has(r.status)).sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  const pick = open[0] || dated.sort((a, b) => sortKey(b).localeCompare(sortKey(a)))[0];
  return { ...job, interviewDate: pick?.date || '', interviewTime: pick?.time || '' };
}

const statusEventType = (s) => ({ completed: 'interview_completed', passed: 'interview_passed', failed: 'interview_failed' }[s] || 'interview_status_changed');

function withRounds(job, interviews, events, at) {
  return syncInterviewFields({ ...job, interviews, timeline: appendEvents(job.timeline, events), updatedAt: at });
}

// ---------- Changes ----------
/** Add a round. A round with a date is Scheduled (or the status given); without one it is Not Scheduled. */
export function addRound(job, data, now = new Date()) {
  const at = now.toISOString();
  const d = details(data);
  const round = {
    id: newId(),
    ...d,
    status: fitStatus(data.status, d.date),
    prep: cleanPrep(data.prep),
    reschedules: [],
    history: [],
    createdAt: at,
    updatedAt: at,
  };
  round.history = [{ status: round.status, at }];
  const title = roundTitle(round);
  let event;
  if (!round.date) event = makeEvent('interview_round_added', at, { interviewId: round.id, description: `${title} added (date not set yet)`, notes: round.notes });
  else if (DONE_STATUSES.has(round.status)) {
    event = makeEvent(statusEventType(round.status), at, { interviewId: round.id, description: `${title} on ${roundWhen(round.date, round.time)}: ${statusLabel(round.status)}`, notes: round.notes });
  } else event = makeEvent('interview_scheduled', at, { interviewId: round.id, description: `${title} scheduled for ${roundWhen(round.date, round.time)}`, notes: round.notes });
  return withRounds(job, [...(job.interviews || []), round], [event], at);
}

/**
 * Change a round's details, date or status.
 * - A new date on a dated round is a reschedule: the old date and time are
 *   kept in `reschedules` (with the reason) and the status becomes
 *   Rescheduled unless another status was chosen.
 * - Setting the first date schedules it; clearing the date keeps the old one
 *   in `reschedules` and makes it Not Scheduled.
 * - Every status change is added to `history` and the timeline.
 * Returns the job unchanged if the round is gone or nothing changed.
 */
export function updateRound(job, roundId, data, now = new Date(), { reason = '' } = {}) {
  const old = (job.interviews || []).find((r) => r.id === roundId);
  if (!old) return job;
  const at = now.toISOString();
  const d = details({ ...old, ...data });
  const next = { ...old, ...d };
  const why = str(reason).trim();
  const title = roundTitle(next);
  const events = [];
  const requested = INTERVIEW_STATUS_BY_ID[data.status] ? data.status : old.status;
  let status = fitStatus(requested, next.date);
  let statusEventDone = false;

  const dateChanged = old.date !== next.date || old.time !== next.time;
  if (dateChanged) {
    const from = roundWhen(old.date, old.time);
    if (old.date) {
      next.reschedules = [...(old.reschedules || []), { fromDate: old.date, fromTime: old.time, toDate: next.date, toTime: next.time, at, reason: why }];
    }
    if (old.date && next.date) {
      if (status === old.status && OPEN_STATUSES.has(old.status)) status = 'rescheduled';
      events.push(makeEvent('interview_rescheduled', at, { interviewId: old.id, notes: why, description: `${title} moved from ${from} to ${roundWhen(next.date, next.time)}` }));
      statusEventDone = status === 'rescheduled' || status === old.status;
    } else if (next.date) {
      events.push(makeEvent('interview_scheduled', at, { interviewId: old.id, notes: why, description: `${title} scheduled for ${roundWhen(next.date, next.time)}` }));
      statusEventDone = OPEN_STATUSES.has(status);
    } else {
      events.push(makeEvent('interview_cancelled', at, { interviewId: old.id, notes: why, description: `${title}: date removed (was ${from})` }));
      statusEventDone = true;
    }
  }
  next.status = status;
  if (status !== old.status) {
    next.history = [...(old.history || []), { status, at }];
    if (!statusEventDone) {
      events.push(makeEvent(statusEventType(status), at, {
        interviewId: old.id,
        notes: dateChanged ? '' : why,
        description: `${title}: ${statusLabel(old.status)} → ${statusLabel(status)}`,
      }));
    }
  }
  const changed = dateChanged || status !== old.status || Object.keys(d).some((k) => d[k] !== old[k]);
  if (!changed) return job;
  next.updatedAt = at;
  return withRounds(job, job.interviews.map((r) => (r.id === roundId ? next : r)), events, at);
}

/** Save the preparation and feedback notes of a round. No timeline event: these are notes, not events. */
export function saveRoundPrep(job, roundId, prep, now = new Date()) {
  const old = (job.interviews || []).find((r) => r.id === roundId);
  if (!old) return job;
  const at = now.toISOString();
  const next = { ...old, prep: cleanPrep(prep), updatedAt: at };
  return { ...job, interviews: job.interviews.map((r) => (r.id === roundId ? next : r)), updatedAt: at };
}

/** Remove a round added by mistake. The timeline keeps a record of what it was. */
export function removeRound(job, roundId, now = new Date()) {
  const old = (job.interviews || []).find((r) => r.id === roundId);
  if (!old) return job;
  const at = now.toISOString();
  const event = makeEvent('interview_round_removed', at, {
    interviewId: old.id,
    description: `${roundTitle(old)} removed (${roundWhen(old.date, old.time)}, ${statusLabel(old.status)})`,
    notes: old.prep?.feedback ? `Feedback was: ${old.prep.feedback}` : '',
  });
  return withRounds(job, job.interviews.filter((r) => r.id !== roundId), [event], at);
}

// ---------- Upgrade / import ----------
/** Clean stored or imported rounds; ids are kept unique. */
export function cleanRounds(list, now = new Date()) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const nowIso = now.toISOString();
  const out = [];
  for (const r of list) {
    if (!r || typeof r !== 'object') continue;
    const id = typeof r.id === 'string' && r.id && !seen.has(r.id) ? r.id : newId();
    seen.add(id);
    const d = details(r);
    const createdAt = isIsoTime(r.createdAt) ? r.createdAt : nowIso;
    const status = fitStatus(r.status, d.date);
    out.push({
      id,
      ...d,
      status,
      prep: cleanPrep(r.prep),
      reschedules: (Array.isArray(r.reschedules) ? r.reschedules : [])
        .filter((x) => x && isIsoTime(x.at) && (isDateString(x.fromDate) || isDateString(x.toDate)))
        .map((x) => ({ fromDate: isDateString(x.fromDate) ? x.fromDate : '', fromTime: isTimeString(x.fromTime) ? x.fromTime : '', toDate: isDateString(x.toDate) ? x.toDate : '', toTime: isTimeString(x.toTime) ? x.toTime : '', at: x.at, reason: str(x.reason) })),
      history: (Array.isArray(r.history) ? r.history : []).filter((h) => h && INTERVIEW_STATUS_BY_ID[h.status] && isIsoTime(h.at)).map((h) => ({ status: h.status, at: h.at, ...(h.migrated ? { migrated: true } : {}) })),
      createdAt,
      updatedAt: isIsoTime(r.updatedAt) ? r.updatedAt : createdAt,
      ...(r.migrated ? { migrated: true } : {}),
    });
    const last = out[out.length - 1];
    if (!last.history.length) last.history = [{ status, at: createdAt }];
  }
  return out;
}

/**
 * Rounds for a record saved before Stage 5: its single interview date (if
 * any) becomes one round, Completed if the date has passed, else Scheduled.
 * Flagged `migrated` because its real creation time is unknown.
 */
export function legacyRounds(raw, updatedAt, now = new Date()) {
  if (!isDateString(raw.interviewDate)) return [];
  const time = isTimeString(raw.interviewTime) ? raw.interviewTime : '';
  const status = isInFuture(raw.interviewDate, time, now) ? 'scheduled' : 'completed';
  return [{
    id: newId(),
    type: 'custom',
    name: 'Interview',
    date: raw.interviewDate,
    time,
    mode: '',
    meetingUrl: '',
    interviewerName: '',
    interviewerContact: '',
    status,
    notes: '',
    prep: { ...EMPTY_PREP, questions: [] },
    reschedules: [],
    history: [{ status, at: updatedAt, migrated: true }],
    createdAt: updatedAt,
    updatedAt,
    migrated: true,
  }];
}

// ---------- Views ----------
/**
 * Every round across jobs with its list:
 * 'needs_update' (date passed, still Scheduled / Rescheduled), 'today',
 * 'upcoming', 'not_scheduled', 'done' (Completed / Passed / Failed), or
 * 'closed' (still open on an application that is closed).
 */
export function allRounds(jobs, now = new Date(), isOpenJob = () => true) {
  const today = toLocalDate(now);
  const out = [];
  for (const job of jobs) {
    for (const round of job.interviews || []) {
      let bucket;
      if (DONE_STATUSES.has(round.status)) bucket = 'done';
      else if (!round.date) bucket = isOpenJob(job) ? 'not_scheduled' : 'closed';
      else if (!isOpenJob(job)) bucket = 'closed';
      else if (round.date < today) bucket = 'needs_update';
      else if (round.date === today) bucket = 'today';
      else bucket = 'upcoming';
      out.push({ job, round, bucket });
    }
  }
  return out;
}

/** "Round 2 of 3" position of a round within its job, by date (undated last). */
export function roundPosition(job, roundId) {
  const list = [...(job.interviews || [])].sort((a, b) => (a.date ? sortKey(a) : '~').localeCompare(b.date ? sortKey(b) : '~') || a.createdAt.localeCompare(b.createdAt));
  return { index: list.findIndex((r) => r.id === roundId) + 1, total: list.length };
}

/** The next Scheduled / Rescheduled round of a job, or null. */
export function nextRound(job) {
  return (job.interviews || []).filter((r) => r.date && OPEN_STATUSES.has(r.status)).sort((a, b) => sortKey(a).localeCompare(sortKey(b)))[0] ?? null;
}

/**
 * The weeks of a month for a calendar grid, Monday first:
 * [[{ date: 'YYYY-MM-DD', inMonth: boolean }, …7], …].
 */
export function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - ((first.getDay() + 6) % 7));
  const weeks = [];
  const d = new Date(start);
  do {
    const week = [];
    for (let i = 0; i < 7; i += 1) {
      week.push({ date: toLocalDate(d), inMonth: d.getMonth() === month });
      d.setDate(d.getDate() + 1);
    }
    weeks.push(week);
  } while (d.getMonth() === month);
  return weeks;
}
