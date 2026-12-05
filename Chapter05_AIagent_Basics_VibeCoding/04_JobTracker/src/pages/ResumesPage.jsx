import { useMemo, useState } from 'react';
import PageHeader from '../components/ui/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import StatusBadge from '../components/ui/StatusBadge.jsx';
import Tag from '../components/ui/Tag.jsx';
import { inputClass } from '../components/ui/FormField.jsx';
import { DownloadIcon, EditIcon, FileIcon, PlusIcon, SearchIcon, TrashIcon, UploadIcon } from '../components/Icons.jsx';
import ResumeUploadDialog from '../components/resumes/ResumeUploadDialog.jsx';
import ResumePreviewDialog from '../components/resumes/ResumePreviewDialog.jsx';
import { ResumeEditDialog, ResumeRenameDialog } from '../components/resumes/ResumeEditDialog.jsx';
import { downloadResume } from '../components/resumes/resumeFile.js';
import { RESUME_FILE_TYPES, formatBytes } from '../services/resumeFiles.js';
import {
  EMPTY_RESUME_FILTERS, EMPTY_USAGE, EXPERIENCE_BY_ID, EXPERIENCE_LEVELS, RESUME_SORTS, buildLibrary, resumeLabel,
  unlinkedResumeNames, updateResumeDetails,
} from '../services/resumeModel.js';
import { formatDay } from '../utils.js';

const plural = (n, word, many = `${word}s`) => `${n} ${n === 1 ? word : many}`;
const selectClass = `${inputClass()} !h-9 !py-1.5 sm:w-auto`;
const pct = (n, d) => (d ? `${Math.round((n / d) * 100)}%` : '—');

function UsageLine({ u }) {
  return (
    <span className="tabular-nums">
      {plural(u.applications, 'application')} · {plural(u.interviews, 'interview')} · {plural(u.offers, 'offer')}
      {u.planned > 0 && <> · {plural(u.planned, 'saved job')}</>}
    </span>
  );
}

function VersionRow({ resume, latest, usage, onPreview, onDownload, onEdit, onDelete, onDetails }) {
  const u = usage.get(resume.id) ?? EMPTY_USAGE;
  const label = resumeLabel(resume);
  return (
    <li className="px-4 py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-100">Version {resume.version}</span>
            {latest && <Tag tone="success">Latest</Tag>}
            <Tag>{RESUME_FILE_TYPES[resume.fileType].label}</Tag>
            <span className="min-w-0 truncate text-xs text-slate-500 dark:text-slate-400" title={resume.fileName}>
              {resume.fileName} · {formatBytes(resume.fileSize)} · uploaded {formatDay(resume.uploadDate)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
            {resume.targetRole ? <>Target: <span className="font-medium">{resume.targetRole}</span></> : <span className="text-slate-400 dark:text-slate-500">No target role</span>}
            {resume.experienceLevel && <> · {EXPERIENCE_BY_ID[resume.experienceLevel].label}</>}
          </p>
          {resume.skills.length > 0 && (
            <ul className="mt-1.5 flex flex-wrap gap-1" aria-label="Skills">
              {resume.skills.map((s) => <li key={s}><Tag tone="accent">{s}</Tag></li>)}
            </ul>
          )}
          {resume.notes && <p className="mt-1.5 text-sm whitespace-pre-line text-slate-700 dark:text-slate-300">{resume.notes}</p>}
          <div className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
            {u.jobs.length ? (
              <details>
                <summary className="cursor-pointer rounded hover:text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:text-slate-200"><UsageLine u={u} /></summary>
                <ul className="mt-1.5 space-y-1 pl-3" aria-label={`Jobs using ${label}`}>
                  {u.jobs.map((job) => (
                    <li key={job.id} className="flex flex-wrap items-center gap-2">
                      <button type="button" onClick={() => onDetails(job)} className="font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300">
                        {job.company} – {job.role}
                      </button>
                      <StatusBadge status={job.status} />
                    </li>
                  ))}
                </ul>
              </details>
            ) : (
              <span>Not used for any application yet</span>
            )}
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1">
          <Button size="sm" onClick={() => onPreview(resume)} aria-label={`Preview ${label}`}>Preview</Button>
          <Button size="sm" variant="ghost" onClick={() => onDownload(resume)} aria-label={`Download ${label}`} title="Download"><DownloadIcon /></Button>
          <Button size="sm" variant="ghost" onClick={() => onEdit(resume)} aria-label={`Edit details of ${label}`} title="Edit details"><EditIcon /></Button>
          <Button size="sm" variant="ghost" onClick={() => onDelete([resume])} aria-label={`Delete ${label}`} title="Delete this version" className="hover:!text-rose-600"><TrashIcon /></Button>
        </div>
      </div>
    </li>
  );
}

function FamilyCard({ family, usage, onNewVersion, onRename, onDelete, ...rowProps }) {
  const hidden = family.versions.length - family.visible.length;
  const t = family.totals;
  return (
    <section aria-labelledby={`family-${family.familyId}`} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-col gap-3 border-b border-slate-200 px-4 py-3 sm:flex-row sm:items-center dark:border-slate-800">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-300"><FileIcon /></span>
          <div className="min-w-0">
            <h2 id={`family-${family.familyId}`} className="truncate text-sm font-semibold text-slate-900 dark:text-white">{family.name}</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {plural(family.versions.length, 'version')} · <UsageLine u={t} />
              {t.applications > 0 && <> · {pct(t.interviews, t.applications)} interview rate</>}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 flex-wrap gap-1.5">
          <Button size="sm" icon={<UploadIcon width={14} height={14} />} onClick={() => onNewVersion(family.familyId)}>New version</Button>
          <Button size="sm" variant="ghost" onClick={() => onRename(family)}>Rename</Button>
          {family.versions.length > 1 && (
            <Button size="sm" variant="ghost" onClick={() => onDelete(family.versions, family.name)} className="hover:!text-rose-600">Delete all</Button>
          )}
        </div>
      </div>
      <ul className="divide-y divide-slate-100 dark:divide-slate-800" aria-label={`Versions of ${family.name}`}>
        {family.visible.map((r) => <VersionRow key={r.id} resume={r} latest={r.id === family.latest.id} usage={usage} onDelete={onDelete} {...rowProps} />)}
      </ul>
      {hidden > 0 && <p className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">{plural(hidden, 'other version')} hidden by your search or filters.</p>}
    </section>
  );
}

/** Applications, interviews and offers for every version, side by side. */
function AnalyticsTable({ resumes, usage }) {
  const rows = resumes
    .map((r) => ({ r, u: usage.get(r.id) ?? EMPTY_USAGE }))
    .sort((a, b) => b.u.applications - a.u.applications || b.u.interviews - a.u.interviews || resumeLabel(a.r).localeCompare(resumeLabel(b.r)));
  return (
    <section aria-labelledby="resume-analytics" className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="border-b border-slate-200 px-4 py-2.5 dark:border-slate-800">
        <h2 id="resume-analytics" className="text-sm font-semibold text-slate-900 dark:text-white">Resume analytics</h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">Applications linked to each version. Interviews and offers count applications that reached that stage.</p>
      </div>
      <div className="thin-scroll overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs text-slate-500 dark:bg-slate-950/40 dark:text-slate-400">
            <tr>
              <th scope="col" className="px-4 py-2 font-medium">Resume</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Applications</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Interviews</th>
              <th scope="col" className="px-3 py-2 text-right font-medium">Offers</th>
              <th scope="col" className="px-4 py-2 text-right font-medium">Interview rate</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums dark:divide-slate-800">
            {rows.map(({ r, u }) => (
              <tr key={r.id}>
                <th scope="row" className="px-4 py-2 text-left font-medium text-slate-800 dark:text-slate-100">{resumeLabel(r)}</th>
                <td className="px-3 py-2 text-right">{u.applications}</td>
                <td className="px-3 py-2 text-right">{u.interviews}</td>
                <td className="px-3 py-2 text-right">{u.offers}</td>
                <td className="px-4 py-2 text-right">{pct(u.interviews, u.applications)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** "My Resumes": the resume library. Files and details stay in IndexedDB. */
export default function ResumesPage({ resumes, status, jobs, usage, onAdd, onUpdate, onRename, onRemove, requestConfirm, notify, onDetails }) {
  const [query, setQuery] = useState('');
  const [filters, setFilters] = useState(EMPTY_RESUME_FILTERS);
  const [sort, setSort] = useState('recent');
  const [upload, setUpload] = useState(null); // { familyId } while the upload dialog is open
  const [preview, setPreview] = useState(null);
  const [editing, setEditing] = useState(null);
  const [renaming, setRenaming] = useState(null);

  const families = useMemo(() => buildLibrary(resumes, usage, { query, filters, sort }), [resumes, usage, query, filters, sort]);
  const unlinked = useMemo(() => unlinkedResumeNames(jobs, new Set(resumes.map((r) => r.id))), [jobs, resumes]);
  const familyCount = useMemo(() => new Set(resumes.map((r) => r.familyId)).size, [resumes]);
  const filtered = Boolean(query.trim()) || Object.values(filters).some(Boolean);
  const setFilter = (key) => (e) => setFilters((f) => ({ ...f, [key]: e.target.value }));

  const handleDownload = async (resume) => {
    try {
      await downloadResume(resume);
    } catch (e) {
      notify(`Download failed: ${e.message}`, 'error');
    }
  };

  const handleUpload = async (resume, file) => {
    const ok = await onAdd(resume, file);
    if (ok) notify(`Uploaded ${resumeLabel(resume)}`);
    return ok;
  };

  const handleEdit = async (changes) => {
    const ok = await onUpdate(editing.id, (latest) => updateResumeDetails(latest, changes));
    if (ok) notify('Resume details saved');
    return ok;
  };

  const linkedTo = (versions) => versions.flatMap((r) => (usage.get(r.id) ?? EMPTY_USAGE).jobs);

  const handleRename = async (name) => {
    const changed = await onRename(renaming.familyId, name);
    if (changed === null) return false;
    notify(`Renamed to ${name}${changed ? `; ${plural(changed, 'job')} updated` : ''}`);
    return true;
  };

  /** Always asks first; says which applications are linked and what happens to them. */
  const askDelete = (versions, familyName = null) => {
    const linked = linkedTo(versions);
    const what = familyName ? `all ${versions.length} versions of “${familyName}”` : `“${resumeLabel(versions[0])}” (${versions[0].fileName})`;
    const names = linked.slice(0, 3).map((j) => `${j.company} – ${j.role}`).join('; ');
    const linkedText = linked.length
      ? ` It is linked to ${plural(linked.length, 'job')} (${names}${linked.length > 3 ? '…' : ''}). Those jobs keep the resume name but lose the link to the file, and stop counting in resume analytics.`
      : '';
    requestConfirm({
      title: linked.length ? `Delete a resume used in ${plural(linked.length, 'job')}?` : 'Delete this resume?',
      message: `This permanently removes ${what} from this browser.${linkedText} This can’t be undone.`,
      confirmLabel: linked.length ? 'Delete and unlink' : 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        requestConfirm(null);
        const unlinkedCount = await onRemove(versions.map((v) => v.id));
        if (unlinkedCount === null) return;
        notify(`${familyName ? `Deleted ${familyName}` : `Deleted ${resumeLabel(versions[0])}`}${unlinkedCount ? `; ${plural(unlinkedCount, 'job')} unlinked` : ''}`);
      },
    });
  };

  return (
    <>
      <PageHeader
        title="My Resumes"
        description={resumes.length
          ? `${plural(familyCount, 'resume')}, ${plural(resumes.length, 'file')}. Stored only in this browser; never uploaded anywhere.`
          : 'Keep every tailored resume and its versions in one place. Files stay in this browser.'}
        actions={<Button variant="primary" icon={<PlusIcon />} onClick={() => setUpload({ familyId: null })}>Upload resume</Button>}
      >
        {resumes.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={query} onChange={setQuery} placeholder="Search name, role, skills, notes…" label="Search resumes" className="w-full sm:w-72" />
            <select aria-label="File type" value={filters.fileType} onChange={setFilter('fileType')} className={selectClass}>
              <option value="">All file types</option>
              <option value="pdf">PDF</option>
              <option value="docx">DOCX</option>
            </select>
            <select aria-label="Experience level" value={filters.experienceLevel} onChange={setFilter('experienceLevel')} className={selectClass}>
              <option value="">All experience levels</option>
              {EXPERIENCE_LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>
            <select aria-label="Usage" value={filters.usage} onChange={setFilter('usage')} className={selectClass}>
              <option value="">Used and unused</option>
              <option value="used">Linked to jobs</option>
              <option value="unused">Not used yet</option>
            </select>
            <select aria-label="Sort resumes" value={sort} onChange={(e) => setSort(e.target.value)} className={selectClass}>
              {RESUME_SORTS.map((s) => <option key={s.id} value={s.id}>Sort: {s.label}</option>)}
            </select>
            {filtered && <Button size="sm" variant="ghost" onClick={() => { setQuery(''); setFilters(EMPTY_RESUME_FILTERS); }}>Clear filters</Button>}
          </div>
        )}
      </PageHeader>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-5xl space-y-5">
          {status === 'loading' && <p className="text-sm text-slate-500 dark:text-slate-400">Loading your resumes…</p>}
          {status === 'error' && (
            <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
              Your resumes couldn’t be loaded. Reload the page to try again; nothing has been changed.
            </p>
          )}
          {status === 'ready' && resumes.length === 0 && (
            <EmptyState icon={<FileIcon width={20} height={20} />} title="No resumes yet" action={<Button variant="primary" icon={<PlusIcon />} onClick={() => setUpload({ familyId: null })}>Upload resume</Button>}>
              Upload a PDF or DOCX for each tailored resume (e.g. Manual QA, Automation QA, AI QA), add new versions as you improve them, and pick the version you sent on each application.
            </EmptyState>
          )}
          {status === 'ready' && resumes.length > 0 && (
            <>
              {families.length === 0 ? (
                <EmptyState icon={<SearchIcon width={20} height={20} />} title="No matching resumes">Try another search or clear the filters.</EmptyState>
              ) : (
                families.map((family) => (
                  <FamilyCard
                    key={family.familyId}
                    family={family}
                    usage={usage}
                    onNewVersion={(familyId) => setUpload({ familyId })}
                    onRename={setRenaming}
                    onDelete={askDelete}
                    onPreview={setPreview}
                    onDownload={handleDownload}
                    onEdit={setEditing}
                    onDetails={onDetails}
                  />
                ))
              )}
              <AnalyticsTable resumes={resumes} usage={usage} />
            </>
          )}
          {status === 'ready' && unlinked.length > 0 && (
            <section className="rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <h2 className="font-semibold text-slate-900 dark:text-white">Resume names typed on applications</h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                These applications name a resume that isn’t linked to the library, so they aren’t counted above. To count one, edit the job and choose the resume version from the list.
              </p>
              <ul className="mt-2 flex flex-wrap gap-1.5">
                {unlinked.map((u) => <li key={u.name}><Tag>{u.name} · {plural(u.count, 'application')}</Tag></li>)}
              </ul>
            </section>
          )}
        </div>
      </div>

      <ResumeUploadDialog open={Boolean(upload)} familyId={upload?.familyId} resumes={resumes} onUpload={handleUpload} onClose={() => setUpload(null)} />
      <ResumePreviewDialog resume={preview} onDownload={handleDownload} onClose={() => setPreview(null)} />
      <ResumeEditDialog resume={editing} onSave={handleEdit} onClose={() => setEditing(null)} />
      <ResumeRenameDialog family={renaming} resumes={resumes} linkedCount={renaming ? linkedTo(renaming.versions).length : 0} onRename={handleRename} onClose={() => setRenaming(null)} />
    </>
  );
}
