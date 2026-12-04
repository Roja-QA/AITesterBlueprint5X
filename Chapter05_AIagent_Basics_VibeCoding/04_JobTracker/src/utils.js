import { isOpenJob, nextFollowUp, primaryDate, todayISO } from './services/jobModel.js';
import { nextRound, roundTitle } from './services/interviewModel.js';

export function daysSince(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  const then = new Date(y, m - 1, d);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((now - then) / 86400000);
}

/** "3 Dec" (adds the year when it isn't the current year). */
export function formatDay(dateStr) {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const sameYear = y === new Date().getFullYear();
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', ...(sameYear ? {} : { year: 'numeric' }) });
}

/** Card date line: "Saved 3 Dec" for Wishlist, "Applied 3 Dec · 5d ago" for submitted jobs. */
export function dateLine(job) {
  if (job.status === 'wishlist') return `Saved ${formatDay(job.savedAt)}`;
  const day = job.appliedAt || job.savedAt;
  const n = daysSince(day);
  const ago = n === null ? '' : n <= 0 ? 'today' : `${n}d ago`;
  return `Applied ${formatDay(day)}${ago ? ` · ${ago}` : ''}`;
}

/**
 * Label and tone for a job's next scheduled follow-up. Overdue / today only
 * matter while the application is open; on a closed one (Rejected,
 * Withdrawn, an accepted or declined offer) the date is shown neutrally.
 */
export function followUpInfo(job, today = todayISO()) {
  const next = nextFollowUp(job);
  if (!next) return null;
  const open = isOpenJob(job);
  const more = (job.followUps || []).filter((f) => f.status === 'scheduled').length - 1;
  const extra = more > 0 ? ` (+${more})` : '';
  if (open && next.dueDate < today) return { label: `Follow-up overdue · ${formatDay(next.dueDate)}${extra}`, tone: 'danger', followUp: next };
  if (open && next.dueDate === today) return { label: `Follow up today${extra}`, tone: 'warning', followUp: next };
  return { label: `Follow up ${formatDay(next.dueDate)}${extra}`, tone: 'neutral', followUp: next };
}

/** Sort comparator by the card's date, falling back to createdAt. */
export function compareByDate(order) {
  return (a, b) => {
    const ka = `${primaryDate(a) || ''}|${a.createdAt || ''}`;
    const kb = `${primaryDate(b) || ''}|${b.createdAt || ''}`;
    return order === 'oldest' ? ka.localeCompare(kb) : kb.localeCompare(ka);
  };
}

/** Case-insensitive match on company or job title. */
export function matchesQuery(job, q) {
  if (!q) return true;
  return job.company.toLowerCase().includes(q) || job.role.toLowerCase().includes(q);
}

/** "2:30 PM" (locale style) for a Date or an "HH:MM" string. */
export function formatTime(value) {
  let d = value;
  if (typeof value === 'string') {
    const [h, m] = value.split(':').map(Number);
    d = new Date(2000, 0, 1, h, m);
  }
  return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}

/**
 * Interview label for cards in the Interview column: upcoming, today, or past.
 * Uses the same "has it happened" rule as the dashboard.
 */
export function interviewInfo(job, now = new Date()) {
  if (job.status !== 'interview' || !job.interviewDate) return null;
  const today = todayISO();
  const time = job.interviewTime ? ` · ${formatTime(job.interviewTime)}` : '';
  // Name the round when the date belongs to a scheduled round ("HR Round 10 Dec").
  const round = nextRound(job);
  const name = round && round.date === job.interviewDate ? roundTitle(round) : 'Interview';
  if (job.interviewDate > today) return { label: `${name} ${formatDay(job.interviewDate)}${time}`, tone: 'accent' };
  if (job.interviewDate === today) {
    const hhmm = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const over = !job.interviewTime || job.interviewTime <= hhmm;
    return { label: `${name} today${time}`, tone: over ? 'neutral' : 'warning' };
  }
  return { label: `Interviewed ${formatDay(job.interviewDate)}`, tone: 'neutral' };
}
