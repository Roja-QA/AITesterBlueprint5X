import { useState } from 'react';
import { AwardIcon, BellIcon, BookmarkIcon, CalendarIcon, SendIcon, TrendIcon, XCircleIcon } from '../Icons.jsx';
import { formatDay, formatTime } from '../../utils.js';

const ICONS = {
  added: BookmarkIcon,
  applied: SendIcon,
  status: TrendIcon,
  followup: BellIcon,
  interview: CalendarIcon,
  offer: AwardIcon,
  rejected: XCircleIcon,
};
const PAGE = 10;

function when(e, today, yesterday) {
  const time = formatTime(new Date(e.at));
  if (e.date === today) return `Today, ${time}`;
  if (e.date === yesterday) return `Yesterday, ${time}`;
  return `${formatDay(e.date)}, ${time}`;
}

/** Recent activity in the selected range, newest first, 10 at a time. */
export default function ActivityFeed({ events, today, yesterday, onOpenJob }) {
  const [shown, setShown] = useState(PAGE);
  if (!events.length) {
    return <p className="rounded-lg border border-dashed border-slate-300 py-8 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">No activity in this period.</p>;
  }
  return (
    <>
      <ol className="divide-y divide-slate-100 dark:divide-slate-800" aria-label="Recent activity">
        {events.slice(0, shown).map((e) => {
          const Icon = ICONS[e.type] || TrendIcon;
          const detail = e.type === 'interview' && e.job.interviewDate
            ? ` for ${formatDay(e.job.interviewDate)}${e.job.interviewTime ? `, ${formatTime(e.job.interviewTime)}` : ''}`
            : '';
          return (
            <li key={e.id} className="flex items-start gap-3 py-2.5">
              <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200">
                <Icon width={14} height={14} />
              </span>
              <div className="min-w-0 flex-1 text-sm">
                <p className="text-slate-800 dark:text-slate-100">
                  <span className="font-medium">{e.label}{detail}</span>
                  {' · '}
                  {onOpenJob ? (
                    <button type="button" onClick={() => onOpenJob(e.job.id)} className="rounded text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300">
                      {e.job.company}
                    </button>
                  ) : (
                    <span>{e.job.company}</span>
                  )}
                  <span className="text-slate-500 dark:text-slate-400"> – {e.job.role}</span>
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400"><time dateTime={e.at}>{when(e, today, yesterday)}</time></p>
              </div>
            </li>
          );
        })}
      </ol>
      {events.length > shown && (
        <button
          type="button"
          onClick={() => setShown((n) => n + PAGE)}
          className="mt-2 w-full rounded-lg border border-slate-200 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Show more ({events.length - shown} older)
        </button>
      )}
    </>
  );
}
