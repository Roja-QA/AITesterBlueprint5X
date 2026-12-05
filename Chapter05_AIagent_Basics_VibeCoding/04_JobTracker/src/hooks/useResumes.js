import { useCallback, useEffect, useRef, useState } from 'react';
import { ResumeNotFoundError, addResumeToDb, deleteResumesInDb, getAllResumes, renameResumeFamilyInDb, updateResumeInDb } from '../db.js';

const CHANNEL = 'careerflow-resumes';

/** A save error in words the user can act on. */
export function describeSaveError(e) {
  if (e instanceof ResumeNotFoundError) return e.message;
  if (e?.name === 'QuotaExceededError') return 'There isn’t enough browser storage for this file. Delete resumes you no longer need, or free up disk space, and try again.';
  return e?.message || String(e);
}

/**
 * The resume library, backed by IndexedDB and kept in step across tabs.
 * Every method returns a result instead of throwing; failures are reported
 * through `notify` and the list is re-read from the database.
 * `enabled` waits until the jobs have opened (and upgraded) the database.
 */
export function useResumes(enabled, notify) {
  const [resumes, setResumes] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const channelRef = useRef(null);

  const resync = useCallback(() => getAllResumes().then((all) => { setResumes(all); setStatus('ready'); }).catch(() => setStatus('error')), []);
  const broadcast = useCallback(() => channelRef.current?.postMessage({ type: 'resumes-changed' }), []);

  useEffect(() => {
    if (!enabled) return undefined;
    resync();
    let channel;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = (e) => e.data?.type === 'resumes-changed' && resync();
      channelRef.current = channel;
    }
    return () => {
      channel?.close();
      channelRef.current = null;
    };
  }, [enabled, resync]);

  const fail = useCallback((prefix, e) => {
    notify(`${prefix}: ${describeSaveError(e)}`, 'error');
    resync();
  }, [notify, resync]);

  /** Store a new version and its file. Resolves to true when saved. */
  const add = useCallback(async (resume, file) => {
    try {
      await addResumeToDb(resume, file);
      setResumes((prev) => [...prev, resume]);
      broadcast();
      return true;
    } catch (e) {
      fail('Upload failed', e);
      return false;
    }
  }, [broadcast, fail]);

  /** Change one version: `mutate(latestStoredResume) => next`. */
  const update = useCallback(async (id, mutate) => {
    try {
      const saved = await updateResumeInDb(id, mutate);
      setResumes((prev) => prev.map((r) => (r.id === id ? saved : r)));
      broadcast();
      return true;
    } catch (e) {
      fail('Not saved', e);
      return false;
    }
  }, [broadcast, fail]);

  /** Rename all versions. Resolves to the number of linked jobs updated, or null on failure. */
  const rename = useCallback(async (familyId, name) => {
    try {
      const jobsChanged = await renameResumeFamilyInDb(familyId, name);
      await resync();
      broadcast();
      return jobsChanged;
    } catch (e) {
      fail('Rename failed', e);
      return null;
    }
  }, [resync, broadcast, fail]);

  /** Delete versions (and their files). Resolves to the number of jobs unlinked, or null on failure. */
  const remove = useCallback(async (ids) => {
    try {
      const jobsChanged = await deleteResumesInDb(ids);
      setResumes((prev) => prev.filter((r) => !ids.includes(r.id)));
      broadcast();
      return jobsChanged;
    } catch (e) {
      fail('Delete failed', e);
      return null;
    }
  }, [broadcast, fail]);

  return { resumes, status, add, update, rename, remove };
}
