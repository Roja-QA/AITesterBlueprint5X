import { useCallback, useEffect, useRef, useState } from 'react';
import { deleteAnalysesInDb, getAllAnalyses, putAnalyses, putAnalysis } from '../db.js';

const CHANNEL = 'careerflow-analyses';

/**
 * Saved Job Match analyses, backed by IndexedDB and kept in step across
 * tabs. Methods resolve to true / false and report failures via `notify`.
 */
export function useAnalyses(enabled, notify) {
  const [analyses, setAnalyses] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const channelRef = useRef(null);

  const resync = useCallback(() => getAllAnalyses().then((all) => { setAnalyses(all); setStatus('ready'); }).catch(() => setStatus('error')), []);
  const broadcast = useCallback(() => channelRef.current?.postMessage({ type: 'analyses-changed' }), []);

  useEffect(() => {
    if (!enabled) return undefined;
    resync();
    let channel;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = (e) => e.data?.type === 'analyses-changed' && resync();
      channelRef.current = channel;
    }
    return () => {
      channel?.close();
      channelRef.current = null;
    };
  }, [enabled, resync]);

  const run = useCallback(async (label, op) => {
    try {
      await op();
      broadcast();
      return true;
    } catch (e) {
      notify(`${label}: ${e?.message || e}`, 'error');
      resync();
      return false;
    }
  }, [broadcast, notify, resync]);

  const save = useCallback((a) => run('Analysis not saved', async () => {
    await putAnalysis(a);
    setAnalyses((prev) => [...prev.filter((x) => x.id !== a.id), a]);
  }), [run]);

  const remove = useCallback((ids) => run('Delete failed', async () => {
    await deleteAnalysesInDb(ids);
    const gone = new Set(ids);
    setAnalyses((prev) => prev.filter((x) => !gone.has(x.id)));
  }), [run]);

  /** Add or replace several (restore from backup); others are kept. */
  const upsertMany = useCallback((list) => run('Restore of analyses failed', async () => {
    await putAnalyses(list);
    await resync();
  }), [run, resync]);

  return { analyses, status, save, remove, upsertMany };
}
