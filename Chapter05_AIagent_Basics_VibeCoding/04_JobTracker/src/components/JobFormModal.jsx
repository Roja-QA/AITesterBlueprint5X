import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Modal from './Modal.jsx';
import { CloseIcon } from './Icons.jsx';
import { STATUSES } from '../constants.js';
import { isValidUrl } from '../utils.js';
import { JOB_SOURCES, todayISO } from '../services/jobModel.js';

const FIELDS = ['company', 'role', 'linkedinUrl', 'source', 'location', 'resume', 'salary', 'jobDescription', 'notes', 'status', 'savedAt', 'appliedAt'];

function initialForm(job, status = 'wishlist') {
  const today = todayISO();
  if (job) {
    const f = Object.fromEntries(FIELDS.map((k) => [k, job[k] ?? '']));
    if (!f.savedAt) f.savedAt = today;
    return f;
  }
  return {
    company: '', role: '', linkedinUrl: '', source: '', location: '', resume: '', salary: '',
    jobDescription: '', notes: '', status,
    savedAt: today,
    appliedAt: status === 'wishlist' ? '' : today,
  };
}

function validate(f) {
  const errors = {};
  const today = todayISO();
  if (!f.company.trim()) errors.company = 'Company name is required.';
  if (!f.role.trim()) errors.role = 'Job title / role is required.';
  if (f.linkedinUrl.trim() && !isValidUrl(f.linkedinUrl.trim())) errors.linkedinUrl = 'Enter a valid URL starting with http:// or https://';
  if (!f.savedAt) errors.savedAt = 'Date saved is required.';
  else if (f.savedAt > today) errors.savedAt = 'Date saved cannot be in the future.';
  if (f.status !== 'wishlist') {
    if (!f.appliedAt) errors.appliedAt = 'Date applied is required once a job leaves Wishlist.';
    else if (f.appliedAt > today) errors.appliedAt = 'Date applied cannot be in the future.';
  }
  return errors;
}

const inputCls = (err) =>
  `w-full rounded-md border bg-white px-3 py-2 text-sm shadow-sm outline-none transition placeholder:text-slate-400
   focus:ring-2 dark:bg-slate-950 dark:placeholder:text-slate-500
   ${err ? 'border-rose-400 focus:ring-rose-500/30 dark:border-rose-500/70' : 'border-slate-300 focus:border-indigo-500 focus:ring-indigo-500/20 dark:border-slate-700'}`;

function Field({ label, htmlFor, required, error, hint, children, className = '' }) {
  return (
    <div className={className}>
      <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
        {label} {required && <span className="text-rose-500">*</span>}
      </label>
      {children}
      {error ? (
        <p id={`${htmlFor}-error`} className="mt-1 text-xs text-rose-600 dark:text-rose-400">{error}</p>
      ) : hint ? (
        <p className="mt-1 text-xs text-slate-400">{hint}</p>
      ) : null}
    </div>
  );
}

/** Add/edit job form. It mounts fresh on every open, so it never shows the previous job's values. */
export default function JobFormModal({ open, ...rest }) {
  return open ? <JobForm {...rest} /> : null;
}

function JobForm({ job, initialStatus, resumeOptions, onClose, onSave }) {
  const initial = useMemo(() => initialForm(job, initialStatus), [job, initialStatus]);
  const [form, setForm] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const firstRef = useRef(null);
  const isEdit = Boolean(job);
  const dirty = FIELDS.some((k) => form[k] !== initial[k]);
  // Errors only appear after the first submit attempt, then update live.
  const errors = submitted ? validate(form) : {};

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  const requestClose = () => (dirty ? setConfirmDiscard(true) : onClose());

  const set = (key) => (e) => {
    const value = e.target.value;
    setConfirmDiscard(false);
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      // Leaving Wishlist in the form pre-fills today's application date.
      if (key === 'status' && value !== 'wishlist' && !prev.appliedAt) next.appliedAt = todayISO();
      return next;
    });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    const errs = validate(form);
    if (Object.keys(errs).length) {
      document.getElementById(`job-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    const data = { ...form, appliedAt: form.status === 'wishlist' ? '' : form.appliedAt };
    // Only edited fields are sent, so edits made meanwhile in another tab to other fields survive.
    const changes = Object.fromEntries(FIELDS.filter((k) => data[k] !== initial[k]).map((k) => [k, data[k]]));
    onSave(data, changes);
  };

  const err = (k) => ({ 'aria-invalid': Boolean(errors[k]) || undefined, 'aria-describedby': errors[k] ? `job-${k}-error` : undefined });
  const today = todayISO();

  return (
    <Modal open onClose={requestClose} labelledBy="job-form-title" size="max-w-2xl">
      <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 id="job-form-title" className="text-base font-semibold">{isEdit ? 'Edit job' : 'Add job'}</h2>
          <button type="button" onClick={requestClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800" aria-label="Close">
            <CloseIcon />
          </button>
        </div>

        <div className="thin-scroll grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto px-5 py-4 sm:grid-cols-2">
          <Field label="Company name" htmlFor="job-company" required error={errors.company}>
            <input id="job-company" ref={firstRef} className={inputCls(errors.company)} value={form.company} onChange={set('company')} placeholder="e.g. Wingify" {...err('company')} />
          </Field>
          <Field label="Job title / role" htmlFor="job-role" required error={errors.role}>
            <input id="job-role" className={inputCls(errors.role)} value={form.role} onChange={set('role')} placeholder="e.g. Senior QA Engineer" {...err('role')} />
          </Field>

          <Field label="LinkedIn job URL" htmlFor="job-linkedinUrl" error={errors.linkedinUrl} className="sm:col-span-2">
            <input id="job-linkedinUrl" type="url" inputMode="url" className={inputCls(errors.linkedinUrl)} value={form.linkedinUrl} onChange={set('linkedinUrl')} placeholder="https://www.linkedin.com/jobs/view/..." {...err('linkedinUrl')} />
          </Field>

          <Field label="Job source" htmlFor="job-source" hint="Where you found it. Pick one or type your own.">
            <input id="job-source" list="source-options" className={inputCls()} value={form.source} onChange={set('source')} placeholder="e.g. LinkedIn" autoComplete="off" />
            <datalist id="source-options">
              {JOB_SOURCES.map((s) => <option key={s} value={s} />)}
            </datalist>
          </Field>
          <Field label="Location" htmlFor="job-location">
            <input id="job-location" className={inputCls()} value={form.location} onChange={set('location')} placeholder="e.g. Bengaluru · Hybrid" />
          </Field>

          <Field label="Status" htmlFor="job-status">
            <select id="job-status" className={inputCls()} value={form.status} onChange={set('status')}>
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </Field>
          <Field label="Resume used" htmlFor="job-resume" hint="Pick a previous one or type a new name.">
            <input id="job-resume" list="resume-options" className={inputCls()} value={form.resume} onChange={set('resume')} placeholder="e.g. QA_Lead_Resume" autoComplete="off" />
            <datalist id="resume-options">
              {resumeOptions.map((r) => <option key={r} value={r} />)}
            </datalist>
          </Field>

          <Field label="Date saved" htmlFor="job-savedAt" required error={errors.savedAt}>
            <input id="job-savedAt" type="date" max={today} className={inputCls(errors.savedAt)} value={form.savedAt} onChange={set('savedAt')} {...err('savedAt')} />
          </Field>
          {form.status === 'wishlist' ? (
            <div className="flex items-end pb-2 text-xs text-slate-400">Date applied is set when the job leaves Wishlist.</div>
          ) : (
            <Field label="Date applied" htmlFor="job-appliedAt" required error={errors.appliedAt}>
              <input id="job-appliedAt" type="date" max={today} className={inputCls(errors.appliedAt)} value={form.appliedAt} onChange={set('appliedAt')} {...err('appliedAt')} />
            </Field>
          )}

          <Field label="Salary range" htmlFor="job-salary">
            <input id="job-salary" className={inputCls()} value={form.salary} onChange={set('salary')} placeholder="e.g. ₹25-30 LPA or $150-180K" />
          </Field>
          <div className="hidden sm:block" />

          <Field label="Job description" htmlFor="job-jobDescription" className="sm:col-span-2" hint="Paste the posting text. Used later for resume matching.">
            <textarea id="job-jobDescription" rows={6} className={`${inputCls()} resize-y`} value={form.jobDescription} onChange={set('jobDescription')} placeholder="Responsibilities, required skills, experience..." />
          </Field>

          <Field label="Notes" htmlFor="job-notes" className="sm:col-span-2">
            <textarea id="job-notes" rows={3} className={`${inputCls()} resize-y`} value={form.notes} onChange={set('notes')} placeholder="Recruiter name, referral, anything to remember..." />
          </Field>
        </div>

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          {/* Distinct keys stop React reusing the clicked "Keep editing" button as the
              submit button mid-click, which would submit the form. */}
          {confirmDiscard ? (
            <Fragment key="discard-prompt">
              <span role="alert" className="mr-auto text-sm text-amber-700 dark:text-amber-400">Discard unsaved changes?</span>
              <button type="button" onClick={() => setConfirmDiscard(false)} className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
                Keep editing
              </button>
              <button type="button" autoFocus onClick={onClose} className="rounded-md bg-rose-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-rose-700">
                Discard
              </button>
            </Fragment>
          ) : (
            <Fragment key="form-actions">
              <button type="button" onClick={requestClose} className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
                Cancel
              </button>
              <button type="submit" className="rounded-md bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:outline-none dark:focus-visible:ring-offset-slate-900">
                {isEdit ? 'Save changes' : 'Add job'}
              </button>
            </Fragment>
          )}
        </div>
      </form>
    </Modal>
  );
}
