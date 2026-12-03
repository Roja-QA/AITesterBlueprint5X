import { useEffect, useState } from 'react';

/** Minimal hash router (#/applications, ...) so the current page survives a reload. */
export function useHashRoute(routeIds, fallback, aliases = {}) {
  const read = () => {
    let id = window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
    id = aliases[id] || id;
    return routeIds.includes(id) ? id : fallback;
  };
  const [route, setRoute] = useState(read);

  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigate = (id) => {
    if (window.location.hash !== `#/${id}`) window.location.hash = `/${id}`;
    else setRoute(id);
  };
  return [route, navigate];
}
