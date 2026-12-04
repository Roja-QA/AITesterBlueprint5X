import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import Modal from './Modal.jsx';
import { AlertIcon, CloseIcon } from './Icons.jsx';
import Button from './ui/Button.jsx';
import StatusBadge from './ui/StatusBadge.jsx';
import { FormField, FormSection, errorProps, inputClass } from './ui/FormField.jsx';
import { JOB_SOURCES, OUTCOMES, STATUSES } from '../constants.js';
import { nextFollowUp, sourceOption, todayISO } from '../services/jobModel.js';
import { findDuplicates, findSameCompany, validateJobForm } from '../services/jobValidation.js';
import { resumeLabel, suggestResumes } from '../services/resumeModel.js';
import { ROUND_TYPES, nextRound, roundTitle } from '../services/interviewModel.js';
import { formatDay, formatTime } from '../utils.js';

/** Statuses where an interview date is relevant. */
const INTERVIEW_STATUSES = new Set(['interview', 'offer', 'rejected']);

export const FORM_FIELDS = [
  'company', 'role', 'linkedinUrl', 'source', 'appliedVia', 'location', 'status', 'outcome',
  'savedAt', 'appliedAt', 'interviewDate', 'interviewTime', 'resume', 'resumeId', 'salary',
  'contactName', 'contactEmail', 'contactPhone', 'jobDescription', 'notes',
];
/** Only when adding: the first follow-up. Later ones are managed in the job's details. */
const ADD_FIELDS = ['followUpDate', 'followUpNotes', 'interviewRoundType'];
/** Fields whose change makes a job look like a different posting. */
const IDENTITY_FIELDS = ['company', 'role', 'linkedinUrl'];

function initialForm(job, status = 'wishlist') {
  const today = todayISO();
  if (job) {
    const f = Object.fromEntries(FORM_FIELDS.map((k) => [k, job[k] ?? '']));
    if (!f.savedAt) f.savedAt = today;
    if (!f.outcome) f.outcome = 'in_progress';
    return f;
  }
  const f = Object.fromEntries([...FORM_FIELDS, ...ADD_FIELDS].map((k) => [k, '']));
  return { ...f, status, outcome: status === 'rejected' ? 'rejected' : 'in_progress', savedAt: today, appliedAt: status === 'wishlist' ? '' : today, interviewRoundType: 'technical' };
}

/** The column a job returns to when its Rejected outcome is undone in the form. */
function statusBeforeRejection(job) {
  const history = job?.statusHistory || [];
  for (let i = history.length - 1; i >= 0; i -= 1) if (history[i].status !== 'rejected') return history[i].status;
  return 'applied';
}

/**
 * A source: one of the listed sites, or "Other" with the user's own text.
 * Stores the site name, the typed text, or "Other" when nothing is typed.
 */
function SourceField({ id, label, hint, value, onChange }) {
  const option = sourceOption(value);
  const custom = option === 'Other' && value !== 'Other' ? value : '';
  return (
    <FormField label={label} htmlFor={id} hint={hint}>
      <select id={id} value={option} onChange={(e) => onChange(e.target.value === 'Other' ? custom || 'Other' : e.target.value)} className={inputClass()}>
        <option value="">Not recorded</option>
        {JOB_SOURCES.map((s) => <option key={s} value={s}>{s}</option>)}
      </select>
      {option === 'Other' && (
        <input
          id={`${id}-other`}
          aria-label={`${label}: other source name`}
          value={custom}
          maxLength={60}
          onChange={(e) => onChange(e.target.value.trim() ? e.target.value : 'Other')}
          className={`${inputClass()} mt-2`}
          placeholder="Name it (optional), e.g. Instahyre"
          autoComplete="off"
        />
      )}
    </FormField>
  );
}

const TYPED = '__typed__';

/**
 * "Resume used": a version from the resume library (stored as `resumeId`,
 * with its label in `resume`), or a name typed by hand as before Stage 4.
 * Suggests the library resume whose target role matches the job title.
 */
function ResumeField({ resumes, resumeOptions, resumeId, resume, role, onChange }) {
  const byId = useMemo(() => new Map(resumes.map((r) => [r.id, r])), [resumes]);
  const linked = byId.get(resumeId) ?? null;
  const [typing, setTyping] = useState(() => !linked && Boolean(resume));
  const families = useMemo(() => {
    const m = new Map();
    for (const r of resumes) {
      if (!m.has(r.familyId)) m.set(r.familyId, []);
      m.get(r.familyId).push(r);
    }
    return [...m.values()].map((v) => v.sort((a, b) => b.version - a.version)).sort((a, b) => a[0].name.localeCompare(b[0].name));
  }, [resumes]);
  const suggestion = useMemo(() => suggestResumes(resumes, role)[0] ?? null, [resumes, role]);

  const typedInput = (id, label) => (
    <>
      <input id={id} aria-label={label} value={resume} onChange={(e) => onChange({ resumeId: '', resume: e.target.value })} list="resume-options" className={`${inputClass()}${label ? ' mt-2' : ''}`} placeholder="e.g. QA_Lead_Resume_v2" autoComplete="off" />
      <datalist id="resume-options">{resumeOptions.map((r) => <option key={r} value={r} />)}</datalist>
    </>
  );

  if (!resumes.length) {
    return (
      <FormField label="Resume used" htmlFor="job-resume" hint="Type the name you sent, or upload your resumes in My Resumes to pick a version here.">
        {typedInput('job-resume')}
      </FormField>
    );
  }

  const value = linked ? linked.id : typing ? TYPED : '';
  const select = (id) => {
    if (id === TYPED) {
      setTyping(true);
      onChange({ resumeId: '', resume: linked ? '' : resume });
    } else if (!id) {
      setTyping(false);
      onChange({ resumeId: '', resume: '' });
    } else {
      setTyping(false);
      onChange({ resumeId: id, resume: resumeLabel(byId.get(id)) });
    }
  };
  const staleLink = Boolean(resumeId) && !linked;
  let hint = 'The version you sent. Upload and manage files in My Resumes.';
  if (staleLink) hint = 'The linked resume was deleted from the library; its name is kept here.';
  else if (suggestion && suggestion.id !== linked?.id) hint = null;

  return (
    <FormField label="Resume used" htmlFor="job-resume" hint={hint ?? undefined}>
      <select id="job-resume" value={value} onChange={(e) => select(e.target.value)} className={inputClass()}>
        <option value="">No resume recorded</option>
        {families.map((versions) => (
          <optgroup key={versions[0].familyId} label={versions[0].name}>
            {versions.map((r, i) => <option key={r.id} value={r.id}>{resumeLabel(r)}{i === 0 ? ' (latest)' : ''}</option>)}
          </optgroup>
        ))}
        <option value={TYPED}>Not in my library: type a name</option>
      </select>
      {value === TYPED && typedInput('job-resume-text', 'Resume name')}
      {!hint && (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
          Suggested for this role: <span className="font-medium text-slate-700 dark:text-slate-200">{resumeLabel(suggestion)}</span>{' '}
          <button type="button" onClick={() => select(suggestion.id)} className="font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300">Use it</button>
        </p>
      )}
    </FormField>
  );
}

/**
 * Reusable Add/Edit job form. Mounts fresh on every open so it never shows
 * the previous job's values.
 */
export default function JobFormModal({ open, ...rest }) {
  return open ? <JobForm {...rest} /> : null;
}

function JobForm({ job, initialStatus, jobs, resumeOptions, resumes = [], onClose, onSave }) {
  const initial = useMemo(() => initialForm(job, initialStatus), [job, initialStatus]);
  const [form, setForm] = useState(initial);
  const [submitted, setSubmitted] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [duplicates, setDuplicates] = useState(null);
  const [timelineNote, setTimelineNote] = useState('');
  const firstRef = useRef(null);
  const isEdit = Boolean(job);
  const fields = isEdit ? FORM_FIELDS : [...FORM_FIELDS, ...ADD_FIELDS];
  const dirty = fields.some((k) => form[k] !== initial[k]);
  const statusOrOutcomeChanged = isEdit && (form.status !== initial.status || form.outcome !== initial.outcome);
  const rounds = job?.interviews || [];
  const upcomingRound = job ? nextRound(job) : null;
  const firstRoundDate = rounds.map((r) => r.date).filter(Boolean).sort()[0] || '';
  /**
   * When editing, interview dates belong to the rounds (managed elsewhere), so
   * the form's own interview fields aren't checked; instead the date applied
   * can't move after the first round.
   */
  const validate = (f) => {
    if (!isEdit) return validateJobForm(f);
    const errs = validateJobForm({ ...f, interviewDate: '', interviewTime: '' });
    if (!errs.appliedAt && f.status !== 'wishlist' && firstRoundDate && f.appliedAt > firstRoundDate) {
      errs.appliedAt = `Date applied can’t be after the first interview round (${formatDay(firstRoundDate)}).`;
    }
    return errs;
  };
  // Errors appear after the first save attempt, then update as you type.
  const errors = submitted ? validate(form) : {};
  const today = todayISO();
  const showInterview = !isEdit && (INTERVIEW_STATUSES.has(form.status) || Boolean(form.interviewDate || form.interviewTime));
  const followUps = job?.followUps || [];
  const next = job ? nextFollowUp(job) : null;
  const scheduledCount = followUps.filter((f) => f.status === 'scheduled').length;
  const doneCount = followUps.filter((f) => f.status === 'done').length;
  // Same company, different job: worth knowing, not a duplicate.
  const sameCompany = useMemo(() => {
    if (!form.company.trim()) return [];
    return findSameCompany(jobs, form, job?.id ?? null).filter((j) => j.role.trim().toLowerCase() !== form.role.trim().toLowerCase());
  }, [jobs, form, job]);

  useEffect(() => {
    firstRef.current?.focus();
  }, []);

  const requestClose = () => (dirty ? setConfirmDiscard(true) : onClose());

  const set = (key) => (e) => {
    const value = e.target.value;
    setConfirmDiscard(false);
    if (IDENTITY_FIELDS.includes(key)) setDuplicates(null);
    setForm((prev) => setField(prev, key, value));
  };
  const setValue = (key) => (value) => setForm((prev) => setField(prev, key, value));

  function setField(prev, key, value) {
    const updated = { ...prev, [key]: value };
    // The Rejected column and the Rejected outcome always go together.
    if (key === 'status' && value === 'rejected') updated.outcome = 'rejected';
    if (key === 'status' && value !== 'rejected' && prev.outcome === 'rejected') updated.outcome = 'in_progress';
    if (key === 'outcome' && value === 'rejected') updated.status = 'rejected';
    if (key === 'outcome' && value !== 'rejected' && prev.status === 'rejected') {
      updated.status = initial.status !== 'rejected' ? initial.status : statusBeforeRejection(job);
    }
    // Leaving Wishlist in the form pre-fills today's application date.
    if (updated.status !== 'wishlist' && !prev.appliedAt) updated.appliedAt = todayISO();
    return updated;
  }

  const save = (skipDuplicateCheck = false) => {
    setSubmitted(true);
    const errs = validate(form);
    if (Object.keys(errs).length) {
      document.getElementById(`job-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    const data = { ...form, appliedAt: form.status === 'wishlist' ? '' : form.appliedAt, appliedVia: form.status === 'wishlist' ? '' : form.appliedVia };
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
    onSave(data, changes, statusOrOutcomeChanged ? timelineNote : '');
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
            <FormField
              label="Company name"
              htmlFor="job-company"
              required
              error={errors.company}
              hint={sameCompany.length ? `You also track ${sameCompany.length === 1 ? 'another job' : `${sameCompany.length} other jobs`} here: ${sameCompany.slice(0, 2).map((j) => j.role).join(', ')}${sameCompany.length > 2 ? '…' : ''}` : undefined}
            >
              <input ref={firstRef} {...field('company')} className={inputClass(errors.company)} placeholder="e.g. Wingify" autoComplete="organization" />
            </FormField>
            <FormField label="Job title" htmlFor="job-role" required error={errors.role}>
              <input {...field('role')} className={inputClass(errors.role)} placeholder="e.g. Senior QA Engineer" />
            </FormField>
            <FormField label="Job posting URL" htmlFor="job-linkedinUrl" error={errors.linkedinUrl} className="sm:col-span-2" hint="LinkedIn or any job site. Opens from the card.">
              <input {...field('linkedinUrl')} type="url" inputMode="url" className={inputClass(errors.linkedinUrl)} placeholder="https://www.linkedin.com/jobs/view/..." />
            </FormField>
            <SourceField id="job-source" label="Found on" hint="Where you discovered the job." value={form.source} onChange={setValue('source')} />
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
            <FormField label="Outcome" htmlFor="job-outcome" required hint={form.outcome === 'no_response' ? 'Stays No Response until you change it.' : 'Rejected also moves the card to the Rejected column.'}>
              <select {...field('outcome')} className={inputClass()}>
                {OUTCOMES.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </FormField>
            {form.status !== 'wishlist' && (
              <SourceField id="job-appliedVia" label="Applied through" hint="Where you sent the application." value={form.appliedVia} onChange={setValue('appliedVia')} />
            )}
            <ResumeField
              resumes={resumes}
              resumeOptions={resumeOptions}
              resumeId={form.resumeId}
              resume={form.resume}
              role={form.role}
              onChange={(next) => { setConfirmDiscard(false); setForm((prev) => ({ ...prev, ...next })); }}
            />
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
            {isEdit ? (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 sm:col-span-2 dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-300">
                <span className="font-medium">Follow-ups: </span>
                {followUps.length
                  ? `${scheduledCount} scheduled${next ? ` (next ${formatDay(next.dueDate)})` : ''}, ${doneCount} done.`
                  : 'none yet.'}
                {' '}Add, complete or reschedule them from the job's Details panel or the Follow-up Reminders page.
              </div>
            ) : (
              <>
                <FormField label="First follow-up" htmlFor="job-followUpDate" error={errors.followUpDate} hint="When to check in. You can add more later.">
                  <input {...field('followUpDate')} type="date" className={inputClass(errors.followUpDate)} />
                </FormField>
                <FormField label="Follow-up notes" htmlFor="job-followUpNotes">
                  <input {...field('followUpNotes')} maxLength={1000} className={inputClass()} placeholder="e.g. Email the recruiter" />
                </FormField>
              </>
            )}
            {isEdit && (
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 sm:col-span-2 dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-300">
                <span className="font-medium">Interviews: </span>
                {rounds.length
                  ? `${rounds.length} round${rounds.length === 1 ? '' : 's'}${upcomingRound ? ` (next: ${roundTitle(upcomingRound)}, ${formatDay(upcomingRound.date)}${upcomingRound.time ? ` ${formatTime(upcomingRound.time)}` : ''})` : ''}.`
                  : 'none yet.'}
                {' '}Add, reschedule or update rounds from the job's Details panel or the Interview Calendar.
              </div>
            )}
            {showInterview && (
              <>
                <FormField label="First interview round" htmlFor="job-interviewRoundType" hint="Add more rounds later from the job's details.">
                  <select {...field('interviewRoundType')} className={inputClass()}>
                    {ROUND_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
                  </select>
                </FormField>
                <div className="hidden sm:block" />
                <FormField label="Interview date" htmlFor="job-interviewDate" error={errors.interviewDate} hint="Upcoming or past. A past date is saved as Completed.">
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

          <FormSection title="Recruiter">
            <FormField label="Recruiter name" htmlFor="job-contactName" hint="Or hiring manager / referral.">
              <input {...field('contactName')} className={inputClass()} placeholder="e.g. Priya Sharma" autoComplete="off" />
            </FormField>
            <FormField label="Recruiter email" htmlFor="job-contactEmail" error={errors.contactEmail}>
              <input {...field('contactEmail')} type="email" inputMode="email" className={inputClass(errors.contactEmail)} placeholder="e.g. priya@company.com" autoComplete="off" />
            </FormField>
            <FormField label="Recruiter phone" htmlFor="job-contactPhone" error={errors.contactPhone}>
              <input {...field('contactPhone')} type="tel" inputMode="tel" className={inputClass(errors.contactPhone)} placeholder="e.g. +91 98765 43210" autoComplete="off" />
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

          {statusOrOutcomeChanged && (
            <FormField label="Note for the timeline" htmlFor="job-timelineNote" className="sm:col-span-2" hint="Saved with the status or outcome change.">
              <input id="job-timelineNote" value={timelineNote} maxLength={500} onChange={(e) => setTimelineNote(e.target.value)} className={inputClass()} placeholder="e.g. Recruiter called with feedback" />
            </FormField>
          )}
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
