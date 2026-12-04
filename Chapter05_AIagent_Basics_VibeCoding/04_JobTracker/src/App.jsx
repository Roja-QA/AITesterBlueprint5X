import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DB_VERSION } from './db.js';
import { allFollowUps, completeFollowUp, createJob, moveJob, normalizeImportedJob, todayISO, updateJob } from './services/jobModel.js';
import { EMPTY_FILTERS } from './services/filters.js';
import { normalizeGoals } from './services/analytics.js';
import { resumeUsage } from './services/resumeModel.js';
import { useJobs } from './hooks/useJobs.js';
import { useResumes } from './hooks/useResumes.js';
import { GOALS_KEY, useGoals } from './hooks/useGoals.js';
import { useHashRoute } from './hooks/useHashRoute.js';
import { useToday } from './hooks/useToday.js';
import { usePersistentStorage } from './hooks/usePersistentStorage.js';
import { DEFAULT_ROUTE, READY_ROUTES, ROUTE_ALIASES } from './routes.js';
import AppShell from './components/layout/AppShell.jsx';
import OverviewPage from './pages/OverviewPage.jsx';
import ApplicationsPage from './pages/ApplicationsPage.jsx';
import WishlistPage from './pages/WishlistPage.jsx';
import SettingsPage from './pages/SettingsPage.jsx';
import FollowUpsPage from './pages/FollowUpsPage.jsx';
import ResumesPage from './pages/ResumesPage.jsx';
import JobPanel from './components/JobPanel.jsx';
import JobFormModal from './components/JobFormModal.jsx';
import ConfirmDialog from './components/ConfirmDialog.jsx';
import FollowUpDoneDialog from './components/FollowUpDoneDialog.jsx';
import GoalsDialog from './components/dashboard/GoalsDialog.jsx';

function useTheme() {
  const [theme, setTheme] = useState(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'));
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    localStorage.setItem('jt-theme', theme);
  }, [theme]);
  return [theme, setTheme];
}

const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;
const ROUTE_IDS = READY_ROUTES.map((r) => r.id);

export default function App() {
  const [toast, setToast] = useState(null);
  const notify = useCallback((msg, tone = 'ok') => setToast({ msg, tone, key: Date.now() }), []);
  const { jobs, status: dbStatus, error: dbError, add, update, remove, replaceAll, reload: reloadJobs } = useJobs(notify);
  const { goals, save: saveGoals } = useGoals(dbStatus === 'ready', notify);
  const library = useResumes(dbStatus === 'ready', notify);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [followUpTarget, setFollowUpTarget] = useState(null); // { jobId, followUpId? }
  const [panelId, setPanelId] = useState(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const panelJob = panelId ? jobs.find((j) => j.id === panelId) ?? null : null;
  const followUpJob = followUpTarget ? jobs.find((j) => j.id === followUpTarget.jobId) ?? null : null;

  // Re-renders every page when the date changes, so follow-up labels and counts stay current.
  const today = useToday();
  const [route, navigate] = useHashRoute(ROUTE_IDS, DEFAULT_ROUTE, ROUTE_ALIASES);
  const [query, setQuery] = useState('');
  const [form, setForm] = useState({ open: false, job: null, status: 'wishlist' });
  const [confirm, setConfirm] = useState(null); // { title, message, confirmLabel, tone, onConfirm }
  const [theme, setTheme] = useTheme();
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
  const openEdit = useCallback((job) => openForm(job.status, job), [openForm]);

  // "/" focuses search, "n" opens the new-job form
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || form.open || confirm || goalsOpen || followUpTarget || panelId) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser/OS shortcuts alone
      if (document.querySelector('[role=dialog]')) return; // e.g. the mobile menu is open
      if (e.key === '/' && route === 'applications') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'n') { e.preventDefault(); openForm('wishlist'); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [form.open, confirm, goalsOpen, followUpTarget, panelId, route, openForm]);

  // The panel closes if its job is deleted (here or in another tab).
  useEffect(() => {
    if (panelId && dbStatus === 'ready' && !panelJob) setPanelId(null);
  }, [panelId, panelJob, dbStatus]);

  // Sidebar badge: follow-ups due today or overdue on open applications.
  const followUpBadge = useMemo(() => {
    let overdue = 0;
    let due = 0;
    for (const { bucket } of allFollowUps(jobs, today)) {
      if (bucket === 'overdue') overdue += 1;
      if (bucket === 'today') due += 1;
    }
    const parts = [overdue && `${overdue} overdue`, due && `${due} due today`].filter(Boolean).join(', ');
    return { count: overdue + due, urgent: overdue > 0, title: parts ? `follow-ups: ${parts}` : '' };
  }, [jobs, today]);

  // Suggestions come only from resume names the user has actually entered.
  const resumeOptions = useMemo(() => {
    const set = new Set();
    jobs.forEach((j) => j.resume && set.add(j.resume));
    return [...set].sort((a, b) => a.localeCompare(b));
  }, [jobs]);

  // Resume library: usage per version, and lookups for the form and panel.
  const resumeUsageMap = useMemo(() => resumeUsage(jobs), [jobs]);
  const resumeById = useMemo(() => new Map(library.resumes.map((r) => [r.id, r])), [library.resumes]);

  // Renaming or deleting a resume also changes linked jobs in the database: re-read them.
  const renameResume = async (familyId, name) => {
    const changed = await library.rename(familyId, name);
    if (changed) await reloadJobs();
    return changed;
  };
  const removeResumes = async (ids) => {
    const changed = await library.remove(ids);
    if (changed) await reloadJobs();
    return changed;
  };

  // ----- CRUD -----
  /** `changes` holds only the fields edited in the form, applied to the latest stored record. */
  const handleSave = async (data, changes, note = '') => {
    const original = form.job;
    closeForm();
    if (!original) {
      const job = createJob(data);
      if (await add(job)) notify(`Added ${job.company}`);
      return;
    }
    if (!Object.keys(changes).length && !note) return;
    const now = new Date();
    if (await update(original.id, (latest) => updateJob(latest, changes, now, { note }))) notify('Job updated');
  };

  const handleMove = useCallback(async (job, status) => {
    const now = new Date();
    const ok = await update(job.id, (latest) => moveJob(latest, status, now));
    return ok;
  }, [update]);

  const handleMarkApplied = async (job, status) => {
    if (await handleMove(job, status)) notify(`${job.company} moved to Applied`);
  };

  const handleFollowUpDone = async (job, followUpId, details) => {
    setFollowUpTarget(null);
    const now = new Date();
    if (await update(job.id, (latest) => completeFollowUp(latest, followUpId, details, now))) notify(`Follow-up recorded for ${job.company}`);
  };

  /** Save a change made in the details panel or the follow-ups page: `mutate(latest, now)`. */
  const applyTo = useCallback(async (jobId, mutate, message) => {
    const now = new Date();
    const ok = await update(jobId, (latest) => mutate(latest, now));
    if (ok && message) notify(message);
    return ok;
  }, [update, notify]);

  const openDetails = useCallback((job) => setPanelId(job.id), []);
  const editFromPanel = (job) => {
    setPanelId(null);
    openEdit(jobs.find((j) => j.id === job.id) ?? job);
  };

  const handleSaveGoals = async (next) => {
    setGoalsOpen(false);
    if (await saveGoals(next)) notify('Daily goals saved');
  };

  const openJobById = (id) => {
    if (jobs.some((j) => j.id === id)) setPanelId(id);
  };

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
    const payload = { app: 'careerflow', version: DB_VERSION, exportedAt: new Date().toISOString(), jobs, settings: { [GOALS_KEY]: goals } };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `careerflow-backup-${todayISO()}.json` });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify(`Exported ${plural(jobs.length, 'job')}`);
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    let records;
    let importedGoals = null;
    try {
      const parsed = JSON.parse(await file.text());
      records = Array.isArray(parsed) ? parsed : parsed?.jobs;
      // Backups from v3 on also carry daily goals; older ones leave goals unchanged.
      const fileGoals = parsed?.settings?.[GOALS_KEY];
      if (fileGoals && typeof fileGoals === 'object' && !Array.isArray(fileGoals)) importedGoals = normalizeGoals(fileGoals);
      if (!Array.isArray(records)) throw new Error('No "jobs" array found');
    } catch (err) {
      notify(`Import failed: ${err.message}`, 'error');
      return;
    }
    // Accepts Job Tracker v1 and CareerFlow backups; duplicate ids keep the last record.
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
      message: `${action}${importedGoals ? ' Your daily goals are restored from the file too.' : ''}${skipped ? ` ${skipped} record(s) will be skipped.` : ''}${jobs.length ? ' A snapshot of your current data is kept in the database.' : ''}`,
      confirmLabel: 'Replace data',
      tone: 'primary',
      onConfirm: async () => {
        setConfirm(null);
        if (!(await replaceAll(valid))) return;
        if (importedGoals) await saveGoals(importedGoals);
        notify(`Imported ${plural(valid.length, 'job')}`);
      },
    });
  };

  const onFollowUpDone = useCallback((job, followUpId) => setFollowUpTarget({ jobId: job.id, followUpId }), []);
  const pageProps = { jobs, onAdd: openForm, onEdit: openEdit, onDelete: askDelete, onFollowUpDone, onDetails: openDetails };

  return (
    <AppShell
      route={route}
      onNavigate={navigate}
      onAddJob={() => openForm('wishlist')}
      theme={theme}
      onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
      storage={storage}
      badges={{ 'follow-ups': followUpBadge }}
    >
      <main className="flex min-h-0 flex-1 flex-col" id="main">
        {dbStatus === 'loading' && <div className="flex flex-1 items-center justify-center text-sm text-slate-500">Loading your jobs…</div>}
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
        {dbStatus === 'ready' && route === 'overview' && (
          <OverviewPage jobs={jobs} goals={goals} onEditGoals={() => setGoalsOpen(true)} onAdd={openForm} onOpenJob={openJobById} />
        )}
        {dbStatus === 'ready' && route === 'applications' && (
          <ApplicationsPage ref={searchRef} {...pageProps} query={query} onQueryChange={setQuery} filters={filters} onFiltersChange={setFilters} onMove={handleMove} />
        )}
        {dbStatus === 'ready' && route === 'follow-ups' && (
          <FollowUpsPage jobs={jobs} onDetails={openDetails} onFollowUpDone={onFollowUpDone} onApplyTo={applyTo} />
        )}
        {dbStatus === 'ready' && route === 'wishlist' && <WishlistPage {...pageProps} onMove={handleMarkApplied} />}
        {dbStatus === 'ready' && route === 'resumes' && (
          <ResumesPage
            resumes={library.resumes}
            status={library.status}
            jobs={jobs}
            usage={resumeUsageMap}
            onAdd={library.add}
            onUpdate={library.update}
            onRename={renameResume}
            onRemove={removeResumes}
            requestConfirm={setConfirm}
            notify={notify}
            onDetails={openDetails}
          />
        )}
        {dbStatus === 'ready' && route === 'settings' && (
          <SettingsPage
            theme={theme}
            onThemeChange={setTheme}
            onExport={handleExport}
            onImport={() => fileRef.current?.click()}
            storage={storage}
            jobCount={jobs.length}
          />
        )}
      </main>

      <input ref={fileRef} type="file" accept="application/json,.json" className="hidden" onChange={handleImportFile} aria-hidden="true" tabIndex={-1} />

      <JobFormModal
        open={form.open}
        job={form.job}
        initialStatus={form.status}
        jobs={jobs}
        resumeOptions={resumeOptions}
        resumes={library.resumes}
        onClose={closeForm}
        onSave={handleSave}
      />

      <JobPanel job={panelJob} resumeById={resumeById} onClose={() => setPanelId(null)} onEdit={editFromPanel} onApply={(mutate, message) => applyTo(panelId, mutate, message)} />
      <FollowUpDoneDialog job={followUpJob} followUpId={followUpTarget?.followUpId} onConfirm={handleFollowUpDone} onClose={() => setFollowUpTarget(null)} />
      <GoalsDialog open={goalsOpen} goals={goals} onSave={handleSaveGoals} onClose={() => setGoalsOpen(false)} />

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
    </AppShell>
  );
}
