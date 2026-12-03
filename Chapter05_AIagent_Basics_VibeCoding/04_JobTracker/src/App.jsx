import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DB_VERSION } from './db.js';
import { createJob, moveJob, normalizeImportedJob, todayISO, updateJob } from './services/jobModel.js';
import { useJobs } from './hooks/useJobs.js';
import { useHashRoute } from './hooks/useHashRoute.js';
import { usePersistentStorage } from './hooks/usePersistentStorage.js';
import AppNav from './components/AppNav.jsx';
import BoardPage from './pages/BoardPage.jsx';
import JobFormModal from './components/JobFormModal.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import { CloseIcon, DownloadIcon, MoonIcon, PlusIcon, SearchIcon, SunIcon, UploadIcon } from './components/Icons.jsx';

// Pages are added here stage by stage.
const ROUTES = [{ id: 'board', label: 'Board' }];

function useTheme() {
  const [theme, setTheme] = useState(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('jt-theme', theme);
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

export default function App() {
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, tone = 'ok') => setToast({ msg, tone, key: Date.now() }), []);
  const { jobs, status: dbStatus, error: dbError, add, update, remove, replaceAll } = useJobs(notify);

  const [route, navigate] = useHashRoute(ROUTES, 'board');
  const [query, setQuery] = useState('');
  const [form, setForm] = useState({ open: false, job: null, status: 'wishlist' });
  const [confirm, setConfirm] = useState(null); // { title, message, confirmLabel, tone, onConfirm }
  const [theme, toggleTheme] = useTheme();
  const storage = usePersistentStorage();
  const fileRef = useRef(null);
  const searchRef = useRef(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  const openForm = useCallback((status = 'wishlist', job = null) => setForm({ open: true, job, status: job?.status ?? status }), []);
  const closeForm = useCallback(() => setForm((f) => ({ ...f, open: false })), []);

  // "/" focuses search, "n" opens the new-job form
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || form.open || confirm) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser/OS shortcuts alone
      if (e.key === '/' && route === 'board') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'n') { e.preventDefault(); openForm(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [form.open, confirm, route, openForm]);

  // Suggestions come only from resume names the user has actually entered.
  const resumeOptions = useMemo(() => {
    const set = new Set();
    jobs.forEach((j) => j.resume && set.add(j.resume));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [jobs]);

  // ----- CRUD -----
  /** `changes` holds only the fields edited in the form, applied to the latest stored record. */
  const handleSave = async (data, changes) => {
    const original = form.job;
    closeForm();
    if (!original) {
      const job = createJob(data);
      if (await add(job)) notify(`Added ${job.company}`);
      return;
    }
    if (!Object.keys(changes).length) return;
    if (await update(original.id, (latest) => updateJob(latest, changes))) notify('Job updated');
  };

  const handleMove = (job, status) => update(job.id, (latest) => moveJob(latest, status));

  const askDelete = (job) =>
    setConfirm({
      title: 'Delete this job?',
      message: `"${job.role}" at ${job.company} will be permanently removed.`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        setConfirm(null);
        if (await remove(job.id)) notify('Job deleted');
      },
    });

  // ----- Export / Import -----
  const handleExport = () => {
    const payload = { app: 'careerflow', version: DB_VERSION, exportedAt: new Date().toISOString(), jobs };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `careerflow-backup-${todayISO()}.json` });
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${plural(jobs.length, 'job')}`);
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    let records;
    try {
      const parsed = JSON.parse(await file.text());
      records = Array.isArray(parsed) ? parsed : parsed?.jobs;
      if (!Array.isArray(records)) throw new Error('No "jobs" array found');
    } catch (err) {
      notify(`Import failed: ${err.message}`, 'error');
      return;
    }
    // Accepts Job Tracker v1 and CareerFlow v2 backups; duplicate ids keep the last record.
    const byId = new Map();
    let invalid = 0;
    for (const r of records) {
      const job = normalizeImportedJob(r);
      if (job) byId.set(job.id, job);
      else invalid += 1;
    }
    const valid = [...byId.values()];
    const duplicates = records.length - invalid - valid.length;
    if (!valid.length) {
      notify('Import failed: no valid jobs in file', 'error');
      return;
    }
    const skipped = [invalid && `${invalid} invalid`, duplicates && `${duplicates} duplicate`].filter(Boolean).join(' and ');
    const action = jobs.length
      ? `This replaces your current ${plural(jobs.length, 'job')} with ${valid.length} from "${file.name}".`
      : `This imports ${plural(valid.length, 'job')} from "${file.name}".`;
    setConfirm({
      title: 'Restore from backup?',
      message: `${action}${skipped ? ` ${skipped} record(s) will be skipped.` : ''}${jobs.length ? ' A snapshot of your current data is kept in the database.' : ''}`,
      confirmLabel: 'Replace data',
      tone: 'primary',
      onConfirm: async () => {
        setConfirm(null);
        if (await replaceAll(valid)) notify(`Imported ${plural(valid.length, 'job')}`);
      },
    });
  };

  const iconBtn = 'inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800';
  const q = query.trim().toLowerCase();
  const matchCount = q ? jobs.filter((j) => j.company.toLowerCase().includes(q) || j.role.toLowerCase().includes(q)).length : 0;

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-x-4 gap-y-3 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80 sm:px-6">
        <div className="flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="h-7 w-7" />
          <div>
            <h1 className="text-[15px] leading-tight font-semibold">CareerFlow</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">Apply. Track. Follow Up. Get Hired.</p>
          </div>
        </div>

        <AppNav routes={ROUTES} current={route} onNavigate={navigate} />

        <div className="ml-auto flex items-center gap-2">
          <button type="button" onClick={handleExport} className={iconBtn} title="Export all jobs as JSON">
            <DownloadIcon /> <span className="hidden md:inline">Export</span>
          </button>
          <button type="button" onClick={() => fileRef.current?.click()} className={iconBtn} title="Import jobs from a JSON backup">
            <UploadIcon /> <span className="hidden md:inline">Import</span>
          </button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={handleImportFile} />
          <button type="button" onClick={toggleTheme} className={iconBtn} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title="Toggle theme">
            {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
          </button>
          <button
            type="button"
            onClick={() => openForm()}
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
            title="Add job (N)"
          >
            <PlusIcon /> Add job
          </button>
        </div>
      </header>

      {route === 'board' && (
        <div className="flex flex-wrap items-center gap-3 border-b border-slate-200 px-4 py-2 dark:border-slate-800 sm:px-6">
          <div className="relative w-full sm:w-72">
            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400" />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search company or role…  ( / )"
              aria-label="Search jobs by company or role"
              className="w-full rounded-md border border-slate-200 bg-white py-1.5 pr-8 pl-8 text-sm outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-950 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200" aria-label="Clear search">
                <CloseIcon width={14} height={14} />
              </button>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {q ? `Showing ${matchCount} of ${plural(jobs.length, 'job')} matching “${query.trim()}”` : `${plural(jobs.length, 'job')} · stored locally in your browser`}
          </p>
          {storage === 'persisted' && (
            <span className="text-xs text-emerald-700 dark:text-emerald-400" title="The browser has agreed not to clear CareerFlow data automatically.">
              ● Storage protected
            </span>
          )}
          {storage === 'not-persisted' && (
            <span
              data-testid="storage-warning"
              className="rounded-md bg-amber-50 px-2 py-0.5 text-xs text-amber-800 dark:bg-amber-500/10 dark:text-amber-300"
              title="The browser did not grant persistent storage, so it may clear site data when the disk is nearly full. Use Export to keep a backup file."
            >
              Browser may clear data when disk space is low · Export a backup regularly
            </span>
          )}
        </div>
      )}

      <main className="thin-scroll min-h-0 flex-1 overflow-x-auto">
        {dbStatus === 'loading' && <div className="flex h-full items-center justify-center text-sm text-slate-500">Loading…</div>}
        {dbStatus === 'blocked' && (
          <div role="alert" className="mx-auto mt-16 max-w-md rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
            <strong className="block">Upgrade waiting</strong>
            CareerFlow needs to upgrade your saved data, but another tab still has the old Job Tracker open. Close the other tab and this page will continue automatically.
          </div>
        )}
        {dbStatus === 'error' && (
          <div role="alert" className="mx-auto mt-16 max-w-md rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">
            <strong className="block">Could not open your data</strong>
            {dbError} Your existing data has not been changed. Try reloading the page.
          </div>
        )}
        {dbStatus === 'ready' && route === 'board' && (
          <BoardPage jobs={jobs} query={query} onMove={handleMove} onAdd={openForm} onEdit={(job) => openForm(job.status, job)} onDelete={askDelete} />
        )}
      </main>

      <JobFormModal
        open={form.open}
        job={form.job}
        initialStatus={form.status}
        resumeOptions={resumeOptions}
        onClose={closeForm}
        onSave={handleSave}
      />

      <ConfirmDialog
        open={Boolean(confirm)}
        title={confirm?.title}
        message={confirm?.message}
        confirmLabel={confirm?.confirmLabel}
        tone={confirm?.tone}
        onConfirm={() => confirm?.onConfirm()}
        onCancel={() => setConfirm(null)}
      />

      {toast && (
        <div
          key={toast.key}
          role="status"
          className={`fixed bottom-4 left-1/2 z-[60] -translate-x-1/2 rounded-lg px-4 py-2 text-sm font-medium shadow-lg
            ${toast.tone === 'error' ? 'bg-rose-600 text-white' : 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'}`}
        >
          {toast.msg}
        </div>
      )}
    </div>
  );
}
