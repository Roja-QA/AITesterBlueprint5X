import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, closestCorners, useSensor, useSensors } from '@dnd-kit/core';
import { STATUSES, STATUS_BY_ID, DEFAULT_RESUMES } from './constants.js';
import { getAllJobs, saveJob, removeJob, replaceAllJobs } from './db.js';
import { compareByDate, newId, normalizeJob, todayISO } from './utils.js';
import Column from './components/Column.jsx';
import { CardBody } from './components/JobCard.jsx';
import JobFormModal from './components/JobFormModal.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import { DownloadIcon, MoonIcon, PlusIcon, SearchIcon, SunIcon, UploadIcon, CloseIcon } from './components/Icons.jsx';

const SORT_KEY = 'jt-sort';

function useTheme() {
  const [theme, setTheme] = useState(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('jt-theme', theme);
  }, [theme]);
  return [theme, () => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))];
}

export default function App() {
  const [jobs, setJobs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [sortOrders, setSortOrders] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SORT_KEY)) || {}; } catch { return {}; }
  });
  const [form, setForm] = useState({ open: false, job: null, status: 'wishlist' });
  const [confirm, setConfirm] = useState(null); // { title, message, confirmLabel, tone, onConfirm }
  const [activeId, setActiveId] = useState(null);
  const [toast, setToast] = useState(null);
  const [theme, toggleTheme] = useTheme();
  const fileRef = useRef(null);
  const searchRef = useRef(null);

  const notify = useCallback((msg, tone = 'ok') => {
    setToast({ msg, tone, key: Date.now() });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  // Initial load from IndexedDB
  useEffect(() => {
    getAllJobs()
      .then(setJobs)
      .catch((e) => notify(`Could not load data: ${e.message}`, 'error'))
      .finally(() => setLoading(false));
  }, [notify]);

  useEffect(() => localStorage.setItem(SORT_KEY, JSON.stringify(sortOrders)), [sortOrders]);

  // "/" focuses search, "n" opens new job form
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || form.open || confirm) return;
      if (e.key === '/') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'n') { e.preventDefault(); setForm({ open: true, job: null, status: 'wishlist' }); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [form.open, confirm]);

  /** Optimistic local update + persist; resyncs from IndexedDB if the write fails. */
  const persist = useCallback(async (job) => {
    setJobs((prev) => {
      const exists = prev.some((j) => j.id === job.id);
      return exists ? prev.map((j) => (j.id === job.id ? job : j)) : [...prev, job];
    });
    try {
      await saveJob(job);
    } catch (e) {
      notify(`Save failed: ${e.message}`, 'error');
      getAllJobs().then(setJobs).catch(() => {});
    }
  }, [notify]);

  const resumeOptions = useMemo(() => {
    const set = new Set(DEFAULT_RESUMES);
    jobs.forEach((j) => j.resume && set.add(j.resume));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [jobs]);

  const q = query.trim().toLowerCase();
  const columns = useMemo(() => {
    const visible = q ? jobs.filter((j) => j.company.toLowerCase().includes(q) || j.role.toLowerCase().includes(q)) : jobs;
    return STATUSES.map((s) => ({
      status: s,
      jobs: visible.filter((j) => j.status === s.id).sort(compareByDate(sortOrders[s.id] || 'newest')),
    }));
  }, [jobs, q, sortOrders]);
  const visibleCount = columns.reduce((n, c) => n + c.jobs.length, 0);

  // ----- CRUD -----
  const handleSave = async (data) => {
    const now = new Date().toISOString();
    const isEdit = Boolean(form.job);
    const job = isEdit ? { ...form.job, ...data, updatedAt: now } : { ...data, id: newId(), createdAt: now, updatedAt: now };
    setForm((f) => ({ ...f, open: false }));
    await persist(job);
    notify(isEdit ? 'Job updated' : `Added ${job.company}`);
  };

  const askDelete = (job) =>
    setConfirm({
      title: 'Delete this job?',
      message: `"${job.role}" at ${job.company} will be permanently removed.`,
      confirmLabel: 'Delete',
      tone: 'danger',
      onConfirm: async () => {
        setConfirm(null);
        const prev = jobs;
        setJobs((js) => js.filter((j) => j.id !== job.id));
        try {
          await removeJob(job.id);
          notify('Job deleted');
        } catch (e) {
          setJobs(prev);
          notify(`Delete failed: ${e.message}`, 'error');
        }
      },
    });

  // ----- Drag & drop -----
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor)
  );
  const activeJob = activeId ? jobs.find((j) => j.id === activeId) : null;

  const onDragEnd = ({ active, over }) => {
    setActiveId(null);
    if (!over) return;
    const job = jobs.find((j) => j.id === active.id);
    const target = over.id;
    if (!job || !STATUS_BY_ID[target] || job.status === target) return;
    const moved = { ...job, status: target, updatedAt: new Date().toISOString() };
    // Moving out of Wishlist means you just applied: reset the applied date to today.
    if (job.status === 'wishlist' && target !== 'wishlist') moved.dateApplied = todayISO();
    persist(moved);
  };

  // ----- Export / Import -----
  const handleExport = () => {
    const payload = { app: 'job-tracker', version: 1, exportedAt: new Date().toISOString(), jobs };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `job-tracker-backup-${todayISO()}.json` });
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${jobs.length} job${jobs.length === 1 ? '' : 's'}`);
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
    const valid = records.map(normalizeJob).filter(Boolean);
    const skipped = records.length - valid.length;
    if (!valid.length) {
      notify('Import failed: no valid jobs in file', 'error');
      return;
    }
    setConfirm({
      title: 'Restore from backup?',
      message: `This replaces your current ${jobs.length} job${jobs.length === 1 ? '' : 's'} with ${valid.length} from "${file.name}".${skipped ? ` ${skipped} invalid record(s) will be skipped.` : ''}`,
      confirmLabel: 'Replace data',
      tone: 'primary',
      onConfirm: async () => {
        setConfirm(null);
        try {
          await replaceAllJobs(valid);
          setJobs(valid);
          notify(`Imported ${valid.length} job${valid.length === 1 ? '' : 's'}`);
        } catch (err) {
          notify(`Import failed: ${err.message}`, 'error');
        }
      },
    });
  };

  const iconBtn = 'inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-sm text-slate-700 shadow-sm hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800';

  return (
    <div className="flex h-full flex-col">
      <header className="flex flex-wrap items-center gap-3 border-b border-slate-200 bg-white/80 px-4 py-3 backdrop-blur dark:border-slate-800 dark:bg-slate-900/80 sm:px-6">
        <div className="mr-auto flex items-center gap-2.5">
          <img src="/favicon.svg" alt="" className="h-7 w-7" />
          <div>
            <h1 className="text-[15px] leading-tight font-semibold">Job Tracker</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {jobs.length} job{jobs.length === 1 ? '' : 's'} · stored locally in your browser
            </p>
          </div>
        </div>

        <div className="relative order-last w-full sm:order-none sm:w-72">
          <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400" />
          <input
            ref={searchRef}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search company or role…  ( / )"
            aria-label="Search jobs by company or role"
            className="w-full rounded-md border border-slate-200 bg-slate-50 py-1.5 pr-8 pl-8 text-sm outline-none placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-800 dark:bg-slate-950 dark:focus:bg-slate-950 [&::-webkit-search-cancel-button]:hidden"
          />
          {query && (
            <button type="button" onClick={() => setQuery('')} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200" aria-label="Clear search">
              <CloseIcon width={14} height={14} />
            </button>
          )}
        </div>

        <div className="flex items-center gap-2">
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
            onClick={() => setForm({ open: true, job: null, status: 'wishlist' })}
            className="inline-flex items-center gap-1.5 rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm hover:bg-indigo-700"
            title="Add job (N)"
          >
            <PlusIcon /> Add job
          </button>
        </div>
      </header>

      {q && (
        <div className="border-b border-slate-200 bg-indigo-50/60 px-4 py-1.5 text-xs text-indigo-800 dark:border-slate-800 dark:bg-indigo-500/10 dark:text-indigo-300 sm:px-6">
          Showing {visibleCount} of {jobs.length} jobs matching “{query.trim()}”
        </div>
      )}

      <main className="thin-scroll min-h-0 flex-1 overflow-x-auto">
        {loading ? (
          <div className="flex h-full items-center justify-center text-sm text-slate-500">Loading…</div>
        ) : (
          <DndContext
            sensors={sensors}
            collisionDetection={closestCorners}
            onDragStart={({ active }) => setActiveId(active.id)}
            onDragEnd={onDragEnd}
            onDragCancel={() => setActiveId(null)}
          >
            <div className="flex h-full min-w-max gap-3 p-4 sm:px-6">
              {columns.map(({ status, jobs: colJobs }) => (
                <Column
                  key={status.id}
                  status={status}
                  jobs={colJobs}
                  filtered={Boolean(q)}
                  sortOrder={sortOrders[status.id] || 'newest'}
                  onToggleSort={() => setSortOrders((o) => ({ ...o, [status.id]: (o[status.id] || 'newest') === 'newest' ? 'oldest' : 'newest' }))}
                  onAdd={() => setForm({ open: true, job: null, status: status.id })}
                  onEdit={(job) => setForm({ open: true, job, status: job.status })}
                  onDelete={askDelete}
                />
              ))}
            </div>
            <DragOverlay dropAnimation={{ duration: 180 }}>
              {activeJob ? <div className="w-[16.5rem]"><CardBody job={activeJob} overlay /></div> : null}
            </DragOverlay>
          </DndContext>
        )}
      </main>

      <JobFormModal
        open={form.open}
        job={form.job}
        initialStatus={form.status}
        resumeOptions={resumeOptions}
        onClose={() => setForm((f) => ({ ...f, open: false }))}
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
