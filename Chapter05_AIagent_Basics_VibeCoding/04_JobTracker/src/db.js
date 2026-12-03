import { openDB } from 'idb';

const DB_NAME = 'job-tracker';
const DB_VERSION = 1;
const STORE = 'jobs';

const dbPromise = openDB(DB_NAME, DB_VERSION, {
  upgrade(db) {
    if (!db.objectStoreNames.contains(STORE)) {
      const store = db.createObjectStore(STORE, { keyPath: 'id' });
      store.createIndex('status', 'status');
    }
  },
});

export async function getAllJobs() {
  return (await dbPromise).getAll(STORE);
}

export async function saveJob(job) {
  await (await dbPromise).put(STORE, job);
  return job;
}

export async function removeJob(id) {
  return (await dbPromise).delete(STORE, id);
}

/** Atomically replace every job (used by JSON import). */
export async function replaceAllJobs(jobs) {
  const db = await dbPromise;
  const tx = db.transaction(STORE, 'readwrite');
  await tx.store.clear();
  await Promise.all(jobs.map((j) => tx.store.put(j)));
  await tx.done;
}
