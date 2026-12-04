import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { DB_VERSION } from './db.js';
import { allFollowUps, completeFollowUp, createJob, isOpenJob, moveJob, normalizeImportedJob, setOutcome, todayISO, updateJob } from './services/jobModel.js';
import { EMPTY_FILTERS } from './services/filters.js';
import { normalizeGoals } from './services/analytics.js';
import { resumeUsage } from './services/resumeModel.js';
import { allRounds, removeRound, roundTitle } from './services/interviewModel.js';
import { createQuestion, findDuplicateQuestion, normalizeQuestion } from './services/questionModel.js';
import { normalizeAnalysis } from './services/analysisModel.js';
import {
  OFFER_STATUS_BY_ID, PRIORITIES_KEY, createOffer, expiryState, normalizeOffer, normalizePriorities, outcomeForOfferStatus, setDecision, setOfferStatus, updateOffer,
} from './services/offerModel.js';
import { useJobs } from './hooks/useJobs.js';
import { useResumes } from './hooks/useResumes.js';
import { useQuestions } from './hooks/useQuestions.js';
import { useAnalyses } from './hooks/useAnalyses.js';
import { useOffers } from './hooks/useOffers.js';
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
import InterviewsPage from './pages/InterviewsPage.jsx';
import PrepPage from './pages/PrepPage.jsx';
// The analyzer (PDF reader, skill list, matching rules) loads only when its page is opened.
const MatchPage = lazy(() => import('./pages/MatchPage.jsx'));
const OffersPage = lazy(() => import('./pages/OffersPage.jsx'));
import RoundDialog from './components/interviews/RoundDialog.jsx';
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
  const questionBank = useQuestions(dbStatus === 'ready', notify);
  const matchHistory = useAnalyses(dbStatus === 'ready', notify);
  const offerBook = useOffers(dbStatus === 'ready', notify);
  const [roundTarget, setRoundTarget] = useState(null); // { jobId, roundId|null, tab }
  const [goalsOpen, setGoalsOpen] = useState(false);
  const [followUpTarget, setFollowUpTarget] = useState(null); // { jobId, followUpId? }
  const [panelId, setPanelId] = useState(null);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const panelJob = panelId ? jobs.find((j) => j.id === panelId) ?? null : null;
  const roundJob = roundTarget ? jobs.find((j) => j.id === roundTarget.jobId) ?? null : null;
  const roundItem = roundJob && roundTarget.roundId ? (roundJob.interviews || []).find((r) => r.id === roundTarget.roundId) ?? null : null;
  const roundMissing = Boolean(roundTarget) && (!roundJob || (roundTarget.roundId && !roundItem));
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
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || form.open || confirm || goalsOpen || followUpTarget || panelId || roundTarget) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return; // leave browser/OS shortcuts alone
      if (document.querySelector('[role=dialog]')) return; // e.g. the mobile menu is open
      if (e.key === '/' && route === 'applications') { e.preventDefault(); searchRef.current?.focus(); }
      if (e.key === 'n') { e.preventDefault(); openForm('wishlist'); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [form.open, confirm, goalsOpen, followUpTarget, panelId, roundTarget, route, openForm]);

  // The panel closes if its job is deleted (here or in another tab).
  useEffect(() => {
    if (panelId && dbStatus === 'ready' && !panelJob) setPanelId(null);
  }, [panelId, panelJob, dbStatus]);

  // The round dialog closes if its job or round is deleted (here or in another tab).
  useEffect(() => {
    if (dbStatus === 'ready' && roundMissing) setRoundTarget(null);
  }, [roundMissing, dbStatus]);

  // Sidebar badge: interviews today, and past rounds still marked Scheduled.
  const interviewBadge = useMemo(() => {
    let stale = 0;
    let due = 0;
    for (const { bucket } of allRounds(jobs, new Date(), isOpenJob)) {
      if (bucket === 'needs_update') stale += 1;
      if (bucket === 'today') due += 1;
    }
    const parts = [due && `${due} today`, stale && `${stale} need an update`].filter(Boolean).join(', ');
    return { count: stale + due, urgent: false, title: parts ? `interviews: ${parts}` : '' };
  }, [jobs, today]);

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

  // Sidebar badge: open offers that expire within 3 days, or whose expiry date has passed.
  const offerBadge = useMemo(() => {
    let passed = 0;
    let soon = 0;
    for (const o of offerBook.offers) {
      const e = expiryState(o, today, 3);
      if (e?.kind === 'passed') passed += 1;
      else if (e) soon += 1;
    }
    const parts = [soon && `${soon} expiring soon`, passed && `${passed} past expiry`].filter(Boolean).join(', ');
    return { count: passed + soon, urgent: soon > 0, title: parts ? `offers: ${parts}` : '' };
  }, [offerBook.offers, today]);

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

  // ----- Interview rounds and question bank -----
  const askRemoveRound = (job, round) =>
    setConfirm({
      title: 'Remove this interview round?',
      message: `${roundTitle(round)} at ${job.company}, with its notes and reschedule history, will be removed. The application's timeline keeps a record that it was removed.`,
      confirmLabel: 'Remove round',
      tone: 'danger',
      onConfirm: async () => {
        setConfirm(null);
        if (await applyTo(job.id, (latest, now) => removeRound(latest, round.id, now), `${roundTitle(round)} removed`)) setRoundTarget(null);
      },
    });

  /** Save a question noted on a round into the bank; returns true when it is there. */
  const addToBank = async (form) => {
    const dup = findDuplicateQuestion(questionBank.questions, form);
    if (dup) {
      notify(`Already in your question bank under ${dup.category}`);
      return true;
    }
    const q = createQuestion(form);
    const ok = await questionBank.save(q);
    if (ok) notify(`Added to ${q.category} questions`);
    return ok;
  };
  // ----- Offers -----
  /**
   * Keep the linked application in step with an offer that was just saved:
   * a newly linked application moves to the Offer column, and accepting or
   * declining sets its outcome. Each change is added to its timeline.
   */
  const syncJobWithOffer = async (prev, next) => {
    if (!next.jobId || !jobs.some((j) => j.id === next.jobId)) return '';
    const newLink = !prev || prev.jobId !== next.jobId;
    const statusChanged = Boolean(prev) && prev.status !== next.status;
    if (!newLink && !statusChanged) return '';
    const label = OFFER_STATUS_BY_ID[next.status].label;
    const messages = [];
    const ok = await update(next.jobId, (latest) => {
      const now = new Date();
      let j = latest;
      if (newLink && j.status !== 'offer') {
        j = updateJob(j, { status: 'offer' }, now, { note: 'Offer details added in My Offers' });
        messages.push('moved to Offer');
      }
      const target = outcomeForOfferStatus(next.status);
      if (target && j.outcome !== target) {
        j = setOutcome(j, target, now, `Offer ${label.toLowerCase()} (recorded in My Offers)`);
        messages.push(`outcome set to Offer ${label}`);
      } else if (!target && statusChanged && outcomeForOfferStatus(prev.status) && j.outcome === outcomeForOfferStatus(prev.status)) {
        j = setOutcome(j, 'in_progress', now, `Offer set back to ${label} (recorded in My Offers)`);
        messages.push('outcome set back to In Progress');
      }
      if (statusChanged && next.status === 'expired') j = updateJob(j, {}, now, { note: 'Offer expired (recorded in My Offers)' });
      return j;
    });
    return ok && messages.length ? `; application ${messages.join(', ')}` : '';
  };

  const offerActions = {
    create: async (form) => {
      const offer = createOffer(form);
      if (!(await offerBook.add(offer))) return false;
      notify(`Offer from ${offer.company} added${await syncJobWithOffer(null, offer)}`);
      return true;
    },
    edit: async (offer, form) => {
      const next = await offerBook.update(offer.id, (latest) => updateOffer(latest, form));
      if (!next) return false;
      notify(`Offer saved${await syncJobWithOffer(offer, next)}`);
      return true;
    },
    setStatus: (offer, status) => {
      const apply = async () => {
        const next = await offerBook.update(offer.id, (latest) => setOfferStatus(latest, status));
        if (next) notify(`${offer.company}: ${OFFER_STATUS_BY_ID[status].label}${await syncJobWithOffer(offer, next)}`);
      };
      const other = offerBook.offers.find((o) => o.id !== offer.id && o.status === 'accepted');
      if (status === 'accepted' && other) {
        setConfirm({
          title: 'Accept this offer too?',
          message: `You have already marked the offer from ${other.company} as accepted. Accepting ${offer.company} as well keeps both; set the other one to Declined if it no longer stands.`,
          confirmLabel: 'Mark accepted',
          tone: 'primary',
          onConfirm: () => { setConfirm(null); apply(); },
        });
        return;
      }
      apply();
    },
    decide: async (offer, decision) => {
      const next = await offerBook.update(offer.id, (latest) => setDecision(latest, decision));
      if (next) notify('Decision notes saved');
      return Boolean(next);
    },
    remove: async (offer) => {
      const ok = await offerBook.remove(offer.id);
      if (ok) notify('Offer deleted');
      return ok;
    },
  };
  const savePriorities = async (list) => {
    const ok = await offerBook.savePriorities(list);
    if (ok) notify('Priorities saved');
    return ok;
  };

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
    const payload = { app: 'careerflow', version: DB_VERSION, exportedAt: new Date().toISOString(), jobs, questions: questionBank.questions, analyses: matchHistory.analyses, offers: offerBook.offers, settings: { [GOALS_KEY]: goals, ...(offerBook.customPriorities ? { [PRIORITIES_KEY]: offerBook.priorities } : {}) } };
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
    let importedQuestions = [];
    let importedAnalyses = [];
    let importedOffers = [];
    let importedPriorities = null;
    try {
      const parsed = JSON.parse(await file.text());
      records = Array.isArray(parsed) ? parsed : parsed?.jobs;
      // Backups from v3 on also carry daily goals; older ones leave goals unchanged.
      const fileGoals = parsed?.settings?.[GOALS_KEY];
      if (fileGoals && typeof fileGoals === 'object' && !Array.isArray(fileGoals)) importedGoals = normalizeGoals(fileGoals);
      if (!Array.isArray(records)) throw new Error('No "jobs" array found');
      // Backups from v6 on also carry the question bank; it is merged, never cleared.
      if (Array.isArray(parsed?.questions)) importedQuestions = parsed.questions.map(normalizeQuestion).filter(Boolean);
      // Backups from v7 on also carry saved Job Match analyses; merged the same way.
      if (Array.isArray(parsed?.analyses)) importedAnalyses = parsed.analyses.map(normalizeAnalysis).filter(Boolean);
      // Backups from v8 on also carry offers (merged) and your offer priorities.
      if (Array.isArray(parsed?.offers)) importedOffers = parsed.offers.map(normalizeOffer).filter(Boolean);
      importedPriorities = normalizePriorities(parsed?.settings?.[PRIORITIES_KEY]);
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
      message: `${action}${importedGoals ? ' Your daily goals are restored from the file too.' : ''}${importedQuestions.length ? ` ${plural(importedQuestions.length, 'interview question')} will be added to (or updated in) your question bank.` : ''}${importedAnalyses.length ? ` ${importedAnalyses.length} saved job match ${importedAnalyses.length === 1 ? 'analysis' : 'analyses'} will be added.` : ''}${importedOffers.length ? ` ${plural(importedOffers.length, 'offer')} will be added to (or updated in) My Offers.` : ''}${skipped ? ` ${skipped} record(s) will be skipped.` : ''}${jobs.length ? ' A snapshot of your current data is kept in the database.' : ''}`,
      confirmLabel: 'Replace data',
      tone: 'primary',
      onConfirm: async () => {
        setConfirm(null);
        if (!(await replaceAll(valid))) return;
        if (importedGoals) await saveGoals(importedGoals);
        if (importedQuestions.length) await questionBank.upsertMany(importedQuestions);
        if (importedAnalyses.length) await matchHistory.upsertMany(importedAnalyses);
        if (importedOffers.length) await offerBook.upsertMany(importedOffers);
        if (importedPriorities) await offerBook.savePriorities(importedPriorities);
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
      badges={{ 'follow-ups': followUpBadge, interviews: interviewBadge, offers: offerBadge }}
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
          <OverviewPage jobs={jobs} offers={offerBook.offers} goals={goals} onEditGoals={() => setGoalsOpen(true)} onAdd={openForm} onOpenJob={openJobById} onOpenOffers={() => navigate('offers')} />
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
        {dbStatus === 'ready' && route === 'interviews' && (
          <InterviewsPage jobs={jobs} today={today} onOpenRound={setRoundTarget} onDetails={openDetails} />
        )}
        {dbStatus === 'ready' && route === 'prep' && (
          <PrepPage
            questions={questionBank.questions}
            status={questionBank.status}
            jobs={jobs}
            onSave={questionBank.save}
            onRemove={questionBank.remove}
            requestConfirm={setConfirm}
            notify={notify}
            onOpenRound={setRoundTarget}
          />
        )}
        {dbStatus === 'ready' && route === 'match' && (
          <Suspense fallback={<div className="flex flex-1 items-center justify-center text-sm text-slate-500">Loading the Job Match Analyzer…</div>}>
          <MatchPage
            jobs={jobs}
            resumes={library.resumes}
            resumesStatus={library.status}
            analyses={matchHistory.analyses}
            analysesStatus={matchHistory.status}
            onSave={matchHistory.save}
            onRemove={matchHistory.remove}
            requestConfirm={setConfirm}
            notify={notify}
            onNavigate={navigate}
          />
          </Suspense>
        )}
        {dbStatus === 'ready' && route === 'offers' && (
          <Suspense fallback={<div className="flex flex-1 items-center justify-center text-sm text-slate-500">Loading My Offers…</div>}>
          <OffersPage
            offers={offerBook.offers}
            priorities={offerBook.priorities}
            status={offerBook.status}
            jobs={jobs}
            today={today}
            actions={offerActions}
            onSavePriorities={savePriorities}
            requestConfirm={setConfirm}
            onDetails={openDetails}
            onApplyTo={applyTo}
          />
          </Suspense>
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

      <JobPanel
        job={panelJob}
        resumeById={resumeById}
        offer={panelJob ? offerBook.offers.find((o) => o.jobId === panelJob.id) ?? null : null}
        onClose={() => setPanelId(null)}
        onEdit={editFromPanel}
        onApply={(mutate, message) => applyTo(panelId, mutate, message)}
        onOpenRound={setRoundTarget}
        onOpenOffers={() => { setPanelId(null); navigate('offers'); }}
      />
      <RoundDialog
        target={roundJob && !roundMissing ? { job: roundJob, round: roundItem, tab: roundTarget.tab } : null}
        onApply={applyTo}
        onDelete={askRemoveRound}
        onAddToBank={addToBank}
        onClose={() => setRoundTarget(null)}
      />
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
