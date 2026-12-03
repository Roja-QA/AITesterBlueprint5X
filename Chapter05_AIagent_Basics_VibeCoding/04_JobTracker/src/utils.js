import { STATUS_BY_ID } from './constants.js';

const pad = (n) => String(n).padStart(2, '0');

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function daysSince(dateStr) {
  if (!dateStr) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  if (!y || !m || !d) return null;
  const then = new Date(y, m - 1, d);
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  return Math.round((now - then) / 86400000);
}

export function daysLabel(dateStr, status) {
  const n = daysSince(dateStr);
  if (n === null) return '';
  const verb = status === 'wishlist' ? 'Saved' : 'Applied';
  if (n < 0) return `${verb} in ${-n}d`;
  if (n === 0) return `${verb} today`;
  return `${verb} ${n}d ago`;
}

export function newId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function isValidUrl(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'http:' || u.protocol === 'https:';
  } catch {
    return false;
  }
}

/** Sort comparator by dateApplied, falling back to createdAt. */
export function compareByDate(order) {
  return (a, b) => {
    const ka = `${a.dateApplied || ''}|${a.createdAt || ''}`;
    const kb = `${b.dateApplied || ''}|${b.createdAt || ''}`;
    return order === 'oldest' ? ka.localeCompare(kb) : kb.localeCompare(ka);
  };
}

/** Coerce an imported record into a valid job, or return null if unusable. */
export function normalizeJob(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const company = String(raw.company ?? '').trim();
  const role = String(raw.role ?? '').trim();
  if (!company || !role) return null;
  const now = new Date().toISOString();
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : newId(),
    company,
    role,
    linkedinUrl: String(raw.linkedinUrl ?? '').trim(),
    resume: String(raw.resume ?? '').trim(),
    dateApplied: /^\d{4}-\d{2}-\d{2}$/.test(raw.dateApplied ?? '') ? raw.dateApplied : todayISO(),
    salary: String(raw.salary ?? '').trim(),
    notes: String(raw.notes ?? ''),
    status: STATUS_BY_ID[raw.status] ? raw.status : 'wishlist',
    createdAt: raw.createdAt || now,
    updatedAt: raw.updatedAt || now,
  };
}
