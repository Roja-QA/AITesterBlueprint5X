import { useMemo, useState } from 'react';
import Segmented from '../ui/Segmented.jsx';
import Button from '../ui/Button.jsx';
import ColumnChart from '../charts/ColumnChart.jsx';
import ChartCard from '../charts/ChartCard.jsx';
import Meter from '../charts/Meter.jsx';
import { TargetIcon } from '../Icons.jsx';
import { SERIES_VIEWS, TRACKER_VIEWS, applicationSeries, goalProgress, periodCounts, trackerPeriod } from '../../services/analytics.js';
import { formatDay } from '../../utils.js';

const TILES = [
  { id: 'saved', label: 'Jobs saved', goal: 'saved', unit: { one: 'job saved', many: 'jobs saved' } },
  { id: 'applied', label: 'Applications submitted', goal: 'applied', unit: { one: 'application', many: 'applications' } },
  { id: 'followUps', label: 'Follow-ups completed', goal: 'followUps', unit: { one: 'follow-up', many: 'follow-ups' } },
  { id: 'interviews', label: 'Interviews attended', goal: null, unit: { one: 'interview', many: 'interviews' } },
];

const MONTH = (iso) => {
  const [y, m] = iso.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'short' });
};
const MONTH_YEAR = (iso) => {
  const [y, m] = iso.split('-').map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
};

function seriesLabels(bucket, view) {
  if (view === 'day') return { label: formatDay(bucket.from).replace(/\s\d{4}$/, ''), title: formatDay(bucket.from) };
  if (view === 'week') return { label: formatDay(bucket.from).replace(/\s\d{4}$/, ''), title: `Week of ${formatDay(bucket.from)} – ${formatDay(bucket.to)}` };
  return { label: MONTH(bucket.from), title: MONTH_YEAR(bucket.from) };
}

/**
 * Daily application tracker: counts for today / this week / this month,
 * progress against the daily goals, and the applications trend.
 */
export default function ActivityTracker({ facts, today, goals, onEditGoals }) {
  const [view, setView] = useState('day');
  const period = trackerPeriod(view, today);
  const periodName = TRACKER_VIEWS.find((v) => v.id === view).period;
  const { from, to } = period;
  const counts = useMemo(() => periodCounts(facts, { from, to }), [facts, from, to]);
  const series = useMemo(
    () => applicationSeries(facts, view, today).map((b) => ({ ...b, ...seriesLabels(b, view) })),
    [facts, view, today],
  );
  const anyGoal = Object.values(goals).some(Boolean);
  const seriesTotal = series.reduce((s, b) => s + b.value, 0);
  const daysNote = period.days === 1 ? 'today' : `${period.days} days so far`;

  return (
    <section aria-labelledby="tracker-title" className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id="tracker-title" className="text-sm font-semibold text-slate-900 dark:text-white">Daily application tracker</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {periodName}: {period.from === period.to ? formatDay(period.from) : `${formatDay(period.from)} – ${formatDay(period.to)}`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented label="Tracker view" size="sm" options={TRACKER_VIEWS} value={view} onChange={setView} />
          <Button size="sm" icon={<TargetIcon width={14} height={14} />} onClick={onEditGoals}>{anyGoal ? 'Edit goals' : 'Set goals'}</Button>
        </div>
      </div>

      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="tracker-counts">
        {TILES.map((t) => {
          const progress = t.goal ? goalProgress(counts[t.id], goals[t.goal], period.days) : null;
          return (
            <div key={t.id} className="rounded-lg border border-slate-200 p-3 dark:border-slate-800" data-testid={`tracker-${t.id}`}>
              <dt className="text-xs text-slate-500 dark:text-slate-400">{t.label}</dt>
              <dd className="mt-1">
                <span className="text-2xl font-semibold text-slate-900 dark:text-white">{counts[t.id]}</span>
                {progress && (
                  <div className="mt-2">
                    <Meter
                      id={`goal-label-${t.id}`}
                      label={<span className="text-xs">Goal {progress.target} <span className="text-slate-500 dark:text-slate-400">({goals[t.goal]}/day)</span></span>}
                      ratio={progress.ratio}
                      valueText={`${Math.round(progress.ratio * 100)}%`}
                      met={progress.met}
                      detail={progress.met ? '' : `${progress.remaining} to go · ${daysNote}`}
                    />
                  </div>
                )}
              </dd>
            </div>
          );
        })}
      </dl>
      {!anyGoal && (
        <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
          Set daily goals, such as applying to 3 jobs a day, to see your progress here.
        </p>
      )}

      <ChartCard
        className="mt-4 border-0 !p-0 shadow-none"
        title="Application activity"
        description={`Applications submitted per ${view === 'day' ? 'day' : view === 'week' ? 'week (Mon–Sun)' : 'month'}, ${SERIES_VIEWS[view].label}, by date applied.`}
        table={{ columns: [view === 'month' ? 'Month' : view === 'week' ? 'Week' : 'Day', 'Applications'], rows: [...series].reverse().map((b) => [b.title, b.value]) }}
      >
        {seriesTotal === 0 ? (
          <p className="flex h-40 items-center justify-center rounded-lg border border-dashed border-slate-300 text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">
            No applications in the {SERIES_VIEWS[view].label}.
          </p>
        ) : (
          <ColumnChart data={series} unit={{ one: 'application', many: 'applications' }} ariaLabel={`Applications per ${view}, ${SERIES_VIEWS[view].label}`} />
        )}
      </ChartCard>
    </section>
  );
}
