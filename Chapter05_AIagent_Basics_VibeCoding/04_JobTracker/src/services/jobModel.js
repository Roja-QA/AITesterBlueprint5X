/**
 * Job record shape (schema v2) and the pure functions that create, change
 * and upgrade it. No IndexedDB or React here, so the rules are easy to test.
 *
 * v2 job:
 * { id, company, role, linkedinUrl, source, location, resume, salary,
 *   jobDescription, notes, status, contactName, contactEmail,
 *   savedAt: 'YYYY-MM-DD', appliedAt: 'YYYY-MM-DD' | '',
 *   followUpDate: 'YYYY-MM-DD' | '',
 *   followUpLog: [{ due: 'YYYY-MM-DD' | '', doneAt: ISO }],
 *   interviewDate: 'YYYY-MM-DD' | '', interviewTime: 'HH:MM' | '',
 *   statusHistory: [{ status, at: ISO, migrated?: true }],
 *   createdAt: ISO, updatedAt: ISO }
 *
 * v1 differences: no source/location/jobDescription/savedAt/statusHistory,
 * and a single `dateApplied` that was also set on Wishlist jobs.
 * contactName, contactEmail and followUpDate were added later without a
 * database version change: records saved before then simply lack them and
 * are read as empty strings. The same holds for followUpLog (read as []),
 * interviewDate and interviewTime, added with the dashboard stage.
 */
import { STATUS_BY_ID } from '../constants.js';

export const JOB_SOURCES = ['LinkedIn', 'Naukri', 'Indeed', 'Company website', 'Referral', 'Recruiter', 'Other'];

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n) => String(n).padStart(2, '0');

export const isDateString = (v) => typeof v === 'string' && DATE_RE.test(v);
export const isTimeString = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);

/** Local calendar date (YYYY-MM-DD) for a Date, ISO string or timestamp. */
export function toLocalDate(value = new Date()) {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export const todayISO = () => toLocalDate(new Date());

export function newId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

// Only text and numbers count as values: an object or array from a bad import becomes ''.
const str = (v) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
const validStatus = (s) => (STATUS_BY_ID[s] ? s : 'wishlist');

const dateOr = (v) => (isDateString(v) ? v : '');
/** Interview time only makes sense with a date. */
function interviewFields(dateValue, timeValue) {
  const interviewDate = dateOr(dateValue);
  return { interviewDate, interviewTime: interviewDate && isTimeString(timeValue) ? timeValue : '' };
}
/** Completed follow-ups: keep only entries with a real timestamp. */
function cleanFollowUpLog(log) {
  if (!Array.isArray(log)) return [];
  return log
    .filter((e) => e && typeof e.doneAt === 'string' && !Number.isNaN(Date.parse(e.doneAt)))
    .map((e) => ({ due: dateOr(e.due), doneAt: e.doneAt }));
}

/** A job cannot be applied to before it was saved. */
function clampSavedAt(job) {
  if (job.appliedAt && job.savedAt && job.savedAt > job.appliedAt) return { ...job, savedAt: job.appliedAt };
  return job;
}

/** The date a card shows and sorts by: saved date in Wishlist, applied date elsewhere. */
export function primaryDate(job) {
  return job.status === 'wishlist' ? job.savedAt : job.appliedAt || job.savedAt;
}

/** Build a new v2 job from form data. */
export function createJob(data, now = new Date()) {
  const at = now.toISOString();
  const status = validStatus(data.status);
  const job = {
    id: newId(),
    company: str(data.company).trim(),
    role: str(data.role).trim(),
    linkedinUrl: str(data.linkedinUrl).trim(),
    source: str(data.source).trim(),
    location: str(data.location).trim(),
    resume: str(data.resume).trim(),
    salary: str(data.salary).trim(),
    jobDescription: str(data.jobDescription),
    notes: str(data.notes),
    contactName: str(data.contactName).trim(),
    contactEmail: str(data.contactEmail).trim(),
    followUpDate: isDateString(data.followUpDate) ? data.followUpDate : '',
    followUpLog: [],
    ...interviewFields(data.interviewDate, data.interviewTime),
    status,
    savedAt: isDateString(data.savedAt) ? data.savedAt : toLocalDate(now),
    appliedAt: status === 'wishlist' ? '' : isDateString(data.appliedAt) ? data.appliedAt : toLocalDate(now),
    statusHistory: [{ status, at }],
    createdAt: at,
    updatedAt: at,
  };
  return clampSavedAt(job);
}

/**
 * Apply edits (from the form or a drag) to an existing job.
 * A status change is appended to statusHistory; moving out of Wishlist sets
 * appliedAt to today if empty, moving back to Wishlist clears it.
 */
export function updateJob(job, changes, now = new Date()) {
  const next = { ...job, ...changes, updatedAt: now.toISOString() };
  next.status = validStatus(next.status);
  for (const k of ['company', 'role', 'linkedinUrl', 'source', 'location', 'resume', 'salary', 'contactName', 'contactEmail']) next[k] = str(next[k]).trim();
  next.followUpDate = isDateString(next.followUpDate) ? next.followUpDate : '';
  Object.assign(next, interviewFields(next.interviewDate, next.interviewTime));
  next.followUpLog = cleanFollowUpLog(next.followUpLog);

  if (next.status !== job.status) {
    next.statusHistory = [...(job.statusHistory || []), { status: next.status, at: next.updatedAt }];
  }
  if (next.status === 'wishlist') next.appliedAt = '';
  else if (!isDateString(next.appliedAt)) next.appliedAt = toLocalDate(now);

  return clampSavedAt(next);
}

/** Convenience wrapper for drag-and-drop. */
export const moveJob = (job, status, now = new Date()) => (job.status === status ? job : updateJob(job, { status }, now));

/**
 * Record a completed follow-up: logs it with the time it was done and the
 * date it was due, then sets the next follow-up date ('' for none).
 * Each call is one follow-up, so repeat follow-ups on a job each count.
 */
export function completeFollowUp(job, nextDate = '', now = new Date()) {
  const doneAt = now.toISOString();
  return {
    ...job,
    followUpLog: [...cleanFollowUpLog(job.followUpLog), { due: dateOr(job.followUpDate), doneAt }],
    followUpDate: dateOr(nextDate),
    updatedAt: doneAt,
  };
}

/**
 * Convert any stored or imported record (v1 or v2) to the v2 shape.
 * Used by the IndexedDB v1→v2 migration and by JSON import.
 * Nothing the user entered is dropped: v1 `dateApplied` becomes `savedAt`
 * for Wishlist jobs and `appliedAt` for everything else.
 */
export function upgradeJobRecord(raw, now = new Date()) {
  const nowIso = now.toISOString();
  const status = validStatus(raw.status);
  const createdAt = str(raw.createdAt) || nowIso;
  const updatedAt = str(raw.updatedAt) || createdAt;

  let appliedAt = '';
  if (status !== 'wishlist') {
    appliedAt = isDateString(raw.appliedAt) ? raw.appliedAt : isDateString(raw.dateApplied) ? raw.dateApplied : '';
  }

  let savedAt;
  if (isDateString(raw.savedAt)) savedAt = raw.savedAt;
  else if (status === 'wishlist' && isDateString(raw.dateApplied)) savedAt = raw.dateApplied;
  else savedAt = toLocalDate(createdAt) || appliedAt || toLocalDate(now);

  const history = Array.isArray(raw.statusHistory)
    ? raw.statusHistory.filter((h) => h && STATUS_BY_ID[h.status] && typeof h.at === 'string')
    : [];

  const job = {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    company: str(raw.company).trim(),
    role: str(raw.role).trim(),
    linkedinUrl: str(raw.linkedinUrl).trim(),
    source: str(raw.source).trim(),
    location: str(raw.location).trim(),
    resume: str(raw.resume).trim(),
    salary: str(raw.salary).trim(),
    jobDescription: str(raw.jobDescription),
    notes: str(raw.notes),
    contactName: str(raw.contactName).trim(),
    contactEmail: str(raw.contactEmail).trim(),
    followUpDate: isDateString(raw.followUpDate) ? raw.followUpDate : '',
    followUpLog: cleanFollowUpLog(raw.followUpLog),
    ...interviewFields(raw.interviewDate, raw.interviewTime),
    status,
    savedAt,
    appliedAt,
    // v1 kept no history: record the current status, flagged as migrated.
    statusHistory: history.length ? history : [{ status, at: updatedAt, migrated: true }],
    createdAt,
    updatedAt,
  };
  return clampSavedAt(job);
}

/** Validate + upgrade an imported record; null if it lacks company or role. */
export function normalizeImportedJob(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const job = upgradeJobRecord(raw);
  return job.company && job.role ? job : null;
}
