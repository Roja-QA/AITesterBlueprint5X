import { openDB } from 'idb';
import { upgradeJobRecord } from './services/jobModel.js';
import { normalizeResume, resumeLabel } from './services/resumeModel.js';
import { normalizeQuestion } from './services/questionModel.js';
import { normalizeAnalysis } from './services/analysisModel.js';
import { normalizeOffer } from './services/offerModel.js';

// The database keeps its original name so existing data is found after the CareerFlow rename.
const DB_NAME = 'job-tracker';
export const DB_VERSION = 8;
const JOBS = 'jobs';
const BACKUPS = 'backups';
const SETTINGS = 'settings';
const RESUMES = 'resumes';
const RESUME_FILES = 'resumeFiles';
const QUESTIONS = 'questions';
const ANALYSES = 'analyses';
const OFFERS = 'offers';

export const DB_BLOCKED_EVENT = 'careerflow:db-blocked';

/**
 * Versioned migrations. Each block runs once, in order, inside the upgrade
 * transaction: if any step throws, IndexedDB rolls the whole upgrade back and
 * the database stays at its previous version with its data untouched.
 */
async function migrate(db, oldVersion, tx) {
  if (oldVersion < 1) {
    const jobs = db.createObjectStore(JOBS, { keyPath: 'id' });
    jobs.createIndex('status', 'status');
  }

  if (oldVersion < 2) {
    // v2: CareerFlow fields (source, location, jobDescription, savedAt,
    // appliedAt, statusHistory). Snapshot the old records first.
    db.createObjectStore(BACKUPS, { keyPath: 'id' });
    const jobs = tx.objectStore(JOBS);
    const existing = await jobs.getAll();
    if (existing.length) {
      await tx.objectStore(BACKUPS).put({
        id: `pre-v2-${Date.now()}`,
        fromVersion: oldVersion,
        createdAt: new Date().toISOString(),
        reason: 'Automatic snapshot before the CareerFlow v2 upgrade',
        jobs: existing,
      });
    }
    for (const job of existing) await jobs.put(upgradeJobRecord(job));
  }

  if (oldVersion < 3) {
    // v3: a key-value store for user settings that belong with the data
    // (daily goals). Job records are not changed, so no snapshot is needed;
    // the new optional job fields read as empty on older records.
    db.createObjectStore(SETTINGS, { keyPath: 'key' });
  }

  if (oldVersion >= 2 && oldVersion < 4) {
    // v4: follow-ups become a list per job, each job gets a timeline and an
    // outcome, sources use the new names. Snapshot the v2/v3 records first.
    // (A database created at v1 or v2 in this same upgrade was already
    // converted to the v4 shape by the v2 step above.)
    const jobs = tx.objectStore(JOBS);
    const existing = await jobs.getAll();
    if (existing.length) {
      await tx.objectStore(BACKUPS).put({
        id: `pre-v4-${Date.now()}`,
        fromVersion: oldVersion,
        createdAt: new Date().toISOString(),
        reason: 'Automatic snapshot before the Stage 3 (follow-ups and timeline) upgrade',
        jobs: existing,
      });
    }
    for (const job of existing) await jobs.put(upgradeJobRecord(job));
  }

  if (oldVersion < 5) {
    // v5 (Stage 4): the resume library. Metadata and file bytes are kept in
    // separate stores so listing resumes never loads the files. Job records
    // are not changed: the new optional `resumeId` reads as empty on them.
    const resumes = db.createObjectStore(RESUMES, { keyPath: 'id' });
    resumes.createIndex('familyId', 'familyId');
    db.createObjectStore(RESUME_FILES, { keyPath: 'id' });
  }

  if (oldVersion < 6) {
    // v6 (Stage 5): the personal question bank.
    db.createObjectStore(QUESTIONS, { keyPath: 'id' }).createIndex('category', 'category');
  }

  if (oldVersion >= 4 && oldVersion < 6) {
    // v6: interview rounds. Each job's single interview date becomes its first
    // round. Snapshot the v4/v5 records first. (Databases older than v4 were
    // converted to the current shape, rounds included, by the steps above.)
    const jobs = tx.objectStore(JOBS);
    const existing = await jobs.getAll();
    if (existing.length) {
      await tx.objectStore(BACKUPS).put({
        id: `pre-v6-${Date.now()}`,
        fromVersion: oldVersion,
        createdAt: new Date().toISOString(),
        reason: 'Automatic snapshot before the Stage 5 (interview rounds) upgrade',
        jobs: existing,
      });
    }
    for (const job of existing) await jobs.put(upgradeJobRecord(job));
  }

  if (oldVersion < 7) {
    // v7 (Stage 6): saved Job Match analyses. Nothing else changes.
    db.createObjectStore(ANALYSES, { keyPath: 'id' }).createIndex('jobKey', 'jobKey');
  }

  if (oldVersion < 8) {
    // v8 (Stage 7): job offers, linked to applications by `jobId`. Existing
    // records are not changed; jobs already in the Offer column simply have
    // no offer details until the user adds them.
    db.createObjectStore(OFFERS, { keyPath: 'id' }).createIndex('jobId', 'jobId');
  }
}

let dbPromise;
function getDb() {
  if (!dbPromise) {
    dbPromise = openDB(DB_NAME, DB_VERSION, {
      // idb does not await upgrade(), so an async failure must abort the
      // transaction explicitly; otherwise a half-migrated v2 could commit.
      upgrade: (db, oldVersion, _newVersion, tx) =>
        migrate(db, oldVersion, tx).catch((err) => {
          console.error('CareerFlow database upgrade failed; rolling back.', err);
          tx.abort();
        }),
      // An older tab still has the database open: ask the user to close it.
      blocked: () => window.dispatchEvent(new Event(DB_BLOCKED_EVENT)),
      // A newer version was opened in another tab: let it upgrade, then reload.
      blocking: (_cur, _next, event) => {
        event.target.close();
        window.location.reload();
      },
    });
    dbPromise.catch(() => { dbPromise = undefined; });
  }
  return dbPromise;
}

export async function getAllJobs() {
  return (await getDb()).getAll(JOBS);
}

export async function saveJob(job) {
  await (await getDb()).put(JOBS, job);
  return job;
}

export class JobNotFoundError extends Error {
  constructor() {
    super('This job was deleted in another tab.');
    this.name = 'JobNotFoundError';
  }
}

/**
 * Read-modify-write in one transaction: `mutate` receives the latest stored
 * record, so a change saved meanwhile in another tab is never overwritten
 * by a stale copy held in this tab.
 */
export async function updateJobInDb(id, mutate) {
  const db = await getDb();
  const tx = db.transaction(JOBS, 'readwrite');
  const current = await tx.store.get(id);
  if (!current) {
    await tx.done; // nothing was written; let the transaction finish cleanly
    throw new JobNotFoundError();
  }
  const next = mutate(current);
  await tx.store.put(next);
  await tx.done;
  return next;
}

export async function removeJob(id) {
  return (await getDb()).delete(JOBS, id);
}

/** Atomically replace every job (JSON import). The old set is snapshotted first. */
export async function replaceAllJobs(jobs) {
  const db = await getDb();
  const tx = db.transaction([JOBS, BACKUPS], 'readwrite');
  const previous = await tx.objectStore(JOBS).getAll();
  if (previous.length) {
    await tx.objectStore(BACKUPS).put({
      id: `pre-import-${Date.now()}`,
      fromVersion: DB_VERSION,
      createdAt: new Date().toISOString(),
      reason: 'Automatic snapshot before a JSON import replaced all jobs',
      jobs: previous,
    });
  }
  await tx.objectStore(JOBS).clear();
  await Promise.all(jobs.map((j) => tx.objectStore(JOBS).put(j)));
  await tx.done;
}

export async function getBackups() {
  return (await getDb()).getAll(BACKUPS);
}

/** A stored setting's value, or `fallback` when it has never been saved. */
export async function getSetting(key, fallback = null) {
  const row = await (await getDb()).get(SETTINGS, key);
  return row ? row.value : fallback;
}

export async function putSetting(key, value) {
  await (await getDb()).put(SETTINGS, { key, value, updatedAt: new Date().toISOString() });
  return value;
}

// ---------- Resume library (v5) ----------
export class ResumeNotFoundError extends Error {
  constructor() {
    super('This resume was deleted in another tab.');
    this.name = 'ResumeNotFoundError';
  }
}

export async function getAllResumes() {
  return (await (await getDb()).getAll(RESUMES)).map(normalizeResume).filter(Boolean);
}

/** The stored file: { id, data: ArrayBuffer, type, name }, or undefined if missing. */
export async function getResumeFile(id) {
  return (await getDb()).get(RESUME_FILES, id);
}

/** Save a new version and its file together: both are stored, or neither. */
export async function addResumeToDb(resume, { data, type }) {
  const db = await getDb();
  const tx = db.transaction([RESUMES, RESUME_FILES], 'readwrite');
  await tx.objectStore(RESUME_FILES).put({ id: resume.id, data, type, name: resume.fileName });
  await tx.objectStore(RESUMES).put(resume);
  await tx.done;
  return resume;
}

/** Read-modify-write one version's details against the latest stored record. */
export async function updateResumeInDb(id, mutate) {
  const db = await getDb();
  const tx = db.transaction(RESUMES, 'readwrite');
  const current = await tx.store.get(id);
  if (!current) {
    await tx.done;
    throw new ResumeNotFoundError();
  }
  const next = mutate(normalizeResume(current));
  await tx.store.put(next);
  await tx.done;
  return next;
}

/**
 * Rename every version of a resume, and update the resume name shown on the
 * jobs linked to those versions, in one transaction.
 * Resolves to the number of jobs updated.
 */
export async function renameResumeFamilyInDb(familyId, name, now = new Date()) {
  const db = await getDb();
  const tx = db.transaction([RESUMES, JOBS], 'readwrite');
  const at = now.toISOString();
  const versions = await tx.objectStore(RESUMES).index('familyId').getAll(familyId);
  if (!versions.length) {
    await tx.done;
    throw new ResumeNotFoundError();
  }
  const labels = new Map();
  for (const v of versions) {
    const next = { ...normalizeResume(v), name, updatedAt: at };
    labels.set(next.id, resumeLabel(next));
    await tx.objectStore(RESUMES).put(next);
  }
  let jobsChanged = 0;
  for (const job of await tx.objectStore(JOBS).getAll()) {
    const label = labels.get(job.resumeId);
    if (!label || job.resume === label) continue;
    await tx.objectStore(JOBS).put({ ...job, resume: label, updatedAt: at });
    jobsChanged += 1;
  }
  await tx.done;
  return jobsChanged;
}

/**
 * Delete resume versions and their files. Jobs linked to them are unlinked
 * (`resumeId` cleared) but keep the resume name in `resume`, so their history
 * still says which resume was sent. Resolves to the number of jobs unlinked.
 */
export async function deleteResumesInDb(ids, now = new Date()) {
  const db = await getDb();
  const tx = db.transaction([RESUMES, RESUME_FILES, JOBS], 'readwrite');
  const set = new Set(ids);
  const at = now.toISOString();
  for (const id of ids) {
    await tx.objectStore(RESUMES).delete(id);
    await tx.objectStore(RESUME_FILES).delete(id);
  }
  let jobsChanged = 0;
  for (const job of await tx.objectStore(JOBS).getAll()) {
    if (!set.has(job.resumeId)) continue;
    await tx.objectStore(JOBS).put({ ...job, resumeId: '', updatedAt: at });
    jobsChanged += 1;
  }
  await tx.done;
  return jobsChanged;
}

/** Bytes used by stored resume files (for Settings). */
export async function resumeStorageBytes() {
  const files = await (await getDb()).getAll(RESUME_FILES);
  return files.reduce((n, f) => n + (f.data?.byteLength ?? 0), 0);
}

// ---------- Question bank (v6) ----------
export async function getAllQuestions() {
  return (await (await getDb()).getAll(QUESTIONS)).map(normalizeQuestion).filter(Boolean);
}

export async function putQuestion(question) {
  await (await getDb()).put(QUESTIONS, question);
  return question;
}

export async function deleteQuestionInDb(id) {
  return (await getDb()).delete(QUESTIONS, id);
}

/** Add or replace several questions at once (restoring a backup). Questions not in the list are kept. */
export async function putQuestions(list) {
  const db = await getDb();
  const tx = db.transaction(QUESTIONS, 'readwrite');
  await Promise.all(list.map((q) => tx.store.put(q)));
  await tx.done;
}

// ---------- Job Match analyses (v7) ----------
export async function getAllAnalyses() {
  return (await (await getDb()).getAll(ANALYSES)).map(normalizeAnalysis).filter(Boolean);
}

export async function putAnalysis(analysis) {
  await (await getDb()).put(ANALYSES, analysis);
  return analysis;
}

export async function deleteAnalysesInDb(ids) {
  const db = await getDb();
  const tx = db.transaction(ANALYSES, 'readwrite');
  await Promise.all(ids.map((id) => tx.store.delete(id)));
  await tx.done;
}

/** Add or replace several analyses (restoring a backup). Others are kept. */
export async function putAnalyses(list) {
  const db = await getDb();
  const tx = db.transaction(ANALYSES, 'readwrite');
  await Promise.all(list.map((a) => tx.store.put(a)));
  await tx.done;
}

// ---------- Offers (v8) ----------
export async function getAllOffers() {
  return (await (await getDb()).getAll(OFFERS)).map(normalizeOffer).filter(Boolean);
}

export class OfferNotFoundError extends Error {
  constructor() {
    super('This offer was deleted in another tab.');
    this.name = 'OfferNotFoundError';
  }
}

export async function putOffer(offer) {
  await (await getDb()).put(OFFERS, offer);
  return offer;
}

/** Read-modify-write against the latest stored record, so another tab's change isn't lost. */
export async function updateOfferInDb(id, mutate) {
  const db = await getDb();
  const tx = db.transaction(OFFERS, 'readwrite');
  const current = await tx.store.get(id);
  if (!current) {
    await tx.done;
    throw new OfferNotFoundError();
  }
  const next = mutate(normalizeOffer(current));
  await tx.store.put(next);
  await tx.done;
  return next;
}

export async function deleteOfferInDb(id) {
  return (await getDb()).delete(OFFERS, id);
}

/** Add or replace several offers (restoring a backup). Others are kept. */
export async function putOffers(list) {
  const db = await getDb();
  const tx = db.transaction(OFFERS, 'readwrite');
  await Promise.all(list.map((o) => tx.store.put(o)));
  await tx.done;
}
