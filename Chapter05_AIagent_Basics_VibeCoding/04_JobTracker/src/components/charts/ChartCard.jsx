/**
 * Card around a chart: title, optional note, the chart, and a "View as table"
 * twin so every value can be read without the graphic.
 * table: { columns: [string], rows: [[cell…]] }
 */
export default function ChartCard({ title, description, actions, table, footnote, children, className = '' }) {
  return (
    <section className={`flex min-w-0 flex-col rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900 ${className}`} aria-label={title}>
      <div className="mb-3 flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>
          {description && <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{description}</p>}
        </div>
        {actions}
      </div>
      <div className="flex-1">{children}</div>
      {footnote && <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">{footnote}</p>}
      {table && table.rows.length > 0 && (
        <details className="group mt-3 text-xs">
          <summary className="cursor-pointer rounded text-brand-700 select-none hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300">
            <span className="group-open:hidden">View as table</span>
            <span className="hidden group-open:inline">Hide table</span>
          </summary>
          <div className="thin-scroll mt-2 max-h-64 overflow-auto rounded-md border border-slate-200 dark:border-slate-800">
            <table className="w-full text-left">
              <thead className="sticky top-0 bg-slate-50 dark:bg-slate-800">
                <tr>{table.columns.map((c, i) => <th key={c} scope="col" className={`px-2.5 py-1.5 font-semibold text-slate-700 dark:text-slate-200 ${i ? 'text-right' : ''}`}>{c}</th>)}</tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {table.rows.map((r, ri) => (
                  <tr key={ri}>{r.map((cell, i) => <td key={i} className={`px-2.5 py-1.5 text-slate-600 dark:text-slate-300 ${i ? 'text-right tabular-nums' : ''}`}>{cell}</td>)}</tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}
