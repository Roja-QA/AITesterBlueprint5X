/** Shared input styling and a labelled field wrapper with error/hint text. */
export const inputClass = (error) =>
  `w-full rounded-lg border bg-white px-3 py-2 text-sm shadow-sm outline-none transition placeholder:text-slate-400
   focus:ring-2 dark:bg-slate-950 dark:placeholder:text-slate-500
   ${error ? 'border-rose-400 focus:ring-rose-500/30 dark:border-rose-500/70' : 'border-slate-300 focus:border-brand-500 focus:ring-brand-500/20 dark:border-slate-700'}`;

/** aria attributes linking an input to its error message. */
export const errorProps = (id, error) => ({
  'aria-invalid': error ? true : undefined,
  'aria-describedby': error ? `${id}-error` : undefined,
});

export function FormField({ label, htmlFor, required, error, hint, children, className = '' }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
        {label}
        {required && <span className="text-rose-500"> *</span>}
        {!required && <span className="font-normal text-slate-500 dark:text-slate-400"> (optional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

export function FormSection({ title, children }) {
  return (
    <fieldset className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <legend className="mb-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">{title}</legend>
      {children}
    </fieldset>
  );
}
