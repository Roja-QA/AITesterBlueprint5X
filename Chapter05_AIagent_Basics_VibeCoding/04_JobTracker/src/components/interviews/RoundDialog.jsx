import { Fragment, useMemo, useState } from 'react';
import Modal from '../Modal.jsx';
import Button from '../ui/Button.jsx';
import Segmented from '../ui/Segmented.jsx';
import Tag from '../ui/Tag.jsx';
import { FormField, errorProps, inputClass } from '../ui/FormField.jsx';
import { CloseIcon, PlusIcon, TrashIcon } from '../Icons.jsx';
import {
  INTERVIEW_MODES, INTERVIEW_STATUSES, INTERVIEW_STATUS_BY_ID, NAME_MAX, PREP_MAX, ROUND_TYPES, TEXT_MAX,
  addRound, roundTitle, roundWhen, saveRoundPrep, updateRound, validateRound,
} from '../../services/interviewModel.js';
import { QUESTION_CATEGORIES } from '../../services/questionModel.js';
import { newId, toLocalDate, updateJob } from '../../services/jobModel.js';
import { formatDay, formatTime } from '../../utils.js';

const DETAIL_FIELDS = ['type', 'name', 'date', 'time', 'mode', 'meetingUrl', 'interviewerName', 'interviewerContact', 'status', 'notes'];
const MOVABLE = new Set(['wishlist', 'applied', 'followup']);
const when = (iso) => `${formatDay(toLocalDate(iso))}, ${formatTime(new Date(iso))}`;

function initialDetails(round) {
  if (round) return Object.fromEntries(DETAIL_FIELDS.map((k) => [k, round[k] ?? '']));
  return { type: 'technical', name: '', date: '', time: '', mode: 'online', meetingUrl: '', interviewerName: '', interviewerContact: '', status: 'not_scheduled', notes: '' };
}

function initialPrep(round) {
  const p = round?.prep || {};
  return {
    questions: (p.questions || []).map((q) => ({ ...q })),
    topics: p.topics || '',
    feedback: p.feedback || '',
    personalNotes: p.personalNotes || '',
  };
}

/**
 * Add or edit one interview round of an application.
 * Details: kind of round, date and time, mode, meeting link, interviewer,
 * status, notes. Changing the date of a scheduled round keeps the old date
 * (with a reason) in its history. Preparation: questions asked and answers,
 * topics to improve, interviewer feedback and personal notes.
 */
export default function RoundDialog({ target, ...rest }) {
  return target ? <RoundForm key={`${target.job.id}:${target.round?.id ?? 'new'}`} job={target.job} round={target.round} initialTab={target.tab} {...rest} /> : null;
}

function RoundForm({ job, round, initialTab = 'details', onApply, onDelete, onAddToBank, onClose }) {
  const isNew = !round;
  const startDetails = useMemo(() => initialDetails(round), [round]);
  const startPrep = useMemo(() => initialPrep(round), [round]);
  const [tab, setTab] = useState(isNew ? 'details' : initialTab);
  const [form, setForm] = useState(startDetails);
  const [prep, setPrep] = useState(startPrep);
  const [reason, setReason] = useState('');
  const [moveToInterview, setMoveToInterview] = useState(isNew && (job.status === 'applied' || job.status === 'followup'));
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [bankFor, setBankFor] = useState(null); // question id whose "add to bank" picker is open
  const [bankCategory, setBankCategory] = useState(QUESTION_CATEGORIES[0]);
  const [banked, setBanked] = useState(() => new Set());

  const detailsDirty = DETAIL_FIELDS.some((k) => form[k] !== startDetails[k]) || Boolean(reason.trim());
  const prepDirty = JSON.stringify(prep) !== JSON.stringify(startPrep);
  const dirty = detailsDirty || (!isNew && prepDirty);
  const dateChanged = !isNew && Boolean(round.date) && (form.date !== round.date || form.time !== round.time);
  const errors = submitted ? validateRound({ ...form, reason }, { job }) : {};
  const title = isNew ? 'Add interview round' : roundTitle(round);

  const requestClose = () => (dirty ? setConfirmDiscard(true) : onClose());

  const set = (key) => (e) => {
    const value = e.target.value;
    setConfirmDiscard(false);
    setForm((f) => {
      const next = { ...f, [key]: value };
      // A date makes a Not Scheduled round Scheduled; clearing it makes it Not Scheduled.
      if (key === 'date' && value && f.status === 'not_scheduled') next.status = 'scheduled';
      if (key === 'date' && !value) { next.status = 'not_scheduled'; next.time = ''; }
      if (key === 'status' && value === 'not_scheduled') { next.date = ''; next.time = ''; }
      return next;
    });
  };
  const field = (id) => ({ id: `round-${id}`, value: form[id], onChange: set(id), ...errorProps(`round-${id}`, errors[id]) });

  const saveDetails = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    const errs = validateRound({ ...form, reason }, { job });
    if (Object.keys(errs).length) {
      document.getElementById(`round-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    if (!isNew && !detailsDirty) { onClose(); return; }
    setBusy(true);
    const label = roundTitle(form);
    const ok = isNew
      ? await onApply(job.id, (j, now) => addRound(moveToInterview && MOVABLE.has(j.status) ? updateJob(j, { status: 'interview' }, now) : j, form, now),
        `${label} added for ${job.company}${moveToInterview ? '; moved to Interview' : ''}`)
      : await onApply(job.id, (j, now) => updateRound(j, round.id, form, now, { reason }), dateChanged ? `${label} rescheduled` : `${label} saved`);
    setBusy(false);
    if (!ok) return;
    // Unsaved preparation notes on the other tab: stay open there instead of losing them.
    if (!isNew && prepDirty) { setReason(''); setSubmitted(false); setTab('prep'); } else onClose();
  };

  const savePrep = async (e) => {
    e.preventDefault();
    if (!prepDirty) { onClose(); return; }
    setBusy(true);
    const ok = await onApply(job.id, (j, now) => saveRoundPrep(j, round.id, prep, now), 'Preparation notes saved');
    setBusy(false);
    if (!ok) return;
    if (detailsDirty) setTab('details'); else onClose();
  };

  const setQuestion = (id, key, value) => setPrep((p) => ({ ...p, questions: p.questions.map((q) => (q.id === id ? { ...q, [key]: value } : q)) }));
  const addToBank = async (q) => {
    const source = `${job.company} – ${roundTitle(round)}${round.date ? `, ${formatDay(round.date)}` : ''}`;
    if (await onAddToBank({ category: bankCategory, question: q.question, answer: q.answer, source })) {
      setBanked((s) => new Set(s).add(q.id));
      setBankFor(null);
    }
  };

  const history = !isNew ? [
    ...round.reschedules.map((r) => ({ at: r.at, text: r.toDate ? `Moved from ${roundWhen(r.fromDate, r.fromTime)} to ${roundWhen(r.toDate, r.toTime)}` : `Date removed (was ${roundWhen(r.fromDate, r.fromTime)})`, note: r.reason })),
    ...round.history.map((h, i) => ({ at: h.at, text: i === 0 ? `Added as ${INTERVIEW_STATUS_BY_ID[h.status].label}` : `Status set to ${INTERVIEW_STATUS_BY_ID[h.status].label}`, migrated: h.migrated })),
  ].sort((a, b) => b.at.localeCompare(a.at)) : [];

  return (
    <Modal open onClose={requestClose} labelledBy="round-title" size="max-w-2xl">
      <div className="flex shrink-0 items-start gap-3 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
        <div className="min-w-0 flex-1">
          <h2 id="round-title" className="truncate text-base font-semibold">{title}</h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{job.company} – {job.role}</p>
          {!isNew && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              <Tag tone={INTERVIEW_STATUS_BY_ID[round.status].tone}>{INTERVIEW_STATUS_BY_ID[round.status].label}</Tag>
              <Tag>{roundWhen(round.date, round.time)}</Tag>
            </div>
          )}
        </div>
        <button type="button" onClick={requestClose} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800" aria-label="Close">
          <CloseIcon />
        </button>
      </div>
      {!isNew && (
        <div className="shrink-0 border-b border-slate-200 px-5 py-2 dark:border-slate-800">
          <Segmented label="Section" size="sm" value={tab} onChange={setTab} options={[{ id: 'details', label: 'Details & schedule' }, { id: 'prep', label: 'Preparation & feedback' }]} />
        </div>
      )}

      {tab === 'details' ? (
        <form onSubmit={saveDetails} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="thin-scroll grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto px-5 py-5 sm:grid-cols-2">
            <FormField label="Round" htmlFor="round-type" required error={errors.type}>
              <select {...field('type')} className={inputClass(errors.type)}>
                {ROUND_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
              </select>
            </FormField>
            <FormField label="Round name" htmlFor="round-name" required={form.type === 'custom'} error={errors.name} hint="e.g. Technical screening, Automation coding.">
              <input {...field('name')} maxLength={NAME_MAX} className={inputClass(errors.name)} placeholder={ROUND_TYPES.find((t) => t.id === form.type)?.label} autoComplete="off" />
            </FormField>
            <FormField label="Date" htmlFor="round-date" required={form.status !== 'not_scheduled'} error={errors.date} hint="Leave empty while it isn’t scheduled yet.">
              <input {...field('date')} type="date" className={inputClass(errors.date)} />
            </FormField>
            <FormField label="Time" htmlFor="round-time" error={errors.time} hint={form.time && !errors.time ? formatTime(form.time) : 'Your local time.'}>
              <input {...field('time')} type="time" disabled={!form.date} className={inputClass(errors.time)} />
            </FormField>
            {dateChanged && (
              <FormField label="Reason for rescheduling" htmlFor="round-reason" error={errors.reason} className="sm:col-span-2" hint={`The previous date (${roundWhen(round.date, round.time)}) is kept in this round’s history.`}>
                <input id="round-reason" value={reason} maxLength={500} onChange={(e) => setReason(e.target.value)} className={inputClass(errors.reason)} placeholder="e.g. Interviewer unavailable" />
              </FormField>
            )}
            <FormField label="Status" htmlFor="round-status" required error={errors.status} className="sm:col-span-2">
              <select {...field('status')} className={inputClass(errors.status)}>
                {INTERVIEW_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
              </select>
            </FormField>
            <FormField label="Mode" htmlFor="round-mode" error={errors.mode}>
              <select {...field('mode')} className={inputClass(errors.mode)}>
                <option value="">Not set</option>
                {INTERVIEW_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </FormField>
            <FormField label="Meeting link" htmlFor="round-meetingUrl" error={errors.meetingUrl} hint={form.mode === 'in_person' ? 'For in-person rounds, put the address in the notes.' : undefined}>
              <input {...field('meetingUrl')} type="url" inputMode="url" className={inputClass(errors.meetingUrl)} placeholder="https://meet.google.com/…" />
            </FormField>
            <FormField label="Interviewer name" htmlFor="round-interviewerName" error={errors.interviewerName}>
              <input {...field('interviewerName')} maxLength={NAME_MAX} className={inputClass(errors.interviewerName)} placeholder="e.g. Rahul Mehta" autoComplete="off" />
            </FormField>
            <FormField label="Interviewer contact" htmlFor="round-interviewerContact" error={errors.interviewerContact} hint="Email or phone.">
              <input {...field('interviewerContact')} className={inputClass(errors.interviewerContact)} placeholder="e.g. rahul@company.com" autoComplete="off" />
            </FormField>
            <FormField label="Notes" htmlFor="round-notes" error={errors.notes} className="sm:col-span-2">
              <textarea {...field('notes')} rows={3} maxLength={TEXT_MAX} className={`${inputClass(errors.notes)} resize-y`} placeholder="Agenda, address, what to bring…" />
            </FormField>
            {isNew && MOVABLE.has(job.status) && (
              <label className="flex items-center gap-2 text-sm text-slate-700 sm:col-span-2 dark:text-slate-300">
                <input type="checkbox" checked={moveToInterview} onChange={(e) => setMoveToInterview(e.target.checked)} className="h-4 w-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500" />
                Move this application to the Interview column
              </label>
            )}
            {history.length > 0 && (
              <section className="sm:col-span-2" aria-labelledby="round-history">
                <h3 id="round-history" className="mb-2 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-400">History</h3>
                <ol className="space-y-1.5 text-sm">
                  {history.map((h, i) => (
                    <li key={`${h.at}-${i}`} className="text-slate-700 dark:text-slate-300">
                      {h.text}{h.note && <span className="text-slate-500 dark:text-slate-400"> – {h.note}</span>}
                      <span className="block text-xs text-slate-500 dark:text-slate-400">{h.migrated ? 'from earlier records' : when(h.at)}</span>
                    </li>
                  ))}
                </ol>
              </section>
            )}
          </div>
          <Footer
            confirmDiscard={confirmDiscard}
            onKeep={() => setConfirmDiscard(false)}
            onDiscard={onClose}
            left={!isNew && <Button variant="ghost" icon={<TrashIcon width={14} height={14} />} onClick={() => onDelete(job, round)} className="mr-auto hover:!text-rose-600">Remove round</Button>}
            onCancel={requestClose}
            submitLabel={isNew ? 'Add round' : 'Save round'}
            busy={busy}
          />
        </form>
      ) : (
        <form onSubmit={savePrep} noValidate className="flex min-h-0 flex-1 flex-col">
          <div className="thin-scroll min-h-0 flex-1 space-y-5 overflow-y-auto px-5 py-5">
            <section aria-labelledby="prep-questions">
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 id="prep-questions" className="text-sm font-semibold">Questions asked</h3>
                <Button size="sm" icon={<PlusIcon width={14} height={14} />} onClick={() => setPrep((p) => ({ ...p, questions: [...p.questions, { id: newId(), question: '', answer: '' }] }))}>Add question</Button>
              </div>
              {prep.questions.length === 0 && <p className="text-sm text-slate-500 dark:text-slate-400">No questions recorded yet. Add the ones you were asked, with your answer.</p>}
              <ol className="space-y-3">
                {prep.questions.map((q, i) => (
                  <li key={q.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-700">
                    <label htmlFor={`q-${q.id}`} className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Question {i + 1}</label>
                    <textarea id={`q-${q.id}`} rows={2} maxLength={1000} value={q.question} onChange={(e) => setQuestion(q.id, 'question', e.target.value)} className={`${inputClass()} resize-y`} placeholder="e.g. How do you handle flaky tests?" />
                    <label htmlFor={`a-${q.id}`} className="mt-2 mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">Your answer</label>
                    <textarea id={`a-${q.id}`} rows={2} maxLength={PREP_MAX} value={q.answer} onChange={(e) => setQuestion(q.id, 'answer', e.target.value)} className={`${inputClass()} resize-y`} />
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      {banked.has(q.id) ? (
                        <Tag tone="success">Added to question bank</Tag>
                      ) : bankFor === q.id ? (
                        <>
                          <label htmlFor={`bank-${q.id}`} className="sr-only">Category</label>
                          <select id={`bank-${q.id}`} value={bankCategory} onChange={(e) => setBankCategory(e.target.value)} className={`${inputClass()} !w-auto !py-1 text-xs`}>
                            {QUESTION_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
                          </select>
                          <Button size="sm" variant="primary" disabled={!q.question.trim()} onClick={() => addToBank(q)}>Add</Button>
                          <Button size="sm" variant="ghost" onClick={() => setBankFor(null)}>Cancel</Button>
                        </>
                      ) : (
                        <Button size="sm" variant="ghost" disabled={!q.question.trim()} onClick={() => setBankFor(q.id)}>Add to question bank</Button>
                      )}
                      <Button size="sm" variant="ghost" className="ml-auto hover:!text-rose-600" aria-label={`Remove question ${i + 1}`} onClick={() => setPrep((p) => ({ ...p, questions: p.questions.filter((x) => x.id !== q.id) }))}><TrashIcon width={14} height={14} /></Button>
                    </div>
                  </li>
                ))}
              </ol>
            </section>
            {[
              ['topics', 'Topics to improve', 'e.g. Playwright fixtures, SQL joins'],
              ['feedback', 'Interviewer feedback', 'What they said about your performance'],
              ['personalNotes', 'Personal notes', 'How it felt, what to do differently'],
            ].map(([key, label, placeholder]) => (
              <div key={key}>
                <label htmlFor={`prep-${key}`} className="mb-1 block text-sm font-semibold">{label}</label>
                <textarea id={`prep-${key}`} rows={3} maxLength={PREP_MAX} value={prep[key]} onChange={(e) => setPrep((p) => ({ ...p, [key]: e.target.value }))} className={`${inputClass()} resize-y`} placeholder={placeholder} />
              </div>
            ))}
            <p className="text-xs text-slate-500 dark:text-slate-400">Answers saved here stay with this round. “Add to question bank” also copies a question to Interview Preparation to practise.</p>
          </div>
          <Footer confirmDiscard={confirmDiscard} onKeep={() => setConfirmDiscard(false)} onDiscard={onClose} onCancel={requestClose} submitLabel="Save notes" busy={busy} />
        </form>
      )}
    </Modal>
  );
}

function Footer({ confirmDiscard, onKeep, onDiscard, left, onCancel, submitLabel, busy }) {
  return (
    <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
      {confirmDiscard ? (
        <Fragment key="discard">
          <span role="alert" className="mr-auto text-sm text-amber-700 dark:text-amber-400">Discard unsaved changes?</span>
          <Button key="keep" onClick={onKeep}>Keep editing</Button>
          <Button key="discard" variant="danger" autoFocus onClick={onDiscard}>Discard</Button>
        </Fragment>
      ) : (
        <Fragment key="actions">
          {left}
          <Button key="cancel" onClick={onCancel}>Cancel</Button>
          <Button key="submit" type="submit" variant="primary" disabled={busy}>{submitLabel}</Button>
        </Fragment>
      )}
    </div>
  );
}

