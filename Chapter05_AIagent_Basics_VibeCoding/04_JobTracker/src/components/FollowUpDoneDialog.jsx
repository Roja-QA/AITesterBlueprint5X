import { useState } from 'react';
import Modal from './Modal.jsx';
import Button from './ui/Button.jsx';
import { errorProps, inputClass } from './ui/FormField.jsx';
import { nextFollowUp, todayISO } from '../services/jobModel.js';
import { formatDay } from '../utils.js';

/**
 * Completes one scheduled follow-up (`followUpId`, or else the job's next one,
 * which is the one the card shows), with
 * optional notes on how it went and an optional next follow-up date.
 */
export default function FollowUpDoneDialog({ job, followUpId, onConfirm, onClose }) {
  const followUp = !job ? null : followUpId ? job.followUps.find((f) => f.id === followUpId && f.status === 'scheduled') : nextFollowUp(job);
  return followUp ? <FollowUpDoneForm job={job} followUp={followUp} onConfirm={onConfirm} onClose={onClose} /> : null;
}

function FollowUpDoneForm({ job, followUp, onConfirm, onClose }) {
  const [next, setNext] = useState('');
  const [notes, setNotes] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const today = todayISO();
  const error = submitted && next && next < today ? 'The next follow-up can’t be in the past.' : '';
  const done = job.followUps.filter((f) => f.status === 'done').length;
  const others = job.followUps.filter((f) => f.status === 'scheduled').length - 1;

  const submit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (next && next < today) {
      document.getElementById('next-followup')?.focus();
      return;
    }
    onConfirm(job, followUp.id, { notes, nextDate: next });
  };

  return (
    <Modal open onClose={onClose} labelledBy="followup-title" size="max-w-md">
      <form onSubmit={submit} noValidate>
        <div className="px-5 pt-5">
          <h2 id="followup-title" className="text-base font-semibold">Follow-up done</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {job.company} – {job.role} · was due {formatDay(followUp.dueDate)}
          </p>
          {followUp.notes && <p className="mt-1 text-sm text-slate-700 dark:text-slate-300">“{followUp.notes}”</p>}
          {(done > 0 || others > 0) && (
            <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              {[done > 0 && `${done} already done`, others > 0 && `${others} more scheduled`].filter(Boolean).join(' · ')} for this job.
            </p>
          )}
        </div>
        <div className="space-y-4 px-5 py-4">
          <div>
            <label htmlFor="followup-notes" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
              How did it go? <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
            </label>
            <textarea id="followup-notes" rows={2} maxLength={1000} value={notes} onChange={(e) => setNotes(e.target.value)} className={`${inputClass()} resize-y`} placeholder="e.g. Recruiter replied, sending the test on Monday" />
          </div>
          <div>
            <label htmlFor="next-followup" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
              Next follow-up <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
            </label>
            <input id="next-followup" type="date" min={today} value={next} onChange={(e) => setNext(e.target.value)} className={inputClass(error)} {...errorProps('next-followup', error)} />
            {error
              ? <p id="next-followup-error" className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>
              : <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Leave empty if no further follow-up is planned.</p>}
          </div>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" autoFocus>Mark done</Button>
        </div>
      </form>
    </Modal>
  );
}
