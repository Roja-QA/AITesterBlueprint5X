import { useState } from 'react';
import Modal from '../Modal.jsx';
import Button from '../ui/Button.jsx';
import { errorProps, inputClass } from '../ui/FormField.jsx';
import { GOALS, GOAL_MAX } from '../../services/analytics.js';

const EXAMPLES = { saved: 5, applied: 3, followUps: 2 };

/** Edit the per-day goals. Empty or 0 turns a goal off. */
export default function GoalsDialog({ open, goals, onSave, onClose }) {
  return open ? <GoalsForm goals={goals} onSave={onSave} onClose={onClose} /> : null;
}

function GoalsForm({ goals, onSave, onClose }) {
  const [values, setValues] = useState(() => Object.fromEntries(GOALS.map((g) => [g.id, goals[g.id] ? String(goals[g.id]) : ''])));
  const [submitted, setSubmitted] = useState(false);

  const errors = {};
  for (const g of GOALS) {
    const v = values[g.id].trim();
    if (v && !(/^\d+$/.test(v) && Number(v) <= GOAL_MAX)) errors[g.id] = `Enter a whole number from 0 to ${GOAL_MAX}, or leave it empty for no goal.`;
  }
  const shown = submitted ? errors : {};

  const submit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    const first = Object.keys(errors)[0];
    if (first) {
      document.getElementById(`goal-${first}`)?.focus();
      return;
    }
    onSave(Object.fromEntries(GOALS.map((g) => [g.id, Number(values[g.id].trim() || 0)])));
  };

  return (
    <Modal open onClose={onClose} labelledBy="goals-title" size="max-w-md">
      <form onSubmit={submit} noValidate>
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 id="goals-title" className="text-base font-semibold">Daily goals</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">How many per day? Weekly and monthly targets are this number × the days so far. Leave empty for no goal.</p>
        </div>
        <div className="space-y-4 px-5 py-5">
          {GOALS.map((g) => (
            <div key={g.id} className="grid grid-cols-[1fr_6rem] items-start gap-3">
              <label htmlFor={`goal-${g.id}`} className="pt-2 text-sm font-medium text-slate-700 dark:text-slate-200">
                {g.label} <span className="font-normal text-slate-500 dark:text-slate-400">per day</span>
              </label>
              <input
                id={`goal-${g.id}`}
                // Text, not type="number": a number box reports "3e" or "-" as empty,
                // which would silently save "no goal". Digits are checked below.
                type="text"
                inputMode="numeric"
                autoComplete="off"
                maxLength={3}
                value={values[g.id]}
                onChange={(e) => setValues((v) => ({ ...v, [g.id]: e.target.value }))}
                placeholder={`e.g. ${EXAMPLES[g.id]}`}
                className={inputClass(shown[g.id])}
                {...errorProps(`goal-${g.id}`, shown[g.id])}
              />
              {shown[g.id] && <p id={`goal-${g.id}-error`} className="col-span-2 -mt-2 text-xs text-rose-600 dark:text-rose-400">{shown[g.id]}</p>}
            </div>
          ))}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary">Save goals</Button>
        </div>
      </form>
    </Modal>
  );
}
