import { CheckIcon } from '../Icons.jsx';

/**
 * A single ratio against its whole. The unfilled track is a lighter step of
 * the same blue. `met` switches to the success colour with an icon and label,
 * so the state never relies on colour alone.
 */
export default function Meter({ label, ratio, valueText, detail, met = false, id }) {
  const pct = Math.round(Math.min(Math.max(ratio ?? 0, 0), 1) * 100);
  return (
    <div>
      <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
        <span id={id} className="min-w-0 truncate text-slate-700 dark:text-slate-200">{label}</span>
        <span className="shrink-0 font-semibold text-slate-900 dark:text-white">{valueText}</span>
      </div>
      <div
        role="meter"
        aria-labelledby={id}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={pct}
        aria-valuetext={`${valueText}${detail ? `, ${detail}` : ''}${met ? ', goal met' : ''}`}
        className="h-2 overflow-hidden rounded-full bg-brand-100 dark:bg-brand-950"
      >
        <div className={`h-full rounded-full ${met ? 'bg-emerald-600 dark:bg-emerald-500' : 'bg-brand-500 dark:bg-brand-400'}`} style={{ width: `${pct}%` }} />
      </div>
      {(detail || met) && (
        <p className="mt-1 flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
          {met && <span className="inline-flex items-center gap-0.5 font-medium text-emerald-700 dark:text-emerald-400"><CheckIcon width={12} height={12} /> Goal met</span>}
          {met && detail && <span aria-hidden="true">·</span>}
          {detail}
        </p>
      )}
    </div>
  );
}
