import Segmented from '../ui/Segmented.jsx';
import { inputClass } from '../ui/FormField.jsx';
import { RANGE_PRESETS } from '../../services/analytics.js';

/** One filter row: presets, plus From/To dates when "Custom" is chosen. */
export default function RangeFilter({ preset, onPresetChange, custom, onCustomChange, incomplete }) {
  return (
    <div className="flex flex-wrap items-end gap-3">
      <Segmented label="Date range" options={RANGE_PRESETS} value={preset} onChange={onPresetChange} />
      {preset === 'custom' && (
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
            From
            <input type="date" value={custom.from} onChange={(e) => onCustomChange({ ...custom, from: e.target.value })} className={`${inputClass()} mt-1 !py-1.5`} aria-label="Custom range start" />
          </label>
          <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
            To
            <input type="date" value={custom.to} onChange={(e) => onCustomChange({ ...custom, to: e.target.value })} className={`${inputClass()} mt-1 !py-1.5`} aria-label="Custom range end" />
          </label>
          {incomplete && <p className="pb-2 text-xs text-amber-700 dark:text-amber-400" role="status">Choose both dates to apply the range.</p>}
        </div>
      )}
    </div>
  );
}
