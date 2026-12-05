import { useCallback, useEffect, useRef, useState } from 'react';
import { deleteQuestionInDb, getAllQuestions, putQuestion, putQuestions } from '../db.js';

const CHANNEL = 'careerflow-questions';

/**
 * The personal question bank, backed by IndexedDB and kept in step across
 * tabs. Methods resolve to true / false and report failures via `notify`.
 * `enabled` waits until the jobs have opened (and upgraded) the database.
 */
export function useQuestions(enabled, notify) {
  const [questions, setQuestions] = useState([]);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const channelRef = useRef(null);

  const resync = useCallback(() => getAllQuestions().then((all) => { setQuestions(all); setStatus('ready'); }).catch(() => setStatus('error')), []);
  const broadcast = useCallback(() => channelRef.current?.postMessage({ type: 'questions-changed' }), []);

  useEffect(() => {
    if (!enabled) return undefined;
    resync();
    let channel;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = (e) => e.data?.type === 'questions-changed' && resync();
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

  /** Add or replace one question. */
  const save = useCallback((q) => run('Not saved', async () => {
    await putQuestion(q);
    setQuestions((prev) => (prev.some((x) => x.id === q.id) ? prev.map((x) => (x.id === q.id ? q : x)) : [...prev, q]));
  }), [run]);

  const remove = useCallback((id) => run('Delete failed', async () => {
    await deleteQuestionInDb(id);
    setQuestions((prev) => prev.filter((x) => x.id !== id));
  }), [run]);

  /** Add or replace several (restore from backup); others are kept. */
  const upsertMany = useCallback((list) => run('Restore of questions failed', async () => {
    await putQuestions(list);
    await resync();
  }), [run, resync]);

  return { questions, status, save, remove, upsertMany };
}
