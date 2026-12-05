/**
 * Small shared helpers for the data layer: dates, ids and safe text.
 * No React or IndexedDB here.
 */
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const pad = (n) => String(n).padStart(2, '0');

/** A real calendar date in YYYY-MM-DD form (rejects e.g. 2027-13-40 or 2026-02-30). */
export function isDateString(v) {
  if (typeof v !== 'string' || !DATE_RE.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}
export const isTimeString = (v) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
export const isIsoTime = (v) => typeof v === 'string' && v.length > 9 && !Number.isNaN(Date.parse(v));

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
export const str = (v) => (typeof v === 'string' ? v : typeof v === 'number' ? String(v) : '');
export const dateOr = (v) => (isDateString(v) ? v : '');

/** "Dec 10, 2026" in the user's locale, for event descriptions. */
export function describeDay(iso) {
  if (!isDateString(iso)) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
}

/** "2:30 PM" in the user's locale for an "HH:MM" string. */
export function describeTime(hhmm) {
  if (!isTimeString(hhmm)) return '';
  const [h, m] = hhmm.split(':').map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
}
