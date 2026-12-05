import { useCallback, useEffect, useRef, useState } from 'react';
import { DB_BLOCKED_EVENT, JobNotFoundError, getAllJobs, removeJob, replaceAllJobs, saveJob, updateJobInDb } from '../db.js';

const CHANNEL = 'careerflow-jobs';

/**
 * Jobs state backed by IndexedDB.
 * - Writes are optimistic; on failure the state is reloaded from the database.
 * - Updates are read-modify-write against the latest stored record.
 * - Other open tabs are told about every change and reload their copy.
 */
export function useJobs(notify) {
  const [jobs, setJobs] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | blocked | ready | error
  const [error, setError] = useState('');
  const channelRef = useRef(null);

  const resync = useCallback(() => getAllJobs().then(setJobs).catch(() => {}), []);
  const broadcast = useCallback(() => channelRef.current?.postMessage({ type: 'jobs-changed' }), []);

  useEffect(() => {
    const onBlocked = () => setStatus((s) => (s === 'loading' ? 'blocked' : s));
    window.addEventListener(DB_BLOCKED_EVENT, onBlocked);
    getAllJobs()
      .then((all) => { setJobs(all); setStatus('ready'); })
      .catch((e) => { setError(e?.message || String(e)); setStatus('error'); });

    let channel;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = (e) => e.data?.type === 'jobs-changed' && resync();
      channelRef.current = channel;
    }
    return () => {
      window.removeEventListener(DB_BLOCKED_EVENT, onBlocked);
      channel?.close();
      channelRef.current = null;
    };
  }, [resync]);

  const replaceLocal = (job) => setJobs((prev) => (prev.some((j) => j.id === job.id) ? prev.map((j) => (j.id === job.id ? job : j)) : [...prev, job]));

  /** Insert a brand-new job. */
  const add = useCallback(async (job) => {
    replaceLocal(job);
    try {
      await saveJob(job);
      broadcast();
      return true;
    } catch (e) {
      notify(`Save failed: ${e.message}`, 'error');
      resync();
      return false;
    }
  }, [notify, resync, broadcast]);

  /** Change an existing job: `mutate(latestStoredJob) => nextJob`. */
  const update = useCallback(async (id, mutate) => {
    setJobs((prev) => prev.map((j) => (j.id === id ? mutate(j) : j)));
    try {
      const saved = await updateJobInDb(id, mutate);
      replaceLocal(saved);
      broadcast();
      return true;
    } catch (e) {
      notify(e instanceof JobNotFoundError ? `Not saved: ${e.message}` : `Save failed: ${e.message}`, 'error');
      resync();
      return false;
    }
  }, [notify, resync, broadcast]);

  const remove = useCallback(async (id) => {
    setJobs((prev) => prev.filter((j) => j.id !== id));
    try {
      await removeJob(id);
      broadcast();
      return true;
    } catch (e) {
      notify(`Delete failed: ${e.message}`, 'error');
      resync();
      return false;
    }
  }, [notify, resync, broadcast]);

  const replaceAll = useCallback(async (next) => {
    try {
      await replaceAllJobs(next);
      setJobs(next);
      broadcast();
      return true;
    } catch (e) {
      notify(`Import failed: ${e.message}`, 'error');
      return false;
    }
  }, [notify, broadcast]);

  /** Re-read every job after another part of the app changed them in the database (e.g. a resume rename), and tell other tabs. */
  const reload = useCallback(async () => {
    await resync();
    broadcast();
  }, [resync, broadcast]);

  return { jobs, status, error, add, update, remove, replaceAll, reload };
}
