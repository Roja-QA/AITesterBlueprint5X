import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Modal from './Modal.jsx';
import { AlertIcon, CloseIcon } from './Icons.jsx';
import Button from './ui/Button.jsx';
import StatusBadge from './ui/StatusBadge.jsx';
import { FormField, FormSection, errorProps, inputClass } from './ui/FormField.jsx';
import { STATUSES } from '../constants.js';
import { JOB_SOURCES, toLocalDate, todayISO } from '../services/jobModel.js';
import { findDuplicates, validateJobForm } from '../services/jobValidation.js';
import { formatDay, formatTime } from '../utils.js';

/** Statuses where an interview date is relevant. */
const INTERVIEW_STATUSES = new Set(['interview', 'offer', 'rejected']);

export const FORM_FIELDS = [
  'company', 'role', 'linkedinUrl', 'source', 'location', 'status',
  'savedAt', 'appliedAt', 'followUpDate', 'interviewDate', 'interviewTime', 'resume', 'salary',
  'contactName', 'contactEmail', 'jobDescription', 'notes',
];
/** Fields whose change makes a job look like a different posting. */
const IDENTITY_FIELDS = ['company', 'role', 'linkedinUrl'];

function initialForm(job, status = 'wishlist') {
  const today = todayISO();
  if (job) {
    const f = Object.fromEntries(FORM_FIELDS.map((k) => [k, job[k] ?? '']));
    if (!f.savedAt) f.savedAt = today;
    return f;
  }
  const f = Object.fromEntries(FORM_FIELDS.map((k) => [k, '']));
  return { ...f, status, savedAt: today, appliedAt: status === 'wishlist' ? '' : today };
}

/**
 * Reusable Add/Edit job form. Mounts fresh on every open so it never shows
 * the previous job's values.
 */
export default function JobFormModal({ open, ...rest }) {
  return open ? <JobForm {...rest} /> : null;
}

function JobForm({ job, initialStatus, jobs, resumeOptions, onClose, onSave }) {
  const initial = useMemo(() => initialForm(job, initialStatus), [job, initialStatus]);
  const [form, setForm] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [duplicates, setDuplicates] = useState(null);
  const firstRef = useRef(null);
  const isEdit = Boolean(job);
  const dirty = FORM_FIELDS.some((k) => form[k] !== initial[k]);
  // Errors appear after the first save attempt, then update as you type.
  const errors = submitted ? validateJobForm(form) : {};
  const today = todayISO();
  const showInterview = INTERVIEW_STATUSES.has(form.status) || Boolean(form.interviewDate || form.interviewTime);
  const followUpLog = job?.followUpLog || [];
  const lastFollowUp = followUpLog.length ? followUpLog[followUpLog.length - 1].doneAt : '';

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  const requestClose = () => (dirty ? setConfirmDiscard(true) : onClose());

  const set = (key) => (e) => {
    const value = e.target.value;
    setConfirmDiscard(false);
    if (IDENTITY_FIELDS.includes(key)) setDuplicates(null);
    setForm((prev) => {
      const next = { ...prev, [key]: value };
      // Leaving Wishlist in the form pre-fills today's application date.
      if (key === 'status' && value !== 'wishlist' && !prev.appliedAt) next.appliedAt = todayISO();
      return next;
    });
  };

  const save = (skipDuplicateCheck = false) => {
    setSubmitted(true);
    const errs = validateJobForm(form);
    if (Object.keys(errs).length) {
      document.getElementById(`job-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    const data = { ...form, appliedAt: form.status === 'wishlist' ? '' : form.appliedAt };
    const identityChanged = !isEdit || IDENTITY_FIELDS.some((k) => data[k].trim() !== String(initial[k]).trim());
    if (!skipDuplicateCheck && identityChanged) {
      const found = findDuplicates(jobs, data, job?.id ?? null);
      if (found.length) {
        setDuplicates(found);
        return;
      }
    }
    // Only edited fields are sent, so edits made meanwhile in another tab to other fields survive.
    const changes = Object.fromEntries(FORM_FIELDS.filter((k) => data[k] !== initial[k]).map((k) => [k, data[k]]));
    onSave(data, changes);
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    save(false);
  };

  const field = (id) => ({ id: `job-${id}`, value: form[id], onChange: set(id), ...errorProps(`job-${id}`, errors[id]) });

  return (
    <Modal open onClose={requestClose} labelledBy="job-form-title" size="max-w-2xl">
      <form onSubmit={handleSubmit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 id="job-form-title" className="text-base font-semibold">{isEdit ? 'Edit job' : 'Add job'}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Fields marked <span className="text-rose-500">*</span> are required.</p>
          </div>
          <button type="button" onClick={requestClose} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800" aria-label="Close">
            <CloseIcon />
          </button>
        </div>

        <div className="thin-scroll min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <FormSection title="Job">
            <FormField label="Company name" htmlFor="job-company" required error={errors.company}>
              <input ref={firstRef} {...field('company')} className={inputClass(errors.company)} placeholder="e.g. Wingify" autoComplete="organization" />
            </FormField>
            <FormField label="Job title" htmlFor="job-role" required error={errors.role}>
              <input {...field('role')} className={inputClass(errors.role)} placeholder="e.g. Senior QA Engineer" />
            </FormField>
            <FormField label="Job posting URL" htmlFor="job-linkedinUrl" error={errors.linkedinUrl} className="sm:col-span-2" hint="LinkedIn or any job site. Opens from the card.">
              <input {...field('linkedinUrl')} type="url" inputMode="url" className={inputClass(errors.linkedinUrl)} placeholder="https://www.linkedin.com/jobs/view/..." />
            </FormField>
            <FormField label="Source" htmlFor="job-source" hint="Where you found it. Pick one or type your own.">
              <input {...field('source')} list="source-options" className={inputClass()} placeholder="e.g. LinkedIn" autoComplete="off" />
              <datalist id="source-options">{JOB_SOURCES.map((s) => <option key={s} value={s} />)}</datalist>
            </FormField>
            <FormField label="Location" htmlFor="job-location">
              <input {...field('location')} className={inputClass()} placeholder="e.g. Bengaluru · Hybrid" />
            </FormField>
          </FormSection>

          <FormSection title="Application">
            <FormField label="Status" htmlFor="job-status" required>
              <select {...field('status')} className={inputClass()}>
                {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </FormField>
            <FormField label="Resume used" htmlFor="job-resume" hint={resumeOptions.length ? 'Pick a previous one or type a new name.' : 'Type the file or version name you sent.'}>
              <input {...field('resume')} list="resume-options" className={inputClass()} placeholder="e.g. QA_Lead_Resume_v2" autoComplete="off" />
              <datalist id="resume-options">{resumeOptions.map((r) => <option key={r} value={r} />)}</datalist>
            </FormField>
            <FormField label="Date saved" htmlFor="job-savedAt" required error={errors.savedAt}>
              <input {...field('savedAt')} type="date" max={today} className={inputClass(errors.savedAt)} />
            </FormField>
            {form.status === 'wishlist' ? (
              <div className="flex items-end pb-2 text-xs text-slate-500 dark:text-slate-400">Date applied is set when the job leaves Wishlist.</div>
            ) : (
              <FormField label="Date applied" htmlFor="job-appliedAt" required error={errors.appliedAt}>
                <input {...field('appliedAt')} type="date" max={today} className={inputClass(errors.appliedAt)} />
              </FormField>
            )}
            <FormField
              label="Next follow-up"
              htmlFor="job-followUpDate"
              error={errors.followUpDate}
              hint={followUpLog.length
                ? `${followUpLog.length} follow-up${followUpLog.length === 1 ? '' : 's'} done, last on ${formatDay(toLocalDate(lastFollowUp))}. Use “Done” on the card to record one.`
                : 'When to check in. Use “Done” on the card when you have followed up.'}
            >
              <input {...field('followUpDate')} type="date" className={inputClass(errors.followUpDate)} />
            </FormField>
            {showInterview && (
              <>
                <FormField label="Interview date" htmlFor="job-interviewDate" error={errors.interviewDate} hint="Upcoming or past. Counts as attended once the date (and time) has passed.">
                  <input {...field('interviewDate')} type="date" className={inputClass(errors.interviewDate)} />
                </FormField>
                <FormField label="Interview time" htmlFor="job-interviewTime" error={errors.interviewTime} hint={form.interviewTime && !errors.interviewTime ? formatTime(form.interviewTime) : 'Your local time.'}>
                  <input {...field('interviewTime')} type="time" className={inputClass(errors.interviewTime)} />
                </FormField>
              </>
            )}
            <FormField label="Salary range" htmlFor="job-salary">
              <input {...field('salary')} className={inputClass()} placeholder="e.g. ₹25-30 LPA or $150-180K" />
            </FormField>
          </FormSection>

          <FormSection title="Contact">
            <FormField label="Contact name" htmlFor="job-contactName" hint="Recruiter, hiring manager or referral.">
              <input {...field('contactName')} className={inputClass()} placeholder="e.g. Priya Sharma" autoComplete="off" />
            </FormField>
            <FormField label="Contact email" htmlFor="job-contactEmail" error={errors.contactEmail}>
              <input {...field('contactEmail')} type="email" inputMode="email" className={inputClass(errors.contactEmail)} placeholder="e.g. priya@company.com" autoComplete="off" />
            </FormField>
          </FormSection>

          <FormSection title="Details">
            <FormField label="Job description" htmlFor="job-jobDescription" className="sm:col-span-2" hint="Paste the posting text. Used later by the Job Match Analyzer.">
              <textarea {...field('jobDescription')} rows={5} className={`${inputClass()} resize-y`} placeholder="Responsibilities, required skills, experience..." />
            </FormField>
            <FormField label="Notes" htmlFor="job-notes" className="sm:col-span-2">
              <textarea {...field('notes')} rows={3} className={`${inputClass()} resize-y`} placeholder="Referral details, interview rounds, anything to remember..." />
            </FormField>
          </FormSection>
        </div>

        {duplicates && (
          <div role="alert" className="shrink-0 border-t border-amber-200 bg-amber-50 px-5 py-3 text-sm text-amber-900 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200">
            <p className="flex items-center gap-2 font-semibold"><AlertIcon /> This looks like a job you already track</p>
            <ul className="mt-1.5 space-y-1">
              {duplicates.slice(0, 3).map(({ job: d, reason }) => (
                <li key={d.id} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-medium">{d.company} – {d.role}</span>
                  <StatusBadge status={d.status} />
                  <span className="text-xs opacity-80">
                    {reason === 'url' ? 'same posting URL' : 'same company and job title'} · saved {formatDay(d.savedAt)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          {/* Distinct keys stop React reusing a clicked button as the submit button mid-click. */}
          {confirmDiscard ? (
            <Fragment key="discard-prompt">
              <span role="alert" className="mr-auto text-sm text-amber-700 dark:text-amber-400">Discard unsaved changes?</span>
              <Button key="keep" onClick={() => setConfirmDiscard(false)}>Keep editing</Button>
              <Button key="discard" variant="danger" autoFocus onClick={onClose}>Discard</Button>
            </Fragment>
          ) : duplicates ? (
            <Fragment key="duplicate-prompt">
              <Button key="back" onClick={() => { setDuplicates(null); document.getElementById('job-company')?.focus(); }}>Go back and edit</Button>
              <Button key="anyway" variant="primary" autoFocus onClick={() => save(true)}>Save anyway</Button>
            </Fragment>
          ) : (
            <Fragment key="form-actions">
              <Button key="cancel" onClick={requestClose}>Cancel</Button>
              <Button key="submit" type="submit" variant="primary">{isEdit ? 'Save changes' : 'Add job'}</Button>
            </Fragment>
          )}
        </div>
      </form>
    </Modal>
  );
}
