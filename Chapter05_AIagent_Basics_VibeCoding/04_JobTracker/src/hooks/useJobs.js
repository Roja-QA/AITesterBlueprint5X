import { useCallback, useEffect, useState } from 'react';
import { DB_BLOCKED_EVENT, getAllJobs, removeJob, replaceAllJobs, saveJob } from '../db.js';

/**
 * Jobs state backed by IndexedDB. Writes are optimistic; on failure the
 * state is reloaded from the database so the UI never shows unsaved data.
 */
export function useJobs(notify) {
  const [jobs, setJobs] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | blocked | ready | error
  const [error, setError] = useState('');

  const resync = useCallback(() => getAllJobs().then(setJobs).catch(() => {}), []);

  useEffect(() => {
    const onBlocked = () => setStatus((s) => (s === 'loading' ? 'blocked' : s));
    window.addEventListener(DB_BLOCKED_EVENT, onBlocked);
    getAllJobs()
      .then((all) => { setJobs(all); setStatus('ready'); })
      .catch((e) => { setError(e?.message || String(e)); setStatus('error'); });
    return () => window.removeEventListener(DB_BLOCKED_EVENT, onBlocked);
  }, []);

  const upsert = useCallback(async (job) => {
    setJobs((prev) => (prev.some((j) => j.id === job.id) ? prev.map((j) => (j.id === job.id ? job : j)) : [...prev, job]));
    try {
      await saveJob(job);
      return true;
    } catch (e) {
      notify(`Save failed: ${e.message}`, 'error');
      resync();
      return false;
    }
  }, [notify, resync]);

  const remove = useCallback(async (id) => {
    setJobs((prev) => prev.filter((j) => j.id !== id));
    try {
      await removeJob(id);
      return true;
    } catch (e) {
      notify(`Delete failed: ${e.message}`, 'error');
      resync();
      return false;
    }
  }, [notify, resync]);

  const replaceAll = useCallback(async (next) => {
    try {
      await replaceAllJobs(next);
      setJobs(next);
      return true;
    } catch (e) {
      notify(`Import failed: ${e.message}`, 'error');
      return false;
    }
  }, [notify]);

  return { jobs, status, error, upsert, remove, replaceAll };
}
