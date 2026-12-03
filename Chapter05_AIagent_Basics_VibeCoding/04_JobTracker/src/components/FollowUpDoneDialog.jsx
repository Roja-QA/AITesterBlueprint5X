import { useState } from 'react';
import Modal from './Modal.jsx';
import Button from './ui/Button.jsx';
import { errorProps, inputClass } from './ui/FormField.jsx';
import { todayISO } from '../services/jobModel.js';
import { formatDay } from '../utils.js';

/**
 * Confirms a completed follow-up and asks for the next follow-up date.
 * Saving records one follow-up with the current time.
 */
export default function FollowUpDoneDialog({ job, onConfirm, onClose }) {
  return job ? <FollowUpDoneForm job={job} onConfirm={onConfirm} onClose={onClose} /> : null;
}

function FollowUpDoneForm({ job, onConfirm, onClose }) {
  const [next, setNext] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const today = todayISO();
  const error = submitted && next && next < today ? 'The next follow-up can’t be in the past.' : '';
  const done = (job.followUpLog || []).length;

  const submit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    if (next && next < today) {
      document.getElementById('next-followup')?.focus();
      return;
    }
    onConfirm(job, next);
  };

  return (
    <Modal open onClose={onClose} labelledBy="followup-title" size="max-w-md">
      <form onSubmit={submit} noValidate>
        <div className="px-5 pt-5">
          <h2 id="followup-title" className="text-base font-semibold">Follow-up done</h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            {job.company} – {job.role}
            {job.followUpDate && <> · was due {formatDay(job.followUpDate)}</>}
          </p>
          {done > 0 && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{done} follow-up{done === 1 ? '' : 's'} already recorded for this job.</p>}
        </div>
        <div className="px-5 py-4">
          <label htmlFor="next-followup" className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-200">
            Next follow-up <span className="font-normal text-slate-500 dark:text-slate-400">(optional)</span>
          </label>
          <input id="next-followup" type="date" min={today} value={next} onChange={(e) => setNext(e.target.value)} className={inputClass(error)} {...errorProps('next-followup', error)} />
          {error
            ? <p id="next-followup-error" className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>
            : <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Leave empty if no further follow-up is planned.</p>}
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" autoFocus>Mark done</Button>
        </div>
      </form>
    </Modal>
  );
}
