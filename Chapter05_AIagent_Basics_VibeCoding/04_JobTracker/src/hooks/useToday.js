import { useEffect, useState } from 'react';
import { todayISO } from '../services/core.js';

/**
 * Today's local date (YYYY-MM-DD), updated when the day changes while the
 * app stays open, so due-today / overdue labels and counts move at midnight.
 * Only a change of date re-renders; the check itself runs every 30 seconds.
 */
export function useToday() {
  const [today, setToday] = useState(todayISO);
  useEffect(() => {
    const check = () => setToday(todayISO());
    const t = setInterval(check, 30000);
    // Coming back to a tab that slept through midnight.
    document.addEventListener('visibilitychange', check);
    return () => {
      clearInterval(t);
      document.removeEventListener('visibilitychange', check);
    };
  }, []);
  return today;
}
