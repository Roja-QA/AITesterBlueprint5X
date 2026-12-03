/**
 * The six application statuses and their colours. Every status-coloured
 * element (column dot, card border, badge, drag ring) reads from here.
 */
export const STATUSES = [
  { id: 'wishlist', label: 'Wishlist', accent: 'border-l-slate-400', dot: 'bg-slate-400', ring: 'ring-slate-400/50', badge: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  { id: 'applied', label: 'Applied', accent: 'border-l-blue-500', dot: 'bg-blue-500', ring: 'ring-blue-500/50', badge: 'bg-blue-50 text-blue-700 dark:bg-blue-500/15 dark:text-blue-300' },
  { id: 'followup', label: 'Follow-up', accent: 'border-l-amber-500', dot: 'bg-amber-500', ring: 'ring-amber-500/50', badge: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300' },
  { id: 'interview', label: 'Interview', accent: 'border-l-violet-500', dot: 'bg-violet-500', ring: 'ring-violet-500/50', badge: 'bg-violet-50 text-violet-700 dark:bg-violet-500/15 dark:text-violet-300' },
  { id: 'offer', label: 'Offer', accent: 'border-l-emerald-500', dot: 'bg-emerald-500', ring: 'ring-emerald-500/50', badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300' },
  { id: 'rejected', label: 'Rejected', accent: 'border-l-rose-500', dot: 'bg-rose-500', ring: 'ring-rose-500/50', badge: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300' },
];

export const STATUS_BY_ID = Object.fromEntries(STATUSES.map((s) => [s.id, s]));

/** Statuses where a follow-up is still meaningful (used for overdue highlighting). */
export const ACTIVE_STATUSES = new Set(['wishlist', 'applied', 'followup', 'interview']);
