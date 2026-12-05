/**
 * Filters for My Applications. Pure functions so they can be unit-tested.
 * Every filter is optional; a job must match all the filters that are set.
 */
import { JOB_SOURCES } from '../constants.js';
import { isDateString } from './core.js';

export const EMPTY_FILTERS = {
  company: '', role: '', status: '', source: '', outcome: '',
  appliedFrom: '', appliedTo: '', followUpFrom: '', followUpTo: '',
};

const norm = (v) => String(v ?? '').trim().toLowerCase();
/** The list option a stored source falls under ('Other' for custom text). */
const optionOf = (v) => (!v ? '' : JOB_SOURCES.includes(v) ? v : 'Other');

/** A from/to pair as an inclusive range; a reversed pair is swapped. */
function range(from, to) {
  let a = isDateString(from) ? from : '';
  let b = isDateString(to) ? to : '';
  if (a && b && a > b) [a, b] = [b, a];
  return { from: a, to: b, set: Boolean(a || b) };
}
const within = (d, r) => Boolean(d) && (!r.from || d >= r.from) && (!r.to || d <= r.to);

/** How many filters are set (for the "Filters (3)" button). */
export function activeFilterCount(f) {
  let n = 0;
  for (const k of ['company', 'role', 'status', 'source', 'outcome']) if (norm(f[k])) n += 1;
  if (range(f.appliedFrom, f.appliedTo).set) n += 1;
  if (range(f.followUpFrom, f.followUpTo).set) n += 1;
  return n;
}

/**
 * Does a job match? Source matches where the job was found OR where the
 * application was sent. Application date needs an applied job. Follow-up date
 * matches any follow-up (scheduled or done) due in the range.
 */
export function matchesFilters(job, f) {
  if (norm(f.company) && !norm(job.company).includes(norm(f.company))) return false;
  if (norm(f.role) && !norm(job.role).includes(norm(f.role))) return false;
  if (f.status && job.status !== f.status) return false;
  if (f.outcome && (job.outcome || 'in_progress') !== f.outcome) return false;
  if (f.source && optionOf(job.source) !== f.source && optionOf(job.appliedVia) !== f.source) return false;
  const applied = range(f.appliedFrom, f.appliedTo);
  if (applied.set && (job.status === 'wishlist' || !within(job.appliedAt, applied))) return false;
  const fu = range(f.followUpFrom, f.followUpTo);
  if (fu.set && !(job.followUps || []).some((x) => x.status !== 'cancelled' && within(x.dueDate, fu))) return false;
  return true;
}
