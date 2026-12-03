import { useEffect, useState } from 'react';

/** Minimal hash router (#/board, #/...) so the current page survives a reload. */
export function useHashRoute(routes, fallback) {
  const read = () => {
    const id = window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0];
    return routes.some((r) => r.id === id) ? id : fallback;
  };
  const [route, setRoute] = useState(read);

  useEffect(() => {
    const onChange = () => setRoute(read());
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const navigate = (id) => {
    window.location.hash = `/${id}`;
  };
  return [route, navigate];
}
