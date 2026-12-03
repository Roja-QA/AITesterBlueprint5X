export const STATUSES = [
  { id: 'wishlist', label: 'Wishlist', accent: 'border-l-slate-400', dot: 'bg-slate-400', ring: 'ring-slate-400/50' },
  { id: 'applied', label: 'Applied', accent: 'border-l-blue-500', dot: 'bg-blue-500', ring: 'ring-blue-500/50' },
  { id: 'followup', label: 'Follow-up', accent: 'border-l-amber-500', dot: 'bg-amber-500', ring: 'ring-amber-500/50' },
  { id: 'interview', label: 'Interview', accent: 'border-l-violet-500', dot: 'bg-violet-500', ring: 'ring-violet-500/50' },
  { id: 'offer', label: 'Offer', accent: 'border-l-emerald-500', dot: 'bg-emerald-500', ring: 'ring-emerald-500/50' },
  { id: 'rejected', label: 'Rejected', accent: 'border-l-rose-500', dot: 'bg-rose-500', ring: 'ring-rose-500/50' },
];

export const STATUS_BY_ID = Object.fromEntries(STATUSES.map((s) => [s.id, s]));

export const DEFAULT_RESUMES = ['SDE_Resume_v3', 'QA_Lead_Resume'];
