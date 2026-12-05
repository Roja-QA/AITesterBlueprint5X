import { STATUS_BY_ID } from '../../constants.js';

/** Coloured pill for an application status. Colours come from constants.js. */
export default function StatusBadge({ status, className = '' }) {
  const s = STATUS_BY_ID[status];
  if (!s) return null;
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${s.badge} ${className}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot}`} aria-hidden="true" />
      {s.label}
    </span>
  );
}
