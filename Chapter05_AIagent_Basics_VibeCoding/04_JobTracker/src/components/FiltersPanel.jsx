import { JOB_SOURCES, OUTCOMES, STATUSES } from '../constants.js';
import { EMPTY_FILTERS } from '../services/filters.js';
import Button from './ui/Button.jsx';
import { inputClass } from './ui/FormField.jsx';

function Field({ label, htmlFor, children, className = '' }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">{label}</label>
      {children}
    </div>
  );
}

function DateRange({ id, label, from, to, onFrom, onTo }) {
  return (
    <fieldset className="min-w-0 sm:col-span-2">
      <legend className="mb-1 text-xs font-medium text-slate-700 dark:text-slate-300">{label}</legend>
      <div className="flex items-center gap-2">
        <input id={`${id}-from`} type="date" value={from} max={to || undefined} onChange={(e) => onFrom(e.target.value)} className={inputClass()} aria-label={`${label} from`} />
        <span className="text-xs text-slate-500 dark:text-slate-400">to</span>
        <input id={`${id}-to`} type="date" value={to} min={from || undefined} onChange={(e) => onTo(e.target.value)} className={inputClass()} aria-label={`${label} to`} />
      </div>
    </fieldset>
  );
}

/** Advanced filters for My Applications. Values apply as you type. */
export default function FiltersPanel({ filters, onChange, count }) {
  const set = (key) => (value) => onChange({ ...filters, [key]: value });
  const input = (key) => ({ value: filters[key], onChange: (e) => set(key)(e.target.value) });
  return (
    <section id="filters-panel" aria-label="Filters" className="rounded-lg border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/40">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6">
        <Field label="Company" htmlFor="filter-company">
          <input id="filter-company" {...input('company')} className={inputClass()} placeholder="Any company" autoComplete="off" />
        </Field>
        <Field label="Job title" htmlFor="filter-role">
          <input id="filter-role" {...input('role')} className={inputClass()} placeholder="Any title" autoComplete="off" />
        </Field>
        <Field label="Status" htmlFor="filter-status">
          <select id="filter-status" {...input('status')} className={inputClass()}>
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
          </select>
        </Field>
        <Field label="Source" htmlFor="filter-source">
          <select id="filter-source" {...input('source')} className={inputClass()} title="Matches where the job was found or where you applied">
            <option value="">Any source</option>
            {JOB_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </Field>
        <Field label="Outcome" htmlFor="filter-outcome" className="sm:col-span-2 lg:col-span-1 xl:col-span-2">
          <select id="filter-outcome" {...input('outcome')} className={inputClass()}>
            <option value="">Any outcome</option>
            {OUTCOMES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
          </select>
        </Field>
        <DateRange id="filter-applied" label="Applied between" from={filters.appliedFrom} to={filters.appliedTo} onFrom={set('appliedFrom')} onTo={set('appliedTo')} />
        <DateRange id="filter-followup" label="Follow-up due between" from={filters.followUpFrom} to={filters.followUpTo} onFrom={set('followUpFrom')} onTo={set('followUpTo')} />
        <div className="flex items-end sm:col-span-2 lg:col-span-4 xl:col-span-2">
          <p className="mr-auto text-xs text-slate-500 dark:text-slate-400">Source matches where you found the job or where you applied.</p>
          <Button size="sm" variant="ghost" disabled={!count} onClick={() => onChange(EMPTY_FILTERS)}>Clear filters</Button>
        </div>
      </div>
    </section>
  );
}
