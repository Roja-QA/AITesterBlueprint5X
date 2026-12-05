import Tag from '../ui/Tag.jsx';

const cell = 'px-3 py-2 text-sm align-top';
const fmt = (v) => (v === null || v === undefined ? '–' : `${v}%`);

/**
 * Several resume versions against the same job description, side by side.
 * `analyses`: records with `result`, best overall first.
 */
export default function CompareTable({ analyses, caption = 'Resume versions compared on this job', onOpen }) {
  if (analyses.length < 2) return null;
  const best = Math.max(...analyses.map((a) => a.result.scores.overall.value ?? -1));
  const rows = [
    ['Overall match', (a) => fmt(a.result.scores.overall.value)],
    ['Technical skills', (a) => fmt(a.result.scores.skills.value)],
    ['Experience', (a) => fmt(a.result.scores.experience.value)],
    ['Keywords', (a) => fmt(a.result.scores.keywords.value)],
    ['Required skills shown', (a) => {
      const req = a.result.skills.filter((s) => s.level === 'required' && s.category !== 'soft');
      return `${req.filter((s) => s.status !== 'missing').length} of ${req.length}`;
    }],
    ['Required skills not found', (a) => a.result.skills.filter((s) => s.level === 'required' && s.category !== 'soft' && s.status === 'missing').map((s) => s.label).join(', ') || 'None'],
  ];
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <table className="w-full min-w-[480px] border-collapse">
        <caption className="px-3 pt-2.5 pb-1 text-left text-sm font-semibold text-slate-900 dark:text-slate-100">{caption}</caption>
        <thead>
          <tr className="border-b border-slate-200 dark:border-slate-800">
            <th scope="col" className={`${cell} text-left text-xs font-medium text-slate-500 dark:text-slate-400`}><span className="sr-only">Measure</span></th>
            {analyses.map((a) => (
              <th key={a.id} scope="col" className={`${cell} text-left font-semibold text-slate-900 dark:text-slate-100`}>
                {onOpen ? (
                  <button type="button" onClick={() => onOpen(a)} className="text-left text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300">{a.resumeLabel}</button>
                ) : a.resumeLabel}
                {(a.result.scores.overall.value ?? -1) === best && best >= 0 && <Tag tone="success" className="ml-1.5 align-middle">Best match</Tag>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
          {rows.map(([label, get]) => (
            <tr key={label}>
              <th scope="row" className={`${cell} text-left text-xs font-medium whitespace-nowrap text-slate-500 dark:text-slate-400`}>{label}</th>
              {analyses.map((a) => <td key={a.id} className={`${cell} tabular-nums text-slate-800 dark:text-slate-200`}>{get(a)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
