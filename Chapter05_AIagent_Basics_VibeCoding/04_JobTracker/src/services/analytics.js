/**
 * Dashboard calculations. Pure functions over job records, no React or
 * IndexedDB, so every number on the Overview page can be unit-tested.
 *
 * Definitions (also shown on the dashboard):
 * - Saved: a job counts once, on its `savedAt` date. Every job has one.
 * - Applied: a job counts once, on its `appliedAt` date. Wishlist jobs have
 *   no applied date, and status changes never add a second application.
 * - Offer / Rejection: counted once, on the date the job first moved to that
 *   status. Jobs carried over from the original Job Tracker have no dated
 *   history: they count in "All time" but cannot be placed in a date range.
 * - Reached interview: the job was ever in Interview or Offer, or has an
 *   interview date (an offer implies the interviews happened).
 * - Interview attended: the interview date has arrived (and, when a time was
 *   given, that time has passed). Scheduled: still ahead.
 * - Follow-up completed: one per "Follow-up done", on the day it was done.
 * - Application → interview = applications in the period that reached
 *   interview ÷ applications in the period.
 * - Interview → offer = of those, the ones that reached Offer ÷ the ones that
 *   reached interview.
 * Weeks start on Monday. All days are the browser's local calendar days.
 */
import { ACTIVE_STATUSES, STATUSES, STATUS_BY_ID } from '../constants.js';
import { isDateString, toLocalDate } from './jobModel.js';

const pad = (n) => String(n).padStart(2, '0');

// ---------- Calendar helpers (YYYY-MM-DD strings, local time) ----------
export const parseDay = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d);
};
export const addDays = (iso, n) => {
  const d = parseDay(iso);
  d.setDate(d.getDate() + n);
  return toLocalDate(d);
};
export const addMonths = (iso, n) => {
  const d = parseDay(iso.slice(0, 8) + '01');
  d.setMonth(d.getMonth() + n);
  return toLocalDate(d);
};
/** Whole days from a to b (b - a). Rounding absorbs daylight-saving hours. */
export const daysBetween = (a, b) => Math.round((parseDay(b) - parseDay(a)) / 86400000);
export const startOfWeek = (iso) => addDays(iso, -((parseDay(iso).getDay() + 6) % 7)); // Monday
export const startOfMonth = (iso) => iso.slice(0, 8) + '01';

// ---------- Date ranges ----------
export const RANGE_PRESETS = [
  { id: 'today', label: 'Today' },
  { id: 'week', label: 'This week' },
  { id: 'month', label: 'This month' },
  { id: 'all', label: 'All time' },
  { id: 'custom', label: 'Custom' },
];

/**
 * { from, to } for a preset (inclusive, null = unbounded), or null when a
 * custom range is incomplete. A reversed custom range is swapped.
 */
export function resolveRange(preset, today, custom = {}) {
  switch (preset) {
    case 'today': return { from: today, to: today };
    case 'week': return { from: startOfWeek(today), to: today };
    case 'month': return { from: startOfMonth(today), to: today };
    case 'custom': {
      let { from, to } = custom;
      if (!isDateString(from) || !isDateString(to)) return null;
      if (from > to) [from, to] = [to, from];
      return { from, to };
    }
    default: return { from: null, to: null };
  }
}

export const isAllTime = (r) => !r.from && !r.to;
export const inRange = (date, r) => Boolean(date) && (!r.from || date >= r.from) && (!r.to || date <= r.to);

// ---------- Per-job facts (computed once per data change) ----------
const realHistory = (job) => (job.statusHistory || []).filter((h) => !h.migrated);
const everIn = (job, statuses) => statuses.includes(job.status) || (job.statusHistory || []).some((h) => statuses.includes(h.status));
/** Local date the job FIRST entered a status, from real (non-migrated) history; '' if unknown. */
const firstDate = (job, status) => {
  const entry = realHistory(job).find((h) => h.status === status);
  return entry ? toLocalDate(entry.at) : '';
};

/** 'attended' | 'upcoming' | null for a job's interview date (and optional time). */
export function interviewState(job, now = new Date()) {
  if (!isDateString(job.interviewDate)) return null;
  const today = toLocalDate(now);
  if (job.interviewDate < today) return 'attended';
  if (job.interviewDate > today) return 'upcoming';
  if (!job.interviewTime) return 'attended'; // the day has arrived
  return job.interviewTime <= `${pad(now.getHours())}:${pad(now.getMinutes())}` ? 'attended' : 'upcoming';
}

export function jobFacts(job, now = new Date()) {
  const wishlist = job.status === 'wishlist';
  return {
    job,
    savedAt: job.savedAt || '',
    appliedAt: wishlist ? '' : job.appliedAt || '',
    reachedInterview: everIn(job, ['interview', 'offer']) || (!wishlist && Boolean(job.interviewDate)),
    reachedOffer: everIn(job, ['offer']),
    reachedRejected: everIn(job, ['rejected']),
    offerDate: firstDate(job, 'offer'),
    rejectedDate: firstDate(job, 'rejected'),
    interview: wishlist ? null : interviewState(job, now),
    followUpDays: (job.followUpLog || []).map((e) => toLocalDate(e.doneAt)).filter(Boolean),
  };
}

export const buildFacts = (jobs, now = new Date()) => jobs.map((j) => jobFacts(j, now));

// ---------- KPI cards ----------
/**
 * Range-based: saved, applied, offers, rejections.
 * Current state ("now"): wishlist, pending follow-ups, interviews scheduled.
 */
export function computeKpis(facts, range, now = new Date()) {
  const today = toLocalDate(now);
  const all = isAllTime(range);
  const k = {
    saved: 0, applied: 0, wishlist: 0,
    pendingFollowUps: 0, overdueFollowUps: 0,
    interviewsScheduled: 0, interviewsWithoutDate: 0,
    offers: 0, offersUndated: 0, rejections: 0, rejectionsUndated: 0,
  };
  for (const f of facts) {
    const j = f.job;
    if (inRange(f.savedAt, range)) k.saved += 1;
    if (inRange(f.appliedAt, range)) k.applied += 1;
    if (j.status === 'wishlist') k.wishlist += 1;
    if (j.followUpDate && ACTIVE_STATUSES.has(j.status)) {
      k.pendingFollowUps += 1;
      if (j.followUpDate < today) k.overdueFollowUps += 1;
    }
    if (f.interview === 'upcoming' && j.status !== 'rejected') k.interviewsScheduled += 1;
    if (j.status === 'interview' && !j.interviewDate) k.interviewsWithoutDate += 1;
    if (f.reachedOffer) {
      if (all) k.offers += 1;
      else if (!f.offerDate) k.offersUndated += 1;
      else if (inRange(f.offerDate, range)) k.offers += 1;
    }
    if (f.reachedRejected) {
      if (all) k.rejections += 1;
      else if (!f.rejectedDate) k.rejectionsUndated += 1;
      else if (inRange(f.rejectedDate, range)) k.rejections += 1;
    }
  }
  return k;
}

// ---------- Daily tracker and goals ----------
export const TRACKER_VIEWS = [
  { id: 'day', label: 'Daily', period: 'Today' },
  { id: 'week', label: 'Weekly', period: 'This week' },
  { id: 'month', label: 'Monthly', period: 'This month' },
];

/** The current day / week / month up to today, and how many days of it have passed. */
export function trackerPeriod(view, today) {
  const from = view === 'week' ? startOfWeek(today) : view === 'month' ? startOfMonth(today) : today;
  return { from, to: today, days: daysBetween(from, today) + 1 };
}

/** Activity counts for a period: the four numbers the daily tracker shows. */
export function periodCounts(facts, range) {
  const c = { saved: 0, applied: 0, followUps: 0, interviews: 0 };
  for (const f of facts) {
    if (inRange(f.savedAt, range)) c.saved += 1;
    if (inRange(f.appliedAt, range)) c.applied += 1;
    for (const d of f.followUpDays) if (inRange(d, range)) c.followUps += 1;
    if (f.interview === 'attended' && inRange(f.job.interviewDate, range)) c.interviews += 1;
  }
  return c;
}

export const GOALS = [
  { id: 'saved', label: 'Save jobs', unit: 'jobs saved' },
  { id: 'applied', label: 'Apply to jobs', unit: 'applications' },
  { id: 'followUps', label: 'Complete follow-ups', unit: 'follow-ups' },
];
export const GOAL_MAX = 50;
export const EMPTY_GOALS = { saved: 0, applied: 0, followUps: 0 };

/** Whole numbers 0–50 per goal; 0 means no goal. Anything else becomes 0. */
export function normalizeGoals(raw) {
  const out = { ...EMPTY_GOALS };
  if (!raw || typeof raw !== 'object') return out;
  for (const g of GOALS) {
    const n = Number(raw[g.id]);
    out[g.id] = Number.isInteger(n) && n >= 0 && n <= GOAL_MAX ? n : 0;
  }
  return out;
}

/** Progress for one goal in a period: target = daily goal × days elapsed. */
export function goalProgress(done, perDay, days) {
  if (!perDay) return null;
  const target = perDay * days;
  return { done, target, ratio: Math.min(done / target, 1), met: done >= target, remaining: Math.max(target - done, 0) };
}

// ---------- Time series ----------
export const SERIES_VIEWS = {
  day: { buckets: 14, label: 'last 14 days' },
  week: { buckets: 12, label: 'last 12 weeks' },
  month: { buckets: 12, label: 'last 12 months' },
};

/**
 * Applications per day / week / month, ending with the current one.
 * Returns [{ key, from, to, value }] oldest first.
 */
export function applicationSeries(facts, view, today, dateOf = (f) => f.appliedAt) {
  const n = SERIES_VIEWS[view].buckets;
  const bucketOf = view === 'day' ? (d) => d : view === 'week' ? startOfWeek : startOfMonth;
  const buckets = [];
  for (let i = n - 1; i >= 0; i -= 1) {
    const from = view === 'day' ? addDays(today, -i) : view === 'week' ? addDays(startOfWeek(today), -7 * i) : addMonths(today, -i);
    const to = view === 'day' ? from : view === 'week' ? addDays(from, 6) : addDays(addMonths(from, 1), -1);
    buckets.push({ key: from, from, to, value: 0 });
  }
  const index = new Map(buckets.map((b, i) => [b.key, i]));
  for (const f of facts) {
    const d = dateOf(f);
    if (!d || d > today) continue;
    const i = index.get(bucketOf(d));
    if (i !== undefined) buckets[i].value += 1;
  }
  return buckets;
}

// ---------- Breakdowns (scoped to a date range) ----------
/** Current status of the jobs saved in the range, in pipeline order. */
export function statusBreakdown(facts, range) {
  const counts = Object.fromEntries(STATUSES.map((s) => [s.id, 0]));
  for (const f of facts) if (inRange(f.savedAt, range)) counts[f.job.status] += 1;
  return STATUSES.map((s) => ({ id: s.id, label: s.label, value: counts[s.id] }));
}

/**
 * Applications in the range grouped by a text field (source, resume).
 * Names are matched ignoring case and spacing; '' becomes `emptyLabel`.
 * Rows: { name, applications, interviews, offers, interviewRate }, most applications first.
 */
export function groupApplications(facts, range, field, emptyLabel) {
  const groups = new Map();
  for (const f of facts) {
    if (!inRange(f.appliedAt, range)) continue;
    const raw = String(f.job[field] ?? '').trim();
    const key = raw.toLowerCase().replace(/\s+/g, ' ');
    if (!groups.has(key)) groups.set(key, { name: raw || emptyLabel, empty: !raw, applications: 0, interviews: 0, offers: 0 });
    const g = groups.get(key);
    g.applications += 1;
    if (f.reachedInterview) g.interviews += 1;
    if (f.reachedOffer) g.offers += 1;
  }
  return [...groups.values()]
    .map((g) => ({ ...g, interviewRate: g.interviews / g.applications }))
    .sort((a, b) => (a.empty - b.empty) || b.applications - a.applications || a.name.localeCompare(b.name));
}

/** Conversion for applications made in the range (a cohort), with null rates when there is nothing to divide by. */
export function conversion(facts, range) {
  let applications = 0;
  let interviews = 0;
  let offers = 0;
  for (const f of facts) {
    if (!inRange(f.appliedAt, range)) continue;
    applications += 1;
    if (f.reachedInterview) interviews += 1;
    if (f.reachedOffer) offers += 1;
  }
  return {
    applications,
    interviews,
    offers,
    appToInterview: applications ? interviews / applications : null,
    interviewToOffer: interviews ? offers / interviews : null,
  };
}

// ---------- Recent activity ----------
const STATUS_EVENT = {
  applied: { type: 'applied', label: 'Application submitted' },
  followup: { type: 'status', label: 'Moved to Follow-up' },
  interview: { type: 'interview', label: 'Interview scheduled' },
  offer: { type: 'offer', label: 'Offer received' },
  rejected: { type: 'rejected', label: 'Marked as rejected' },
  wishlist: { type: 'status', label: 'Moved back to Wishlist' },
};

/**
 * Activity feed from real timestamps, newest first. Each status-history entry
 * is one event; the first entry is "Job added" (plus "Application submitted"
 * when the job was added straight into a later status). Only the first move
 * into Applied / Interview / Offer gets that milestone's name; a later return
 * to the same status reads "Moved back to …", so nothing looks counted twice.
 * Migrated history has no real time, so those jobs only contribute "Job added"
 * at their creation time.
 */
export function buildActivity(jobs) {
  const events = [];
  for (const job of jobs) {
    const ref = { id: job.id, company: job.company, role: job.role, interviewDate: job.interviewDate || '', interviewTime: job.interviewTime || '' };
    const history = job.statusHistory || [];
    const migrated = !history.length || history.some((h) => h.migrated);
    const push = (type, label, at, seq, extra = {}) => {
      if (typeof at !== 'string' || Number.isNaN(Date.parse(at))) return;
      events.push({ id: `${job.id}:${seq}`, type, label, at, date: toLocalDate(at), job: ref, ...extra });
    };
    if (migrated) {
      push('added', 'Job added', job.createdAt, 'added');
    } else {
      const seen = new Set();
      history.forEach((h, i) => {
        const repeat = seen.has(h.status);
        seen.add(h.status);
        if (i === 0) {
          push('added', h.status === 'wishlist' ? 'Saved to Wishlist' : `Job added to ${STATUS_BY_ID[h.status]?.label ?? h.status}`, h.at, 'h0');
          if (h.status !== 'wishlist' && STATUS_EVENT[h.status]) push(STATUS_EVENT[h.status].type, STATUS_EVENT[h.status].label, h.at, 'h0s', { order: 1 });
          return;
        }
        const e = STATUS_EVENT[h.status];
        if (!e) return;
        if (repeat && h.status !== 'wishlist') push('status', `Moved back to ${STATUS_BY_ID[h.status].label}`, h.at, `h${i}`, { order: 1 });
        else push(e.type, e.label, h.at, `h${i}`, { order: 1 });
      });
    }
    (job.followUpLog || []).forEach((f, i) => push('followup', 'Follow-up completed', f.doneAt, `f${i}`, { due: f.due || '' }));
  }
  // Newest first; at equal times the status event sits above "Job added".
  return events.sort((a, b) => b.at.localeCompare(a.at) || (b.order || 0) - (a.order || 0));
}
