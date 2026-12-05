import { useEffect, useMemo, useState } from 'react';
import Segmented from '../components/ui/Segmented.jsx';
import PageHeader from '../components/ui/PageHeader.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Button from '../components/ui/Button.jsx';
import ChartCard from '../components/charts/ChartCard.jsx';
import BarList from '../components/charts/BarList.jsx';
import Meter from '../components/charts/Meter.jsx';
import ActivityTracker from '../components/dashboard/ActivityTracker.jsx';
import KpiGrid from '../components/dashboard/KpiGrid.jsx';
import RangeFilter from '../components/dashboard/RangeFilter.jsx';
import ActivityFeed from '../components/dashboard/ActivityFeed.jsx';
import OfferCards from '../components/dashboard/OfferCards.jsx';
import { OverviewIcon, PlusIcon } from '../components/Icons.jsx';
import { toLocalDate } from '../services/jobModel.js';
import {
  RANGE_PRESETS, addDays, buildActivity, buildFacts, computeKpis, conversion,
  groupApplications, inRange, resolveRange, statusBreakdown,
} from '../services/analytics.js';
import { formatDay } from '../utils.js';

const pct = (r) => (r === null ? '–' : `${Math.round(r * 100)}%`);

/** Re-render once a minute so "today" and interview times stay current. */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function Empty({ children }) {
  return <p className="flex h-full min-h-24 items-center justify-center rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">{children}</p>;
}

/** Overview: daily tracker and goals, KPIs, charts and recent activity, all computed from stored jobs. */
export default function OverviewPage({ jobs, offers = [], goals, onEditGoals, onAdd, onOpenJob, onOpenOffers }) {
  const now = useNow();
  const minute = Math.floor(now.getTime() / 60000);
  const today = toLocalDate(now);
  const [preset, setPreset] = useState('month');
  const [custom, setCustom] = useState({ from: '', to: '' });
  const [sourceField, setSourceField] = useState('source'); // 'source' (found on) | 'appliedVia'

  // Derived once per data change (and once a minute for time-based states).
  const facts = useMemo(() => buildFacts(jobs, new Date(minute * 60000)), [jobs, minute]);
  const activity = useMemo(() => buildActivity(jobs), [jobs]);

  // An incomplete custom range falls back to all time until both dates are chosen.
  const resolved = resolveRange(preset, today, custom);
  const incomplete = preset === 'custom' && !resolved;
  const { from: rFrom = null, to: rTo = null } = resolved ?? {};
  const range = useMemo(() => ({ from: rFrom, to: rTo }), [rFrom, rTo]);
  // Phrase used in descriptions: "today", "this week", "this month", "overall", "between 1 Nov and 30 Nov".
  const inPeriod = !rFrom
    ? 'overall'
    : preset === 'custom'
      ? `between ${formatDay(rFrom)} and ${formatDay(rTo)}`
      : RANGE_PRESETS.find((p) => p.id === preset).label.toLowerCase();

  const kpis = useMemo(() => computeKpis(facts, range, now), [facts, range, now]);
  const byStatus = useMemo(() => statusBreakdown(facts, range), [facts, range]);
  const bySource = useMemo(() => groupApplications(facts, range, sourceField, 'Not recorded'), [facts, range, sourceField]);
  const byResume = useMemo(() => groupApplications(facts, range, 'resume', 'No resume recorded'), [facts, range]);
  const conv = useMemo(() => conversion(facts, range), [facts, range]);
  const events = useMemo(() => activity.filter((e) => inRange(e.date, range)), [activity, range]);

  if (!jobs.length) {
    return (
      <>
        <PageHeader title="Overview" description="Your job search at a glance." />
        <div className="flex-1 overflow-y-auto">
          <EmptyState
            icon={<OverviewIcon width={20} height={20} />}
            title="Your dashboard is empty"
            action={<Button variant="primary" icon={<PlusIcon />} onClick={() => onAdd('wishlist')}>Add your first job</Button>}
          >
            Numbers and charts here are worked out from the jobs you track. Add a job to get started.
          </EmptyState>
        </div>
      </>
    );
  }

  const savedInRange = byStatus.reduce((s, r) => s + r.value, 0);

  return (
    <>
      <PageHeader title="Overview" description="Your job search at a glance. Every number is worked out from the jobs saved in this browser." />
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto grid max-w-7xl gap-5">
          <ActivityTracker facts={facts} today={today} goals={goals} onEditGoals={onEditGoals} />

          <section aria-labelledby="analytics-title" className="grid gap-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="analytics-title" className="text-base font-semibold text-slate-900 dark:text-white">Analytics</h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">The date range applies to everything below except cards marked “Now”.</p>
              </div>
              <RangeFilter preset={preset} onPresetChange={setPreset} custom={custom} onCustomChange={setCustom} incomplete={incomplete} />
            </div>

            <KpiGrid k={kpis} periodLabel={inPeriod} />

            <div className="grid gap-4 lg:grid-cols-2">
              <ChartCard
                title="Jobs by status"
                description={`Current status of the ${savedInRange} job${savedInRange === 1 ? '' : 's'} saved ${inPeriod}.`}
                table={{ columns: ['Status', 'Jobs'], rows: byStatus.map((r) => [r.label, r.value]) }}
              >
                {savedInRange ? <BarList rows={byStatus} ariaLabel="Jobs by status" /> : <Empty>No jobs saved {inPeriod}.</Empty>}
              </ChartCard>

              <ChartCard
                title="Applications by source"
                description={`${sourceField === 'source' ? 'Where you found' : 'Where you sent'} the applications submitted ${inPeriod}, with how many reached interview.`}
                actions={
                  <Segmented
                    label="Group applications by"
                    size="sm"
                    value={sourceField}
                    onChange={setSourceField}
                    options={[{ id: 'source', label: 'Found on' }, { id: 'appliedVia', label: 'Applied through' }]}
                  />
                }
                table={{ columns: ['Source', 'Applications', 'Reached interview'], rows: bySource.map((r) => [r.name, r.applications, r.interviews]) }}
              >
                {bySource.length
                  ? <BarList ariaLabel="Applications by source" rows={bySource.map((r) => ({ id: r.name, label: r.name, value: r.applications, note: r.interviews ? `· ${r.interviews} interview${r.interviews === 1 ? '' : 's'}` : '' }))} />
                  : <Empty>No applications submitted {inPeriod}.</Empty>}
              </ChartCard>

              <ChartCard
                title="Conversion"
                description={`For the ${conv.applications} application${conv.applications === 1 ? '' : 's'} submitted ${inPeriod}, whatever happened to them since.`}
                footnote={
                  <>
                    <strong className="font-medium">Application → interview</strong> = applications that reached Interview or Offer ÷ applications.{' '}
                    <strong className="font-medium">Interview → offer</strong> = those that reached Offer ÷ those that reached interview. An interview date also counts as reaching interview.
                  </>
                }
                table={{
                  columns: ['Step', 'Jobs', 'Rate'],
                  rows: [['Applications', conv.applications, ''], ['Reached interview', conv.interviews, pct(conv.appToInterview)], ['Received offer', conv.offers, pct(conv.interviewToOffer)]],
                }}
              >
                {conv.applications ? (
                  <div className="space-y-4" data-testid="conversion">
                    <Meter id="conv-app" label="Application → interview" ratio={conv.appToInterview} valueText={pct(conv.appToInterview)} detail={`${conv.interviews} of ${conv.applications} applications`} />
                    <Meter
                      id="conv-int"
                      label="Interview → offer"
                      ratio={conv.interviewToOffer ?? 0}
                      valueText={pct(conv.interviewToOffer)}
                      detail={conv.interviews ? `${conv.offers} of ${conv.interviews} interviews` : 'No interviews yet, so no rate'}
                    />
                  </div>
                ) : <Empty>No applications submitted {inPeriod}.</Empty>}
              </ChartCard>

              <ChartCard
                title="Resume performance"
                description={`Interview rate for each resume used on applications submitted ${inPeriod}.`}
                table={{ columns: ['Resume', 'Applications', 'Interviews', 'Offers', 'Interview rate'], rows: byResume.map((r) => [r.name, r.applications, r.interviews, r.offers, pct(r.interviewRate)]) }}
              >
                {byResume.length ? (
                  <ul className="space-y-4" aria-label="Resume performance">
                    {byResume.map((r, i) => (
                      <li key={r.name}>
                        <Meter
                          id={`resume-${i}`}
                          label={r.name}
                          ratio={r.interviewRate}
                          valueText={pct(r.interviewRate)}
                          detail={`${r.interviews} interview${r.interviews === 1 ? '' : 's'} from ${r.applications} application${r.applications === 1 ? '' : 's'}${r.offers ? ` · ${r.offers} offer${r.offers === 1 ? '' : 's'}` : ''}`}
                        />
                      </li>
                    ))}
                  </ul>
                ) : <Empty>No applications submitted {inPeriod}.</Empty>}
              </ChartCard>

              <OfferCards offers={offers} jobs={jobs} today={today} onOpenOffers={onOpenOffers} />
            </div>

            <ChartCard title="Recent activity" description={`What you did ${inPeriod}, newest first.`}>
              <ActivityFeed key={`${range.from}|${range.to}`} events={events} today={today} yesterday={addDays(today, -1)} onOpenJob={onOpenJob} />
            </ChartCard>

            <details className="rounded-xl border border-slate-200 bg-white p-4 text-sm shadow-sm dark:border-slate-800 dark:bg-slate-900">
              <summary className="cursor-pointer font-medium text-slate-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-slate-100">How these numbers are calculated</summary>
              <ul className="mt-3 list-disc space-y-1.5 pl-5 text-slate-600 dark:text-slate-300">
                <li><strong>Jobs saved</strong> counts each job once, on its “Date saved”.</li>
                <li><strong>Applications</strong> count each job once, on its “Date applied”. Wishlist jobs are never applications, and moving a card between columns never adds another one.</li>
                <li><strong>Offers</strong> and <strong>rejections</strong> count once, on the day the job first moved to that status. Jobs from the original Job Tracker have no recorded move dates, so they appear only under “All time”.</li>
                <li><strong>Follow-ups completed</strong> count each “Follow-up done”, on the day you marked it.</li>
                <li><strong>Interviews attended</strong> count interviews whose date has arrived (after the time, if you gave one). <strong>Scheduled</strong> are the ones still ahead.</li>
                <li><strong>Goals</strong>: the weekly and monthly targets are your daily goal × the days so far in that week or month. Weeks start on Monday.</li>
                <li><strong>Offers</strong> (card) counts the offers recorded in My Offers by their decision status; the <strong>Offers received</strong> number above counts applications that reached the Offer column.</li>
                <li><strong>Application outcomes</strong> show the current outcome of every application that left the Wishlist.</li>
                <li>Days are your computer’s local calendar days.</li>
              </ul>
            </details>
          </section>
        </div>
      </div>
    </>
  );
}
