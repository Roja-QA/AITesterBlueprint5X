import { useState } from 'react';
import Modal from '../Modal.jsx';
import Button from '../ui/Button.jsx';
import { FormField, errorProps, inputClass } from '../ui/FormField.jsx';
import { EXPERIENCE_LEVELS, NAME_MAX, NOTES_MAX, ROLE_MAX, resumeLabel, validateResumeForm } from '../../services/resumeModel.js';

const FIELDS = ['targetRole', 'skills', 'experienceLevel', 'notes'];

/** Edit one version's details. The file, name and version number are changed elsewhere. */
export function ResumeEditDialog({ resume, onSave, onClose }) {
  return resume ? <EditForm key={resume.id} resume={resume} onSave={onSave} onClose={onClose} /> : null;
}

function EditForm({ resume, onSave, onClose }) {
  const initial = { targetRole: resume.targetRole, skills: resume.skills.join(', '), experienceLevel: resume.experienceLevel, notes: resume.notes };
  const [form, setForm] = useState(initial);
  const [busy, setBusy] = useState(false);
  const errors = validateResumeForm(form);
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    if (Object.keys(errors).length) return;
    const changes = Object.fromEntries(FIELDS.filter((k) => form[k] !== initial[k]).map((k) => [k, form[k]]));
    if (!Object.keys(changes).length) { onClose(); return; }
    setBusy(true);
    const ok = await onSave(changes);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal open onClose={onClose} labelledBy="resume-edit-title" size="max-w-lg">
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 id="resume-edit-title" className="text-base font-semibold">Edit details</h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{resumeLabel(resume)} · {resume.fileName}</p>
        </div>
        <div className="thin-scroll grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto px-5 py-5 sm:grid-cols-2">
          <FormField label="Target job role" htmlFor="edit-targetRole" error={errors.targetRole}>
            <input id="edit-targetRole" autoFocus value={form.targetRole} maxLength={ROLE_MAX} onChange={set('targetRole')} className={inputClass(errors.targetRole)} {...errorProps('edit-targetRole', errors.targetRole)} />
          </FormField>
          <FormField label="Experience level" htmlFor="edit-experienceLevel">
            <select id="edit-experienceLevel" value={form.experienceLevel} onChange={set('experienceLevel')} className={inputClass()}>
              <option value="">Not set</option>
              {EXPERIENCE_LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>
          </FormField>
          <FormField label="Skills" htmlFor="edit-skills" error={errors.skills} className="sm:col-span-2" hint="Separate with commas.">
            <input id="edit-skills" value={form.skills} onChange={set('skills')} className={inputClass(errors.skills)} {...errorProps('edit-skills', errors.skills)} />
          </FormField>
          <FormField label="Notes" htmlFor="edit-notes" error={errors.notes} className="sm:col-span-2">
            <textarea id="edit-notes" rows={3} value={form.notes} maxLength={NOTES_MAX} onChange={set('notes')} className={`${inputClass(errors.notes)} resize-y`} />
          </FormField>
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy}>Save details</Button>
        </div>
      </form>
    </Modal>
  );
}

/** Rename a resume: every version, and the name shown on linked applications. */
export function ResumeRenameDialog({ family, resumes, linkedCount, onRename, onClose }) {
  return family ? <RenameForm key={family.familyId} family={family} resumes={resumes} linkedCount={linkedCount} onRename={onRename} onClose={onClose} /> : null;
}

function RenameForm({ family, resumes, linkedCount, onRename, onClose }) {
  const [name, setName] = useState(family.name);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const errors = submitted ? validateResumeForm({ name }, { resumes, familyId: family.familyId }) : {};
  const count = family.versions.length;

  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    const trimmed = name.trim();
    if (Object.keys(validateResumeForm({ name }, { resumes, familyId: family.familyId })).length) return;
    if (trimmed === family.name) { onClose(); return; }
    setBusy(true);
    const ok = await onRename(trimmed);
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal open onClose={onClose} labelledBy="resume-rename-title" size="max-w-md">
      <form onSubmit={submit} noValidate>
        <div className="space-y-4 p-5">
          <h2 id="resume-rename-title" className="text-base font-semibold">Rename resume</h2>
          <FormField label="Resume name" htmlFor="rename-name" required error={errors.name}
            hint={`Renames ${count === 1 ? 'its only version' : `all ${count} versions`}${linkedCount ? ` and updates the name on ${linkedCount} linked job${linkedCount === 1 ? '' : 's'}` : ''}. The file names don't change.`}>
            <input id="rename-name" autoFocus value={name} maxLength={NAME_MAX} onChange={(e) => setName(e.target.value)} className={inputClass(errors.name)} {...errorProps('rename-name', errors.name)} />
          </FormField>
        </div>
        <div className="flex justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy}>Rename</Button>
        </div>
      </form>
    </Modal>
  );
}
