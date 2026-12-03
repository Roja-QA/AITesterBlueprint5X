import { useEffect, useState } from 'react';

/**
 * Asks the browser to keep this site's data even under storage pressure.
 * Returns 'persisted' | 'not-persisted' | 'unsupported' | 'checking'.
 * The browser decides; it may refuse without showing a prompt.
 */
export function usePersistentStorage() {
  const [state, setState] = useState('checking');
  useEffect(() => {
    const storage = navigator.storage;
    if (!storage?.persisted) {
      setState('unsupported');
      return;
    }
    let cancelled = false;
    (async () => {
      let granted = await storage.persisted();
      if (!granted && storage.persist) granted = await storage.persist();
      if (!cancelled) setState(granted ? 'persisted' : 'not-persisted');
    })().catch(() => !cancelled && setState('unsupported'));
    return () => { cancelled = true; };
  }, []);
  return state;
}
