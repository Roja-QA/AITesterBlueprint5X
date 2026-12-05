import { useMemo, useRef, useState } from 'react';
import Modal from '../Modal.jsx';
import Button from '../ui/Button.jsx';
import { FormField, errorProps, inputClass } from '../ui/FormField.jsx';
import Segmented from '../ui/Segmented.jsx';
import { AlertIcon, CloseIcon, FileIcon, UploadIcon } from '../Icons.jsx';
import { MAX_RESUME_BYTES, RESUME_ACCEPT, RESUME_FILE_TYPES, ResumeFileError, formatBytes, inspectResumeFile } from '../../services/resumeFiles.js';
import { EXPERIENCE_LEVELS, NAME_MAX, NOTES_MAX, ROLE_MAX, createResume, findFamilyByName, nameFromFileName, nextVersion, validateResumeForm } from '../../services/resumeModel.js';

const EMPTY = { name: '', targetRole: '', skills: '', experienceLevel: '', notes: '' };

/** Details of the latest version, used to start a new version's form. */
function fromLatest(resumes, familyId) {
  const latest = resumes.filter((r) => r.familyId === familyId).sort((a, b) => b.version - a.version)[0];
  if (!latest) return EMPTY;
  return { name: latest.name, targetRole: latest.targetRole, skills: latest.skills.join(', '), experienceLevel: latest.experienceLevel, notes: '' };
}

/**
 * Upload a resume: a brand-new one, or a new version of one in the library.
 * `familyId` opens it in "new version" mode for that resume.
 * The file is checked here (type, size, contents) before anything is saved.
 */
export default function ResumeUploadDialog({ open, ...rest }) {
  return open ? <UploadForm {...rest} /> : null;
}

function UploadForm({ familyId: initialFamily, resumes, onUpload, onClose }) {
  const families = useMemo(() => {
    const m = new Map();
    for (const r of resumes) if (!m.has(r.familyId) || m.get(r.familyId).version < r.version) m.set(r.familyId, r);
    return [...m.values()].sort((a, b) => a.name.localeCompare(b.name));
  }, [resumes]);

  const [mode, setMode] = useState(initialFamily ? 'version' : 'new');
  const [familyId, setFamilyId] = useState(initialFamily || '');
  const [form, setForm] = useState(() => (initialFamily ? fromLatest(resumes, initialFamily) : EMPTY));
  const [picked, setPicked] = useState(null); // { file, fileType, data, warnings }
  const [fileError, setFileError] = useState('');
  const [checking, setChecking] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const pickToken = useRef(0);

  const family = mode === 'version' ? families.find((f) => f.familyId === familyId) ?? null : null;
  const errors = {};
  if (submitted) {
    Object.assign(errors, validateResumeForm(mode === 'new' ? form : { ...form, name: undefined }, { resumes, isNewFamily: mode === 'new' }));
    if (mode === 'version' && !family) errors.family = 'Choose the resume this is a new version of.';
    if (!picked && !fileError) errors.file = 'Choose a PDF or DOCX file.';
  }
  const duplicateOf = mode === 'new' ? findFamilyByName(resumes, form.name) : null;

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const chooseFamily = (id) => {
    setFamilyId(id);
    if (id) setForm(fromLatest(resumes, id));
  };

  const switchToVersionOf = (id) => {
    setMode('version');
    chooseFamily(id);
  };

  const handleFile = async (file) => {
    if (!file) return;
    const token = ++pickToken.current; // a slower earlier pick must not overwrite this one
    setChecking(true);
    setFileError('');
    setPicked(null);
    try {
      const result = await inspectResumeFile(file);
      if (token !== pickToken.current) return;
      setPicked({ file, ...result });
      // Read the name as it is now: one typed while the file was being checked is kept.
      if (mode === 'new') setForm((f) => (f.name.trim() ? f : { ...f, name: nameFromFileName(file.name) }));
    } catch (e) {
      if (token !== pickToken.current) return;
      setFileError(e instanceof ResumeFileError ? e.message : 'This file couldn’t be checked. Try choosing it again.');
    } finally {
      if (token === pickToken.current) setChecking(false);
    }
  };

  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    const errs = validateResumeForm(mode === 'new' ? form : { ...form, name: undefined }, { resumes, isNewFamily: mode === 'new' });
    if (mode === 'version' && !family) errs.family = true;
    if (!picked) errs.file = true;
    if (Object.keys(errs).length || checking) {
      const first = errs.file ? 'resume-file-button' : errs.family ? 'resume-family' : `resume-${Object.keys(errs)[0]}`;
      document.getElementById(first)?.focus();
      return;
    }
    const resume = createResume(form, { name: picked.file.name, size: picked.file.size, fileType: picked.fileType }, { family, resumes });
    setBusy(true);
    const ok = await onUpload(resume, { data: picked.data, type: RESUME_FILE_TYPES[picked.fileType].mime });
    setBusy(false);
    if (ok) onClose();
  };

  const versionNumber = family ? nextVersion(resumes, family.familyId) : 1;

  return (
    <Modal open onClose={onClose} labelledBy="resume-upload-title" size="max-w-xl">
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <div>
            <h2 id="resume-upload-title" className="text-base font-semibold">{mode === 'version' ? 'Upload a new version' : 'Upload a resume'}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">PDF or DOCX, up to {formatBytes(MAX_RESUME_BYTES)}. Stored only in this browser.</p>
          </div>
          <button type="button" onClick={onClose} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800" aria-label="Close">
            <CloseIcon />
          </button>
        </div>

        <div className="thin-scroll min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-5">
          {families.length > 0 && (
            <Segmented
              label="Upload as"
              value={mode}
              onChange={(m) => { setMode(m); if (m === 'new') setForm(EMPTY); else if (familyId) chooseFamily(familyId); }}
              options={[{ id: 'new', label: 'New resume' }, { id: 'version', label: 'New version of a resume' }]}
            />
          )}

          {/* File */}
          <div>
            <span className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">File <span className="text-rose-500">*</span></span>
            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => { e.preventDefault(); setDragOver(false); handleFile(e.dataTransfer.files?.[0]); }}
              className={`flex flex-col items-center gap-2 rounded-lg border-2 border-dashed px-4 py-5 text-center text-sm transition-colors
                ${dragOver ? 'border-brand-500 bg-brand-50 dark:bg-brand-500/10' : errors.file || fileError ? 'border-rose-300 dark:border-rose-500/50' : 'border-slate-300 dark:border-slate-700'}`}
            >
              {picked ? (
                <p className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-100">
                  <FileIcon className="shrink-0 text-brand-600 dark:text-brand-300" />
                  <span className="break-all">{picked.file.name}</span>
                  <span className="shrink-0 font-normal text-slate-500 dark:text-slate-400">· {RESUME_FILE_TYPES[picked.fileType].label} · {formatBytes(picked.file.size)}</span>
                </p>
              ) : (
                <p className="text-slate-500 dark:text-slate-400">{checking ? 'Checking the file…' : 'Drag a file here, or'}</p>
              )}
              <Button id="resume-file-button" size="sm" icon={<UploadIcon width={14} height={14} />} onClick={() => inputRef.current?.click()} disabled={checking}
                aria-describedby={errors.file || fileError ? 'resume-file-error' : undefined}>
                {picked ? 'Choose another file' : 'Choose file'}
              </Button>
              <input
                ref={inputRef}
                type="file"
                accept={RESUME_ACCEPT}
                className="hidden"
                tabIndex={-1}
                aria-hidden="true"
                onChange={(e) => { handleFile(e.target.files?.[0]); e.target.value = ''; }}
              />
            </div>
            {(fileError || errors.file) && (
              <p id="resume-file-error" role="alert" className="mt-1 text-xs text-rose-600 dark:text-rose-400">{fileError || errors.file}</p>
            )}
            {picked?.warnings.map((w) => (
              <p key={w} className="mt-1 flex items-start gap-1.5 text-xs text-amber-700 dark:text-amber-300"><AlertIcon width={13} height={13} className="mt-px shrink-0" />{w}</p>
            ))}
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {mode === 'version' ? (
              <FormField label="New version of" htmlFor="resume-family" required error={errors.family} className="sm:col-span-2"
                hint={family ? `Saved as Version ${versionNumber}. Details below start from Version ${family.version}; change what's different.` : undefined}>
                <select id="resume-family" value={familyId} onChange={(e) => chooseFamily(e.target.value)} className={inputClass(errors.family)} {...errorProps('resume-family', errors.family)}>
                  <option value="">Choose a resume…</option>
                  {families.map((f) => <option key={f.familyId} value={f.familyId}>{f.name} (latest: Version {f.version})</option>)}
                </select>
              </FormField>
            ) : (
              <FormField label="Resume name" htmlFor="resume-name" required error={errors.name} className="sm:col-span-2" hint="How you'll recognise it, e.g. AI QA Resume. Saved as Version 1.">
                <input id="resume-name" value={form.name} maxLength={NAME_MAX} onChange={set('name')} className={inputClass(errors.name)} placeholder="e.g. Automation QA Resume" autoComplete="off" {...errorProps('resume-name', errors.name)} />
                {duplicateOf && submitted && (
                  <Button size="sm" className="mt-2" onClick={() => switchToVersionOf(duplicateOf.familyId)}>Upload as a new version of “{duplicateOf.name}”</Button>
                )}
              </FormField>
            )}
            <FormField label="Target job role" htmlFor="resume-targetRole" error={errors.targetRole} hint="Used to suggest this resume for matching jobs.">
              <input id="resume-targetRole" value={form.targetRole} maxLength={ROLE_MAX} onChange={set('targetRole')} className={inputClass(errors.targetRole)} placeholder="e.g. AI QA Engineer" {...errorProps('resume-targetRole', errors.targetRole)} />
            </FormField>
            <FormField label="Experience level" htmlFor="resume-experienceLevel" error={errors.experienceLevel}>
              <select id="resume-experienceLevel" value={form.experienceLevel} onChange={set('experienceLevel')} className={inputClass(errors.experienceLevel)}>
                <option value="">Not set</option>
                {EXPERIENCE_LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
              </select>
            </FormField>
            <FormField label="Skills" htmlFor="resume-skills" error={errors.skills} className="sm:col-span-2" hint="Separate with commas.">
              <input id="resume-skills" value={form.skills} onChange={set('skills')} className={inputClass(errors.skills)} placeholder="e.g. Selenium, Playwright, API testing, Python" {...errorProps('resume-skills', errors.skills)} />
            </FormField>
            <FormField label="Notes" htmlFor="resume-notes" error={errors.notes} className="sm:col-span-2" hint={mode === 'version' ? 'What changed in this version?' : undefined}>
              <textarea id="resume-notes" rows={2} value={form.notes} maxLength={NOTES_MAX} onChange={set('notes')} className={`${inputClass(errors.notes)} resize-y`} placeholder={mode === 'version' ? 'e.g. Added the LLM evaluation project' : 'e.g. One page, for product companies'} />
            </FormField>
          </div>
        </div>

        <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy || checking}>{mode === 'version' ? `Upload Version ${versionNumber}` : 'Upload resume'}</Button>
        </div>
      </form>
    </Modal>
  );
}
