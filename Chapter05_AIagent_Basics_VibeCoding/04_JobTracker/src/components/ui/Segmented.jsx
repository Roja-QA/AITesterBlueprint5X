import { useId } from 'react';

/**
 * A row of mutually exclusive options (radio buttons styled as a segmented
 * control). Arrow keys move between options, as with any radio group.
 */
export default function Segmented({ label, options, value, onChange, size = 'md', className = '' }) {
  const name = useId();
  const pad = size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3 py-1.5 text-[13px]';
  return (
    <fieldset className={`inline-flex max-w-full flex-wrap rounded-lg border border-slate-200 bg-slate-100 p-0.5 dark:border-slate-700 dark:bg-slate-800 ${className}`}>
      <legend className="sr-only">{label}</legend>
      {options.map((o) => (
        <label
          key={o.id}
          className={`cursor-pointer rounded-md font-medium whitespace-nowrap transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 ${pad}
            ${value === o.id ? 'bg-white text-brand-700 shadow-sm dark:bg-slate-950 dark:text-brand-200' : 'text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white'}`}
        >
          <input type="radio" name={name} value={o.id} checked={value === o.id} onChange={() => onChange(o.id)} className="sr-only" />
          {o.label}
        </label>
      ))}
    </fieldset>
  );
}
