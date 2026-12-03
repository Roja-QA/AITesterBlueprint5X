import { useEffect, useRef, useState } from 'react';
import Modal from './Modal.jsx';
import { CloseIcon } from './Icons.jsx';
import { STATUSES } from '../constants.js';
import { isValidUrl, todayISO } from '../utils.js';

const emptyForm = (status = 'wishlist') => ({
  company: '',
  role: '',
  linkedinUrl: '',
  resume: '',
  dateApplied: todayISO(),
  salary: '',
  notes: '',
  status,
});

function validate(f) {
  const errors = {};
  if (!f.company.trim()) errors.company = 'Company name is required.';
  if (!f.role.trim()) errors.role = 'Job title / role is required.';
  if (f.linkedinUrl.trim() && !isValidUrl(f.linkedinUrl.trim())) errors.linkedinUrl = 'Enter a valid URL starting with http:// or https://';
  if (!f.dateApplied) errors.dateApplied = 'Date is required.';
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

export default function JobFormModal({ open, onClose, ...rest }) {
  // The form mounts fresh on every open, so it never shows the previous job's values.
  return (
    <Modal open={open} onClose={onClose} labelledBy="job-form-title">
      {open && <JobForm onClose={onClose} {...rest} />}
    </Modal>
  );
}

function JobForm({ job, initialStatus, resumeOptions, onClose, onSave }) {
  const [form, setForm] = useState(() => (job ? { ...emptyForm(), ...job } : emptyForm(initialStatus)));
  const [submitted, setSubmitted] = useState(false);
  const firstRef = useRef(null);
  const isEdit = Boolean(job);
  // Errors only appear after the first submit attempt, then update live.
  const errors = submitted ? validate(form) : {};

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  const set = (key) => (e) => {
    const value = e.target.value;
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    setSubmitted(true);
    const errs = validate(form);
    if (Object.keys(errs).length) {
      document.getElementById(`job-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    onSave({
      ...form,
      company: form.company.trim(),
      role: form.role.trim(),
      linkedinUrl: form.linkedinUrl.trim(),
      resume: form.resume.trim(),
      salary: form.salary.trim(),
    });
  };

  const err = (k) => ({ 'aria-invalid': Boolean(errors[k]) || undefined, 'aria-describedby': errors[k] ? `job-${k}-error` : undefined });

  return (
      <form onSubmit={handleSubmit} noValidate>
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 id="job-form-title" className="text-base font-semibold">{isEdit ? 'Edit job' : 'Add job'}</h2>
          <button type="button" onClick={onClose} className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800" aria-label="Close">
            <CloseIcon />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-4 px-5 py-4 sm:grid-cols-2">
          <Field label="Company name" htmlFor="job-company" required error={errors.company}>
            <input id="job-company" ref={firstRef} className={inputCls(errors.company)} value={form.company} onChange={set('company')} placeholder="e.g. Wingify" {...err('company')} />
          </Field>
          <Field label="Job title / role" htmlFor="job-role" required error={errors.role}>
            <input id="job-role" className={inputCls(errors.role)} value={form.role} onChange={set('role')} placeholder="e.g. Senior QA Engineer" {...err('role')} />
          </Field>

          <Field label="LinkedIn job URL" htmlFor="job-linkedinUrl" error={errors.linkedinUrl} className="sm:col-span-2">
            <input id="job-linkedinUrl" type="url" inputMode="url" className={inputCls(errors.linkedinUrl)} value={form.linkedinUrl} onChange={set('linkedinUrl')} placeholder="https://www.linkedin.com/jobs/view/..." {...err('linkedinUrl')} />
          </Field>

          <Field label="Resume used" htmlFor="job-resume" hint="Pick a previous one or type a new name.">
            <input id="job-resume" list="resume-options" className={inputCls()} value={form.resume} onChange={set('resume')} placeholder="e.g. QA_Lead_Resume" autoComplete="off" />
            <datalist id="resume-options">
              {resumeOptions.map((r) => <option key={r} value={r} />)}
            </datalist>
          </Field>
          <Field label="Status" htmlFor="job-status">
            <select id="job-status" className={inputCls()} value={form.status} onChange={set('status')}>
              {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
          </Field>

          <Field label="Date applied" htmlFor="job-dateApplied" required error={errors.dateApplied}>
            <input id="job-dateApplied" type="date" className={inputCls(errors.dateApplied)} value={form.dateApplied} onChange={set('dateApplied')} {...err('dateApplied')} />
          </Field>
          <Field label="Salary range" htmlFor="job-salary">
            <input id="job-salary" className={inputCls()} value={form.salary} onChange={set('salary')} placeholder="e.g. ₹25-30 LPA or $150-180K" />
          </Field>

          <Field label="Notes" htmlFor="job-notes" className="sm:col-span-2">
            <textarea id="job-notes" rows={4} className={`${inputCls()} resize-y`} value={form.notes} onChange={set('notes')} placeholder="Recruiter name, referral, interview rounds..." />
          </Field>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <button type="button" onClick={onClose} className="rounded-md px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
            Cancel
          </button>
          <button type="submit" className="rounded-md bg-indigo-600 px-3.5 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700 focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 focus-visible:outline-none dark:focus-visible:ring-offset-slate-900">
            {isEdit ? 'Save changes' : 'Add job'}
          </button>
        </div>
      </form>
  );
}
