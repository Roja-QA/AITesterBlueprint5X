/**
 * Horizontal bars, one per row, on a shared baseline. Every value is printed
 * beside its bar, so nothing depends on hovering. Rows keep the order given.
 * Layout: name | bar track (shrinks) | value, so long values never overflow.
 * rows: [{ id, label, value, note? }]
 */
export default function BarList({ rows, ariaLabel, valueSuffix = '' }) {
  const max = Math.max(1, ...rows.map((r) => r.value));
  return (
    <ul className="space-y-2" aria-label={ariaLabel}>
      {rows.map((r) => (
        <li
          key={r.id}
          className="grid grid-cols-[minmax(0,6.5rem)_minmax(2rem,1fr)_auto] items-center gap-x-3 text-sm sm:grid-cols-[minmax(0,9rem)_minmax(3rem,1fr)_auto]"
          title={`${r.label}: ${r.value}${valueSuffix}${r.note ? ` ${r.note}` : ''}`}
        >
          <span className="truncate text-slate-600 dark:text-slate-300">{r.label}</span>
          <span className="block h-3" aria-hidden="true">
            {r.value > 0 && <span className="block h-full rounded-r bg-brand-500 dark:bg-brand-400" style={{ width: `${(r.value / max) * 100}%`, minWidth: 3 }} />}
          </span>
          <span className="text-right text-xs font-semibold whitespace-nowrap text-slate-700 tabular-nums dark:text-slate-200">
            {r.value}{valueSuffix}
            {r.note && <span className="ml-1 font-normal text-slate-500 dark:text-slate-400">{r.note}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
}
