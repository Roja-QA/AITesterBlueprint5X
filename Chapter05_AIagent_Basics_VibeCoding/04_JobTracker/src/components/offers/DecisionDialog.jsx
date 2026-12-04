import { useState } from 'react';
import Modal from '../Modal.jsx';
import Button from '../ui/Button.jsx';
import { FormField, inputClass } from '../ui/FormField.jsx';
import { LONG_MAX, PRIORITY_WEIGHTS, PROS_MAX, RATING_LABELS, parseLines, preferenceScore } from '../../services/offerModel.js';

const WEIGHT_LABEL = Object.fromEntries(PRIORITY_WEIGHTS.map((w) => [w.id, w.label]));

/** Pros, cons, ratings against your priorities, and decision notes for one offer. */
export default function DecisionDialog({ offer, ...rest }) {
  return offer ? <DecisionForm key={offer.id} offer={offer} {...rest} /> : null;
}

function DecisionForm({ offer, priorities, onSave, onEditPriorities, onClose }) {
  const [pros, setPros] = useState(offer.decision.pros.join('\n'));
  const [cons, setCons] = useState(offer.decision.cons.join('\n'));
  const [notes, setNotes] = useState(offer.decision.notes);
  const [ratings, setRatings] = useState(offer.decision.ratings);
  const [busy, setBusy] = useState(false);
  const tooMany = parseLines(pros.split('\n')).length > PROS_MAX || parseLines(cons.split('\n')).length > PROS_MAX;
  const preview = preferenceScore({ ...offer, decision: { ...offer.decision, ratings } }, priorities);

  const rate = (id, value) => setRatings((r) => {
    const next = { ...r };
    if (value) next[id] = Number(value);
    else delete next[id];
    return next;
  });

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    const ok = await onSave({ pros, cons, notes, ratings });
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal open onClose={onClose} labelledBy="dd-title" size="max-w-2xl">
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 id="dd-title" className="text-base font-semibold">Decision notes: {offer.company}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">{offer.role}. Only you see these notes.</p>
        </div>
        <div className="thin-scroll grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto px-5 py-5 sm:grid-cols-2">
          <FormField label="Pros" htmlFor="dd-pros" hint={`One per line, up to ${PROS_MAX}.`}>
            <textarea id="dd-pros" rows={5} value={pros} onChange={(e) => setPros(e.target.value)} className={`${inputClass()} resize-y`} placeholder={'e.g. Strong automation team\nShorter commute'} />
          </FormField>
          <FormField label="Cons" htmlFor="dd-cons" hint={`One per line, up to ${PROS_MAX}.`}>
            <textarea id="dd-cons" rows={5} value={cons} onChange={(e) => setCons(e.target.value)} className={`${inputClass()} resize-y`} placeholder={'e.g. Lower variable pay\n90-day notice period'} />
          </FormField>

          <fieldset className="sm:col-span-2">
            <legend className="mb-1 flex w-full flex-wrap items-baseline justify-between gap-2 text-xs font-medium text-slate-700 dark:text-slate-300">
              <span>How this offer meets your priorities <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span></span>
              <button type="button" onClick={onEditPriorities} className="font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300">Edit priorities</button>
            </legend>
            {priorities.length ? (
              <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {priorities.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2">
                    <label htmlFor={`dd-rate-${p.id}`} className="text-sm text-slate-800 dark:text-slate-200">
                      {p.label} <span className="text-xs text-slate-500 dark:text-slate-400">· {WEIGHT_LABEL[p.weight]} importance</span>
                    </label>
                    <select id={`dd-rate-${p.id}`} value={ratings[p.id] ?? ''} onChange={(e) => rate(p.id, e.target.value)} className={`${inputClass()} !h-8 !w-40 !py-0.5 text-sm`}>
                      <option value="">Not rated</option>
                      {[5, 4, 3, 2, 1].map((n) => <option key={n} value={n}>{n} – {RATING_LABELS[n]}</option>)}
                    </select>
                  </li>
                ))}
              </ul>
            ) : <p className="text-sm text-slate-500 dark:text-slate-400">You have no priorities. Use “Edit priorities” to add what matters to you.</p>}
            <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400" aria-live="polite">
              {preview.value === null ? preview.explanation : <>Preference score: <strong className="text-slate-800 dark:text-slate-100">{preview.value}%</strong>. {preview.explanation}</>}
            </p>
          </fieldset>

          <FormField label="Decision notes" htmlFor="dd-notes" className="sm:col-span-2" hint="e.g. what you asked HR, what would change your mind.">
            <textarea id="dd-notes" rows={4} value={notes} maxLength={LONG_MAX} onChange={(e) => setNotes(e.target.value)} className={`${inputClass()} resize-y`} />
          </FormField>
          {tooMany && <p role="alert" className="text-xs text-rose-600 sm:col-span-2 dark:text-rose-400">Only the first {PROS_MAX} pros and {PROS_MAX} cons are kept.</p>}
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy}>Save notes</Button>
        </div>
      </form>
    </Modal>
  );
}
