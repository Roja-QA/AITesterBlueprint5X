import { useCallback, useEffect, useRef, useState } from 'react';
import { getSetting, putSetting } from '../db.js';
import { EMPTY_GOALS, normalizeGoals } from '../services/analytics.js';

const CHANNEL = 'careerflow-settings';
export const GOALS_KEY = 'dailyGoals';

/**
 * Daily goals stored in the IndexedDB `settings` store (v3).
 * `enabled` waits until the database is open, so it never races the upgrade.
 * Other tabs are told about changes and reload theirs.
 */
export function useGoals(enabled, notify) {
  const [goals, setGoals] = useState(EMPTY_GOALS);
  const [loaded, setLoaded] = useState(false);
  const channelRef = useRef(null);

  const load = useCallback(() => getSetting(GOALS_KEY).then((v) => { setGoals(normalizeGoals(v)); setLoaded(true); }).catch(() => setLoaded(true)), []);

  useEffect(() => {
    if (!enabled) return undefined;
    load();
    let channel;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = (e) => e.data?.type === 'goals-changed' && load();
      channelRef.current = channel;
    }
    return () => {
      channel?.close();
      channelRef.current = null;
    };
  }, [enabled, load]);

  const save = useCallback(async (next) => {
    const clean = normalizeGoals(next);
    try {
      await putSetting(GOALS_KEY, clean);
      setGoals(clean);
      channelRef.current?.postMessage({ type: 'goals-changed' });
      return true;
    } catch (e) {
      notify(`Goals not saved: ${e.message}`, 'error');
      return false;
    }
  }, [notify]);

  return { goals, loaded, save, reload: load };
}
