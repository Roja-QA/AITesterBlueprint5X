import { primaryDate } from './services/jobModel.js';

export function daysSince(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  const then = new Date(y, m - 1, d);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((now - then) / 86400000);
}

/** "Saved 3d ago" for Wishlist, "Applied 3d ago" elsewhere. */
export function daysLabel(job) {
  const n = daysSince(primaryDate(job));
  if (n === null) return '';
  const verb = job.status === 'wishlist' ? 'Saved' : 'Applied';
  if (n < 0) return `${verb} in ${-n}d`;
  if (n === 0) return `${verb} today`;
  return `${verb} ${n}d ago`;
}

export function isValidUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Sort comparator by the card's date, falling back to createdAt. */
export function compareByDate(order) {
  return (a, b) => {
    const ka = `${primaryDate(a) || ''}|${a.createdAt || ''}`;
    const kb = `${primaryDate(b) || ''}|${b.createdAt || ''}`;
    return order === 'oldest' ? ka.localeCompare(kb) : kb.localeCompare(ka);
  };
}
