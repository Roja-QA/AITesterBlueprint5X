import { AlertIcon, AwardIcon, BellIcon, BookmarkIcon, CalendarIcon, SendIcon, XCircleIcon, PlusIcon } from '../Icons.jsx';

function Kpi({ id, label, value, sub, icon, now, warn }) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900" data-testid={`kpi-${id}`}>
      <dt className="flex items-start gap-1.5 text-xs font-medium text-slate-600 dark:text-slate-300">
        <span className="mt-px shrink-0 text-brand-600 dark:text-brand-300">{icon}</span>
        {label}
      </dt>
      <dd>
        <span className="mt-2 flex items-center gap-2">
          <span className="text-3xl font-semibold text-slate-900 dark:text-white" data-testid={`kpi-${id}-value`}>{value}</span>
          {now && <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-600 uppercase dark:bg-slate-800 dark:text-slate-300" title="Current state, not affected by the date range">Now</span>}
        </span>
        {sub && (
          <span className={`mt-1 flex items-center gap-1 text-xs ${warn ? 'font-medium text-rose-700 dark:text-rose-400' : 'text-slate-500 dark:text-slate-400'}`}>
            {warn && <AlertIcon width={12} height={12} />}
            {sub}
          </span>
        )}
      </dd>
    </div>
  );
}

const undatedNote = (n, what) => (n ? `+${n} ${what} with no recorded date` : '');

/** The seven headline numbers. Range-based ones follow the filter; "Now" ones show current state. */
export default function KpiGrid({ k, periodLabel }) {
  const when = periodLabel;
  return (
    <dl className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-7">
      <Kpi id="saved" label="Jobs saved" value={k.saved} sub={when} icon={<PlusIcon width={14} height={14} />} />
      <Kpi id="wishlist" label="Wishlist" value={k.wishlist} sub="not applied yet" now icon={<BookmarkIcon width={14} height={14} />} />
      <Kpi id="applied" label="Applications" value={k.applied} sub={`submitted ${when}`} icon={<SendIcon width={14} height={14} />} />
      <Kpi
        id="followups"
        label="Pending follow-ups"
        value={k.pendingFollowUps}
        sub={k.overdueFollowUps ? `${k.overdueFollowUps} overdue` : 'none overdue'}
        warn={k.overdueFollowUps > 0}
        now
        icon={<BellIcon width={14} height={14} />}
      />
      <Kpi
        id="interviews"
        label="Interviews scheduled"
        value={k.interviewsScheduled}
        sub={k.interviewsWithoutDate ? `${k.interviewsWithoutDate} in Interview without a date` : 'upcoming'}
        now
        icon={<CalendarIcon width={14} height={14} />}
      />
      <Kpi id="offers" label="Offers received" value={k.offers} sub={undatedNote(k.offersUndated, k.offersUndated === 1 ? 'offer' : 'offers') || when} icon={<AwardIcon width={14} height={14} />} />
      <Kpi id="rejections" label="Rejections" value={k.rejections} sub={undatedNote(k.rejectionsUndated, k.rejectionsUndated === 1 ? 'rejection' : 'rejections') || when} icon={<XCircleIcon width={14} height={14} />} />
    </dl>
  );
}
