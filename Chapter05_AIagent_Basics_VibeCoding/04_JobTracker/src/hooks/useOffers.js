import { useCallback, useEffect, useRef, useState } from 'react';
import { deleteOfferInDb, getAllOffers, getSetting, putOffer, putOffers, putSetting, updateOfferInDb } from '../db.js';
import { DEFAULT_PRIORITIES, PRIORITIES_KEY, normalizePriorities } from '../services/offerModel.js';

const CHANNEL = 'careerflow-offers';

/**
 * Job offers and the personal priorities used to rate them, backed by
 * IndexedDB and kept in step across tabs. Methods resolve to a truthy value
 * on success and report failures via `notify`.
 * `priorities` are the suggestions until the user saves their own list
 * (`customPriorities` says which).
 */
export function useOffers(enabled, notify) {
  const [offers, setOffers] = useState([]);
  const [priorities, setPriorities] = useState(DEFAULT_PRIORITIES);
  const [customPriorities, setCustomPriorities] = useState(false);
  const [status, setStatus] = useState('loading'); // loading | ready | error
  const channelRef = useRef(null);

  const resync = useCallback(async () => {
    try {
      const [all, saved] = await Promise.all([getAllOffers(), getSetting(PRIORITIES_KEY)]);
      const list = normalizePriorities(saved);
      setOffers(all);
      setPriorities(list ?? DEFAULT_PRIORITIES);
      setCustomPriorities(Boolean(list));
      setStatus('ready');
    } catch {
      setStatus('error');
    }
  }, []);
  const broadcast = useCallback(() => channelRef.current?.postMessage({ type: 'offers-changed' }), []);

  useEffect(() => {
    if (!enabled) return undefined;
    resync();
    let channel;
    if (typeof BroadcastChannel !== 'undefined') {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = (e) => e.data?.type === 'offers-changed' && resync();
      channelRef.current = channel;
    }
    return () => {
      channel?.close();
      channelRef.current = null;
    };
  }, [enabled, resync]);

  const run = useCallback(async (label, op) => {
    try {
      const result = await op();
      broadcast();
      return result ?? true;
    } catch (e) {
      notify(`${label}: ${e?.message || e}`, 'error');
      resync();
      return false;
    }
  }, [broadcast, notify, resync]);

  const replaceLocal = (o) => setOffers((prev) => (prev.some((x) => x.id === o.id) ? prev.map((x) => (x.id === o.id ? o : x)) : [...prev, o]));

  /** Add a new offer. */
  const add = useCallback((o) => run('Offer not saved', async () => {
    await putOffer(o);
    replaceLocal(o);
    return o;
  }), [run]);

  /** Change the latest stored copy: `mutate(latest)`. Resolves to the saved offer. */
  const update = useCallback((id, mutate) => run('Offer not saved', async () => {
    const next = await updateOfferInDb(id, mutate);
    replaceLocal(next);
    return next;
  }), [run]);

  const remove = useCallback((id) => run('Delete failed', async () => {
    await deleteOfferInDb(id);
    setOffers((prev) => prev.filter((x) => x.id !== id));
  }), [run]);

  /** Add or replace several (restore from backup); others are kept. */
  const upsertMany = useCallback((list) => run('Restore of offers failed', async () => {
    await putOffers(list);
    await resync();
  }), [run, resync]);

  const savePriorities = useCallback((list) => run('Priorities not saved', async () => {
    const clean = normalizePriorities(list) ?? [];
    await putSetting(PRIORITIES_KEY, clean);
    setPriorities(clean);
    setCustomPriorities(true);
  }), [run]);

  return { offers, priorities, customPriorities, status, add, update, remove, upsertMany, savePriorities };
}
