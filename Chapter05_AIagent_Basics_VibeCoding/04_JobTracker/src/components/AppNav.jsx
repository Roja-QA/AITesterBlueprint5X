/** Top-level page tabs. Pages are added here as CareerFlow stages land. */
export default function AppNav({ routes, current, onNavigate }) {
  return (
    <nav aria-label="Main" className="flex gap-1">
      {routes.map((r) => {
        const active = r.id === current;
        return (
          <a
            key={r.id}
            href={`#/${r.id}`}
            onClick={(e) => { e.preventDefault(); onNavigate(r.id); }}
            aria-current={active ? 'page' : undefined}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors
              ${active
                ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300'
                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200'}`}
          >
            {r.label}
          </a>
        );
      })}
    </nav>
  );
}
