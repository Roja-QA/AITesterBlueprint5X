import ChartCard from '../charts/ChartCard.jsx';
import BarList from '../charts/BarList.jsx';
import { OUTCOME_BY_ID } from '../../constants.js';
import { formatDay } from '../../utils.js';
import { OFFER_STATUSES, OUTCOME_GROUPS, expiryState, outcomeGroups } from '../../services/offerModel.js';

const NowTag = () => <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-slate-600 uppercase dark:bg-slate-800 dark:text-slate-300" title="Current state, not affected by the date range">Now</span>;

function Empty({ children }) {
  return <p className="flex min-h-24 items-center justify-center rounded-lg border border-dashed border-slate-300 px-3 py-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">{children}</p>;
}

/** Overview cards for Stage 7: offers by status with upcoming expiry dates, and application outcomes. */
export default function OfferCards({ offers, jobs, today, onOpenOffers }) {
  const byStatus = OFFER_STATUSES.map((s) => ({ id: s.id, label: s.label, value: offers.filter((o) => o.status === s.id).length }));
  const deadlines = offers
    .map((o) => ({ o, e: expiryState(o, today, 14) }))
    .filter((x) => x.e)
    .sort((a, b) => a.o.expiryDate.localeCompare(b.o.expiryDate));
  const groups = outcomeGroups(jobs);
  const outcomes = ['in_progress', ...OUTCOME_GROUPS].map((k) => ({ id: k, label: OUTCOME_BY_ID[k].label, value: groups[k].length }));
  const applications = outcomes.reduce((n, r) => n + r.value, 0);
  const link = <button type="button" onClick={onOpenOffers} className="text-xs font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300">Open My Offers</button>;

  return (
    <>
      <ChartCard
        title="Offers"
        description={`${offers.length} offer${offers.length === 1 ? '' : 's'} recorded in My Offers, by decision status.`}
        actions={<div className="flex items-center gap-2"><NowTag />{link}</div>}
        table={{ columns: ['Status', 'Offers'], rows: byStatus.map((r) => [r.label, r.value]) }}
      >
        {offers.length ? (
          <div className="space-y-4">
            <BarList rows={byStatus} ariaLabel="Offers by status" />
            {deadlines.length > 0 && (
              <div>
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-200">Decision deadlines</h3>
                <ul className="mt-1 space-y-1 text-sm" aria-label="Offer deadlines">
                  {deadlines.map(({ o, e }) => (
                    <li key={o.id} className="flex flex-wrap justify-between gap-x-3">
                      <span className="min-w-0 truncate text-slate-800 dark:text-slate-200">{o.company} <span className="text-slate-500 dark:text-slate-400">– {o.role}</span></span>
                      <span className={`text-xs font-medium ${e.kind === 'soon' ? 'text-amber-800 dark:text-amber-300' : 'text-rose-700 dark:text-rose-400'}`}>
                        {e.kind === 'passed' ? `expiry passed ${formatDay(o.expiryDate)}` : e.kind === 'today' ? 'expires today' : `expires ${formatDay(o.expiryDate)} (${e.days} day${e.days === 1 ? '' : 's'})`}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        ) : <Empty>No offers recorded yet. Add offer details in My Offers.</Empty>}
      </ChartCard>

      <ChartCard
        title="Application outcomes"
        description={`Where your ${applications} application${applications === 1 ? '' : 's'} stand today (Wishlist jobs aren’t counted).`}
        actions={<NowTag />}
        table={{ columns: ['Outcome', 'Applications'], rows: outcomes.map((r) => [r.label, r.value]) }}
      >
        {applications ? <BarList rows={outcomes} ariaLabel="Applications by outcome" /> : <Empty>No applications yet.</Empty>}
      </ChartCard>
    </>
  );
}
