import { useState } from 'react';
import Modal from '../Modal.jsx';
import Button from '../ui/Button.jsx';
import { inputClass } from '../ui/FormField.jsx';
import { PlusIcon, TrashIcon } from '../Icons.jsx';
import { newId } from '../../services/core.js';
import { PRIORITIES_MAX, PRIORITY_WEIGHTS } from '../../services/offerModel.js';

/** Edit the personal priorities offers are rated against. Ratings for a removed priority stop counting. */
export default function PrioritiesDialog({ open, ...rest }) {
  return open ? <PrioritiesForm {...rest} /> : null;
}

function PrioritiesForm({ priorities, onSave, onClose }) {
  const [list, setList] = useState(priorities.map((p) => ({ ...p })));
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  const labels = list.map((p) => p.label.trim().toLowerCase());
  const errorOf = (p, i) => {
    if (!submitted) return '';
    if (!p.label.trim()) return 'Name this priority, or remove it.';
    if (labels.indexOf(p.label.trim().toLowerCase()) !== i) return 'This priority is already listed.';
    return '';
  };
  const change = (i, key, value) => setList((l) => l.map((p, j) => (j === i ? { ...p, [key]: value } : p)));

  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    const bad = list.findIndex((p, i) => !p.label.trim() || labels.indexOf(p.label.trim().toLowerCase()) !== i);
    if (bad >= 0) {
      document.getElementById(`pr-label-${bad}`)?.focus();
      return;
    }
    setBusy(true);
    const ok = await onSave(list.map((p) => ({ ...p, label: p.label.trim() })));
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal open onClose={onClose} labelledBy="pr-title" size="max-w-lg">
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 id="pr-title" className="text-base font-semibold">Your priorities</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">What matters to you when choosing an offer, and how much. Used for every offer.</p>
        </div>
        <div className="thin-scroll min-h-0 flex-1 overflow-y-auto px-5 py-4">
          <ul className="space-y-2" aria-label="Priorities">
            {list.map((p, i) => {
              const err = errorOf(p, i);
              return (
                <li key={p.id}>
                  <div className="flex items-center gap-2">
                    <label htmlFor={`pr-label-${i}`} className="sr-only">Priority {i + 1}</label>
                    <input id={`pr-label-${i}`} value={p.label} maxLength={60} onChange={(e) => change(i, 'label', e.target.value)} className={inputClass(err)} aria-invalid={err ? true : undefined} aria-describedby={err ? `pr-err-${i}` : undefined} />
                    <label htmlFor={`pr-weight-${i}`} className="sr-only">Importance of {p.label || `priority ${i + 1}`}</label>
                    <select id={`pr-weight-${i}`} value={p.weight} onChange={(e) => change(i, 'weight', Number(e.target.value))} className={`${inputClass()} !w-32`}>
                      {PRIORITY_WEIGHTS.map((w) => <option key={w.id} value={w.id}>{w.label}</option>)}
                    </select>
                    <Button size="sm" variant="ghost" onClick={() => setList((l) => l.filter((_, j) => j !== i))} aria-label={`Remove ${p.label || `priority ${i + 1}`}`} className="hover:!text-rose-600"><TrashIcon /></Button>
                  </div>
                  {err && <p id={`pr-err-${i}`} className="mt-1 text-xs text-rose-600 dark:text-rose-400">{err}</p>}
                </li>
              );
            })}
          </ul>
          <Button size="sm" className="mt-3" icon={<PlusIcon />} disabled={list.length >= PRIORITIES_MAX}
            onClick={() => {
              setList((l) => [...l, { id: newId(), label: '', weight: 2 }]);
              setTimeout(() => document.getElementById(`pr-label-${list.length}`)?.focus(), 0);
            }}>
            Add priority
          </Button>
          {list.length >= PRIORITIES_MAX && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Up to {PRIORITIES_MAX} priorities.</p>}
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy}>Save priorities</Button>
        </div>
      </form>
    </Modal>
  );
}
