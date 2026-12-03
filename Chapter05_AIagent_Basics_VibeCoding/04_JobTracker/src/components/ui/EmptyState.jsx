/** Friendly placeholder for empty lists, with an optional call to action. */
export default function EmptyState({ icon, title, children, action }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center px-4 py-16 text-center">
      {icon && <div className="mb-3 flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300">{icon}</div>}
      <h2 className="text-base font-semibold text-slate-900 dark:text-white">{title}</h2>
      {children && <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
