/**
 * Job offers (Stage 7). Pure functions, no React or IndexedDB.
 *
 * This is a personal record of offers as they were stated. Amounts are kept
 * exactly as entered, per year, in the offer's own currency. Nothing here
 * estimates take-home pay: that depends on tax rules and deductions the app
 * doesn't know. The stated total CTC is never worked out from its parts.
 *
 * Offer:
 * { id, jobId (linked application or ''), company, role,
 *   currency, ctc, fixed, variable, bonus (numbers or null), bonusType: 'one_time' | 'annual',
 *   benefits, location, workMode: '' | 'onsite' | 'hybrid' | 'remote', noticePeriodDays (number or null),
 *   receivedDate, joiningDate, expiryDate ('YYYY-MM-DD' or ''), notes,
 *   status, statusHistory: [{ status, at, note }],
 *   revisions: [{ at, changes: [{ field, from, to }] }],
 *   decision: { pros: string[], cons: string[], notes, ratings: { [priorityId]: 1..5 } },
 *   createdAt, updatedAt }
 */
import { isDateString, isIsoTime, newId, str, toLocalDate } from './core.js';

export const OFFER_STATUSES = [
  { id: 'received', label: 'Received', tone: 'accent', open: true },
  { id: 'under_review', label: 'Under Review', tone: 'warning', open: true },
  { id: 'accepted', label: 'Accepted', tone: 'success', open: false },
  { id: 'declined', label: 'Declined', tone: 'neutral', open: false },
  { id: 'expired', label: 'Expired', tone: 'danger', open: false },
];
export const OFFER_STATUS_BY_ID = Object.fromEntries(OFFER_STATUSES.map((s) => [s.id, s]));

export const WORK_MODES = [
  { id: 'onsite', label: 'On-site' },
  { id: 'hybrid', label: 'Hybrid' },
  { id: 'remote', label: 'Remote' },
];
export const WORK_MODE_BY_ID = Object.fromEntries(WORK_MODES.map((m) => [m.id, m]));

export const CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'CAD', 'AUD'];
export const BONUS_TYPES = [
  { id: 'one_time', label: 'One-time (e.g. joining bonus)' },
  { id: 'annual', label: 'Every year' },
];

export const TEXT_MAX = 120;
export const LONG_MAX = 2000;
export const AMOUNT_MAX = 1e12;
export const NOTICE_MAX = 365;
export const PROS_MAX = 20;

const MONEY_FIELDS = ['ctc', 'fixed', 'variable', 'bonus'];
/** Fields whose changes are kept in an offer's revision history. */
const TRACKED = ['currency', 'ctc', 'fixed', 'variable', 'bonus', 'bonusType', 'workMode', 'location', 'noticePeriodDays', 'joiningDate', 'expiryDate', 'receivedDate', 'company', 'role'];
export const FIELD_LABELS = {
  company: 'Company', role: 'Job title', currency: 'Currency', ctc: 'Total CTC', fixed: 'Fixed salary', variable: 'Variable pay', bonus: 'Bonus',
  bonusType: 'Bonus type', workMode: 'Work mode', location: 'Location', noticePeriodDays: 'Notice period', joiningDate: 'Joining date',
  expiryDate: 'Offer expiry', receivedDate: 'Date received',
};

// ---------- Amounts ----------
/**
 * A typed annual amount: digits, with optional thousands separators (commas
 * or spaces, Indian or Western grouping) and up to 2 decimals.
 * Returns { value: number | null, error: string }.
 */
export function parseAmount(text) {
  const raw = str(text).trim();
  if (!raw) return { value: null, error: '' };
  const clean = raw.replace(/[,\s]/g, '');
  if (/^-/.test(clean)) return { value: null, error: 'Enter a positive amount.' };
  if (!/^\d+(\.\d{1,2})?$/.test(clean)) return { value: null, error: 'Enter the full yearly amount in digits only, e.g. 1800000 or 18,00,000 (not “18 LPA”).' };
  const value = Number(clean);
  if (!Number.isFinite(value) || value > AMOUNT_MAX) return { value: null, error: 'This amount is too large. Check the number of digits.' };
  return { value, error: '' };
}

const LOCALE = { INR: 'en-IN' };
/** "₹18,00,000", "$150,000". Empty for no amount. */
export function formatMoney(value, currency = 'INR') {
  if (value === null || value === undefined || !Number.isFinite(value)) return '';
  try {
    return new Intl.NumberFormat(LOCALE[currency] || 'en-US', { style: 'currency', currency, maximumFractionDigits: Number.isInteger(value) ? 0 : 2 }).format(value);
  } catch {
    return `${currency} ${value.toLocaleString()}`;
  }
}

/** A short reading aid for Indian amounts: "18 lakh", "1.25 crore". */
export function indianUnits(value, currency) {
  if (currency !== 'INR' || !Number.isFinite(value) || value < 100000) return '';
  const fmt = (n) => (Math.round(n * 100) / 100).toLocaleString('en-IN');
  return value >= 1e7 ? `${fmt(value / 1e7)} crore` : `${fmt(value / 1e5)} lakh`;
}

/**
 * How the stated parts relate to the stated total CTC, in words.
 * Never derives a CTC and never estimates take-home pay.
 */
export function payBreakdown(o) {
  const parts = [o.fixed, o.variable].filter((v) => v !== null);
  const fv = parts.length ? (o.fixed ?? 0) + (o.variable ?? 0) : null;
  const lines = [];
  if (o.ctc === null) {
    lines.push('No total CTC was entered for this offer.');
    if (fv !== null) lines.push(`Fixed + variable = ${formatMoney(fv, o.currency)}. This is not a CTC figure.`);
    return lines;
  }
  if (fv === null) return lines;
  const annualBonus = o.bonusType === 'annual' && o.bonus !== null ? o.bonus : 0;
  const rest = o.ctc - fv - annualBonus;
  if (rest > 0) lines.push(`Fixed + variable${annualBonus ? ' + yearly bonus' : ''} = ${formatMoney(fv + annualBonus, o.currency)}. The other ${formatMoney(rest, o.currency)} of the stated CTC is made up of items not entered here (for example retirement contributions, insurance or allowances).`);
  else if (rest === 0) lines.push(`Fixed + variable${annualBonus ? ' + yearly bonus' : ''} add up to the stated CTC.`);
  else lines.push(`Fixed + variable${annualBonus ? ' + yearly bonus' : ''} = ${formatMoney(fv + annualBonus, o.currency)}, which is more than the stated CTC. Check the offer letter: the bonus may be paid outside the CTC.`);
  if (o.bonus !== null && o.bonusType === 'one_time') lines.push('The one-time bonus is shown separately and is not part of the yearly figures.');
  return lines;
}

// ---------- Form ----------
export const EMPTY_OFFER_FORM = {
  jobId: '', company: '', role: '', status: 'received', currency: 'INR',
  ctc: '', fixed: '', variable: '', bonus: '', bonusType: 'one_time',
  benefits: '', location: '', workMode: '', noticePeriodDays: '',
  receivedDate: '', joiningDate: '', expiryDate: '', notes: '',
};

const amountText = (v) => (v === null || v === undefined ? '' : String(v));

/** Form strings for an existing offer. */
export function offerToForm(o) {
  return {
    jobId: o.jobId, company: o.company, role: o.role, status: o.status, currency: o.currency,
    ctc: amountText(o.ctc), fixed: amountText(o.fixed), variable: amountText(o.variable), bonus: amountText(o.bonus), bonusType: o.bonusType,
    benefits: o.benefits, location: o.location, workMode: o.workMode, noticePeriodDays: amountText(o.noticePeriodDays),
    receivedDate: o.receivedDate, joiningDate: o.joiningDate, expiryDate: o.expiryDate, notes: o.notes,
  };
}

function parseNotice(text) {
  const raw = str(text).trim();
  if (!raw) return { value: null, error: '' };
  if (!/^\d+$/.test(raw)) return { value: null, error: 'Enter whole days, e.g. 30, 60 or 90. Use 0 for an immediate start.' };
  const n = Number(raw);
  if (n > NOTICE_MAX) return { value: null, error: `Enter ${NOTICE_MAX} days or fewer.` };
  return { value: n, error: '' };
}

const addYears = (iso, n) => `${Number(iso.slice(0, 4)) + n}${iso.slice(4)}`;

/**
 * Check an offer form. Returns { errors: { field: message }, warnings: [text] }.
 * `offers` and `excludeId` find another offer already linked to the same application.
 */
export function validateOffer(f, { offers = [], excludeId = null, today = toLocalDate(new Date()) } = {}) {
  const errors = {};
  const warnings = [];
  if (!str(f.company).trim()) errors.company = 'Enter the company name.';
  else if (str(f.company).trim().length > TEXT_MAX) errors.company = `Keep this under ${TEXT_MAX} characters.`;
  if (!str(f.role).trim()) errors.role = 'Enter the job title.';
  else if (str(f.role).trim().length > TEXT_MAX) errors.role = `Keep this under ${TEXT_MAX} characters.`;
  if (!OFFER_STATUS_BY_ID[f.status]) errors.status = 'Choose a status.';
  if (!CURRENCIES.includes(f.currency)) errors.currency = 'Choose a currency.';

  const amounts = {};
  for (const k of MONEY_FIELDS) {
    const { value, error } = parseAmount(f[k]);
    if (error) errors[k] = error;
    amounts[k] = value;
  }
  if (!errors.ctc && !errors.fixed && amounts.ctc === null && amounts.fixed === null) errors.ctc = 'Enter the total CTC, the fixed salary, or both.';
  if (amounts.ctc === 0) errors.ctc = 'The total CTC can’t be 0. Leave it empty if the offer doesn’t state one.';
  if (amounts.ctc !== null && !errors.ctc) {
    if (amounts.fixed !== null && !errors.fixed && amounts.fixed > amounts.ctc) errors.fixed = 'The fixed salary can’t be more than the total CTC.';
    else if (amounts.variable !== null && !errors.variable && amounts.variable > amounts.ctc) errors.variable = 'The variable pay can’t be more than the total CTC.';
    else if (!errors.fixed && !errors.variable && (amounts.fixed ?? 0) + (amounts.variable ?? 0) > amounts.ctc) errors.variable = 'Fixed + variable is more than the total CTC. Check the amounts in your offer letter.';
  }
  if (amounts.bonus !== null && !BONUS_TYPES.some((b) => b.id === f.bonusType)) errors.bonusType = 'Choose how often the bonus is paid.';
  if (amounts.ctc !== null && amounts.fixed !== null && amounts.fixed < amounts.ctc * 0.3 && !errors.fixed) warnings.push('The fixed salary is less than 30% of the total CTC. Check that both are yearly amounts.');

  const notice = parseNotice(f.noticePeriodDays);
  if (notice.error) errors.noticePeriodDays = notice.error;
  if (f.workMode && !WORK_MODE_BY_ID[f.workMode]) errors.workMode = 'Choose a work mode.';
  if (str(f.location).trim().length > TEXT_MAX) errors.location = `Keep this under ${TEXT_MAX} characters.`;
  if (str(f.benefits).length > LONG_MAX) errors.benefits = `Keep this under ${LONG_MAX} characters.`;
  if (str(f.notes).length > LONG_MAX) errors.notes = `Keep this under ${LONG_MAX} characters.`;

  // Dates
  const received = f.receivedDate;
  if (!received) errors.receivedDate = 'Enter the date you received the offer.';
  else if (!isDateString(received)) errors.receivedDate = 'Enter a valid date.';
  else if (received > today) errors.receivedDate = 'This date is in the future.';
  for (const k of ['joiningDate', 'expiryDate']) if (f[k] && !isDateString(f[k])) errors[k] = 'Enter a valid date.';
  const base = !errors.receivedDate ? received : '';
  if (!errors.joiningDate && f.joiningDate && base) {
    if (f.joiningDate < base) errors.joiningDate = 'The joining date can’t be before the offer was received.';
    else if (f.joiningDate > addYears(base, 2)) errors.joiningDate = 'The joining date is more than 2 years after the offer. Check the year.';
  }
  if (!errors.expiryDate && f.expiryDate && base) {
    if (f.expiryDate < base) errors.expiryDate = 'The expiry date can’t be before the offer was received.';
    else if (f.expiryDate > addYears(base, 1)) errors.expiryDate = 'The expiry date is more than a year after the offer. Check the year.';
  }
  if (!errors.expiryDate && !errors.joiningDate && f.expiryDate && f.joiningDate && f.expiryDate > f.joiningDate) warnings.push('The offer expires after the joining date. Check both dates.');
  if (f.status === 'expired' && !f.expiryDate) warnings.push('No expiry date is recorded for this expired offer.');
  if ((f.status === 'received' || f.status === 'under_review') && f.expiryDate && !errors.expiryDate && f.expiryDate < today) warnings.push('The expiry date has passed. If the offer has lapsed, set the status to Expired.');

  if (f.jobId) {
    const other = offers.find((o) => o.id !== excludeId && o.jobId === f.jobId);
    if (other) errors.jobId = `This application already has an offer (${other.company} – ${other.role}). Edit that offer instead; its history keeps earlier figures.`;
  }
  if (f.status === 'accepted') {
    const accepted = offers.find((o) => o.id !== excludeId && o.status === 'accepted');
    if (accepted) warnings.push(`You have also accepted the offer from ${accepted.company}. Update that one if it no longer stands.`);
  }
  return { errors, warnings };
}

/** The stored fields from a valid form. */
function fieldsFrom(f) {
  const amount = (k) => parseAmount(f[k]).value;
  const bonus = amount('bonus');
  return {
    jobId: str(f.jobId),
    company: str(f.company).trim().slice(0, TEXT_MAX),
    role: str(f.role).trim().slice(0, TEXT_MAX),
    currency: CURRENCIES.includes(f.currency) ? f.currency : 'INR',
    ctc: amount('ctc'),
    fixed: amount('fixed'),
    variable: amount('variable'),
    bonus,
    bonusType: BONUS_TYPES.some((b) => b.id === f.bonusType) ? f.bonusType : 'one_time',
    benefits: str(f.benefits).trim().slice(0, LONG_MAX),
    location: str(f.location).trim().slice(0, TEXT_MAX),
    workMode: WORK_MODE_BY_ID[f.workMode] ? f.workMode : '',
    noticePeriodDays: parseNotice(f.noticePeriodDays).value,
    receivedDate: isDateString(f.receivedDate) ? f.receivedDate : '',
    joiningDate: isDateString(f.joiningDate) ? f.joiningDate : '',
    expiryDate: isDateString(f.expiryDate) ? f.expiryDate : '',
    notes: str(f.notes).trim().slice(0, LONG_MAX),
  };
}

const EMPTY_DECISION = { pros: [], cons: [], notes: '', ratings: {} };

export function createOffer(f, now = new Date()) {
  const at = now.toISOString();
  const status = OFFER_STATUS_BY_ID[f.status] ? f.status : 'received';
  return {
    id: newId(),
    ...fieldsFrom(f),
    status,
    statusHistory: [{ status, at, note: '' }],
    revisions: [],
    decision: { ...EMPTY_DECISION },
    createdAt: at,
    updatedAt: at,
  };
}

const same = (a, b) => (a ?? '') === (b ?? '');

/**
 * Apply an edited form. Earlier values of tracked fields are kept in
 * `revisions` and a status change is added to `statusHistory`, so the
 * record shows how the offer changed (e.g. a revised CTC).
 */
export function updateOffer(o, f, now = new Date()) {
  const at = now.toISOString();
  const next = { ...o, ...fieldsFrom({ ...offerToForm(o), ...f }), updatedAt: at };
  const changes = TRACKED.filter((k) => !same(o[k], next[k])).map((k) => ({ field: k, from: o[k] ?? null, to: next[k] ?? null }));
  if (changes.length) next.revisions = [...o.revisions, { at, changes }];
  const status = OFFER_STATUS_BY_ID[f.status] ? f.status : o.status;
  return status === o.status ? next : withStatus(next, status, at, '');
}

function withStatus(o, status, at, note) {
  return { ...o, status, statusHistory: [...o.statusHistory, { status, at, note: str(note).trim().slice(0, 500) }], updatedAt: at };
}

/** Change only the status (with an optional note). */
export function setOfferStatus(o, status, now = new Date(), note = '') {
  if (!OFFER_STATUS_BY_ID[status] || status === o.status) return o;
  return withStatus(o, status, now.toISOString(), note);
}

/** One reason per line; blank lines and repeats dropped. */
export function parseLines(text) {
  const list = Array.isArray(text) ? text : str(text).split('\n');
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const t = str(raw).replace(/^\s*[-•*]\s*/, '').trim().slice(0, 300);
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
  }
  return out.slice(0, PROS_MAX);
}

function cleanRatings(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object') return out;
  for (const [k, v] of Object.entries(raw)) if (Number.isInteger(v) && v >= 1 && v <= 5) out[k] = v;
  return out;
}

export function setDecision(o, { pros, cons, notes, ratings }, now = new Date()) {
  return {
    ...o,
    decision: { pros: parseLines(pros), cons: parseLines(cons), notes: str(notes).trim().slice(0, LONG_MAX), ratings: cleanRatings(ratings) },
    updatedAt: now.toISOString(),
  };
}

const numOrNull = (v) => (typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= AMOUNT_MAX ? v : null);

/** Clean a stored or imported record; null if unusable. */
export function normalizeOffer(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !raw.id) return null;
  if (!str(raw.company).trim() || !str(raw.role).trim()) return null;
  const createdAt = isIsoTime(raw.createdAt) ? raw.createdAt : new Date(0).toISOString();
  const status = OFFER_STATUS_BY_ID[raw.status] ? raw.status : 'received';
  const d = raw.decision && typeof raw.decision === 'object' ? raw.decision : {};
  const notice = Number.isInteger(raw.noticePeriodDays) && raw.noticePeriodDays >= 0 && raw.noticePeriodDays <= NOTICE_MAX ? raw.noticePeriodDays : null;
  const history = (Array.isArray(raw.statusHistory) ? raw.statusHistory : [])
    .filter((h) => h && OFFER_STATUS_BY_ID[h.status] && isIsoTime(h.at))
    .map((h) => ({ status: h.status, at: h.at, note: str(h.note) }));
  return {
    id: raw.id,
    jobId: str(raw.jobId),
    company: str(raw.company).trim().slice(0, TEXT_MAX),
    role: str(raw.role).trim().slice(0, TEXT_MAX),
    currency: CURRENCIES.includes(raw.currency) ? raw.currency : 'INR',
    ctc: numOrNull(raw.ctc),
    fixed: numOrNull(raw.fixed),
    variable: numOrNull(raw.variable),
    bonus: numOrNull(raw.bonus),
    bonusType: BONUS_TYPES.some((b) => b.id === raw.bonusType) ? raw.bonusType : 'one_time',
    benefits: str(raw.benefits).slice(0, LONG_MAX),
    location: str(raw.location).slice(0, TEXT_MAX),
    workMode: WORK_MODE_BY_ID[raw.workMode] ? raw.workMode : '',
    noticePeriodDays: notice,
    // Unknown when neither the date nor a real creation time was kept: shown as not recorded, asked for on the next edit.
    // (A cleaned record with no creation time stores time 0, which is also unknown.)
    receivedDate: isDateString(raw.receivedDate) ? raw.receivedDate : isIsoTime(raw.createdAt) && Date.parse(raw.createdAt) > 0 ? toLocalDate(new Date(raw.createdAt)) : '',
    joiningDate: isDateString(raw.joiningDate) ? raw.joiningDate : '',
    expiryDate: isDateString(raw.expiryDate) ? raw.expiryDate : '',
    notes: str(raw.notes).slice(0, LONG_MAX),
    status,
    statusHistory: history.length ? history : [{ status, at: createdAt, note: '' }],
    revisions: (Array.isArray(raw.revisions) ? raw.revisions : []).filter((r) => r && isIsoTime(r.at) && Array.isArray(r.changes)),
    decision: { pros: parseLines(d.pros || []), cons: parseLines(d.cons || []), notes: str(d.notes).slice(0, LONG_MAX), ratings: cleanRatings(d.ratings) },
    createdAt,
    updatedAt: isIsoTime(raw.updatedAt) ? raw.updatedAt : createdAt,
  };
}

// ---------- Expiry ----------
const utcDay = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
};
const dayDiff = (from, to) => Math.round((utcDay(to) - utcDay(from)) / 86400000);

/**
 * Expiry state of an open offer: { kind: 'passed' | 'today' | 'soon', days } or null.
 * Decided offers (accepted, declined, expired) have none. An offer is never
 * marked Expired automatically; the user decides.
 */
export function expiryState(o, today = toLocalDate(new Date()), soonDays = 7) {
  if (!OFFER_STATUS_BY_ID[o.status]?.open || !o.expiryDate) return null;
  const days = dayDiff(today, o.expiryDate);
  if (days < 0) return { kind: 'passed', days: -days };
  if (days === 0) return { kind: 'today', days: 0 };
  if (days <= soonDays) return { kind: 'soon', days };
  return null;
}

// ---------- Personal priorities and preference score ----------
export const PRIORITY_WEIGHTS = [
  { id: 1, label: 'Low' },
  { id: 2, label: 'Medium' },
  { id: 3, label: 'High' },
];
export const RATING_LABELS = { 1: 'Poor', 2: 'Fair', 3: 'Good', 4: 'Very good', 5: 'Excellent' };
export const PRIORITIES_MAX = 10;
export const PRIORITIES_KEY = 'offerPriorities';

/** Suggestions shown until the user saves their own list. */
export const DEFAULT_PRIORITIES = [
  { id: 'pay', label: 'Pay', weight: 3 },
  { id: 'growth', label: 'Learning and growth', weight: 3 },
  { id: 'balance', label: 'Work-life balance', weight: 2 },
  { id: 'location', label: 'Location and commute', weight: 2 },
  { id: 'stack', label: 'Role and tech stack', weight: 2 },
  { id: 'stability', label: 'Company stability', weight: 1 },
];

export function normalizePriorities(raw) {
  if (!Array.isArray(raw)) return null;
  const seen = new Set();
  const out = [];
  for (const p of raw) {
    const label = str(p?.label).trim().replace(/\s+/g, ' ').slice(0, 60);
    const id = str(p?.id) || newId();
    if (!label || seen.has(label.toLowerCase()) || seen.has(id)) continue;
    seen.add(label.toLowerCase());
    seen.add(id);
    out.push({ id, label, weight: [1, 2, 3].includes(p?.weight) ? p.weight : 2 });
  }
  return out.slice(0, PRIORITIES_MAX);
}

/**
 * Your own ratings weighted by how much each priority matters to you:
 * Σ(importance × rating) ÷ Σ(importance × 5) over the rated priorities.
 * { value: 0–100 | null, rated, total, explanation }
 */
export function preferenceScore(o, priorities) {
  const rated = priorities.filter((p) => o.decision.ratings[p.id]);
  if (!rated.length) return { value: null, rated: 0, total: priorities.length, explanation: 'Rate this offer against your priorities to see a score.' };
  const got = rated.reduce((n, p) => n + p.weight * o.decision.ratings[p.id], 0);
  const max = rated.reduce((n, p) => n + p.weight * 5, 0);
  const value = Math.round((got / max) * 100);
  return {
    value,
    rated: rated.length,
    total: priorities.length,
    explanation: `Your ratings × how important each priority is: ${got} of ${max} possible points = ${value}%${rated.length < priorities.length ? `, from ${rated.length} of ${priorities.length} priorities rated` : ''}. It reflects only your own ratings.`,
  };
}

// ---------- Lists ----------
export const OFFER_SORTS = [
  { id: 'recent', label: 'Most recent' },
  { id: 'expiry', label: 'Expiry date' },
  { id: 'ctc', label: 'Total CTC' },
  { id: 'company', label: 'Company (A–Z)' },
];

export function filterOffers(offers, { query = '', status = '', sort = 'recent' } = {}) {
  const q = str(query).trim().toLowerCase();
  const list = offers.filter((o) => (!status || o.status === status)
    && (!q || [o.company, o.role, o.location, o.benefits, o.notes].some((v) => v.toLowerCase().includes(q))));
  const cmp = {
    recent: (a, b) => b.receivedDate.localeCompare(a.receivedDate) || b.createdAt.localeCompare(a.createdAt),
    expiry: (a, b) => (a.expiryDate || '9999').localeCompare(b.expiryDate || '9999'),
    // Different currencies aren't converted: sort by currency, then amount.
    ctc: (a, b) => a.currency.localeCompare(b.currency) || (b.ctc ?? -1) - (a.ctc ?? -1),
    company: (a, b) => a.company.localeCompare(b.company, undefined, { sensitivity: 'base' }),
  }[sort] || (() => 0);
  return list.sort(cmp);
}

/** The application outcome that an offer decision sets, or null. */
export function outcomeForOfferStatus(status) {
  if (status === 'accepted') return 'offer_accepted';
  if (status === 'declined') return 'offer_declined';
  return null;
}

// ---------- Application outcomes ----------
/** When the job's current outcome was set: the latest timeline event that set it. */
export function outcomeSince(job) {
  const t = job.timeline || [];
  for (let i = t.length - 1; i >= 0; i -= 1) if (t[i].toOutcome === job.outcome && !t[i].migrated) return { at: t[i].at, notes: t[i].notes };
  return null;
}

export const OUTCOME_GROUPS = ['offer_accepted', 'offer_declined', 'rejected', 'withdrawn', 'no_response'];

/** Applications (not Wishlist) by outcome: { [outcome]: jobs[] }, newest change first. */
export function outcomeGroups(jobs) {
  const groups = Object.fromEntries(['in_progress', ...OUTCOME_GROUPS].map((k) => [k, []]));
  for (const j of jobs) {
    if (j.status === 'wishlist') continue;
    (groups[j.outcome] || groups.in_progress).push(j);
  }
  const key = (j) => outcomeSince(j)?.at || j.updatedAt || '';
  for (const k of Object.keys(groups)) groups[k].sort((a, b) => key(b).localeCompare(key(a)));
  return groups;
}
