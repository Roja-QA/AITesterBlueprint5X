import Tag from '../ui/Tag.jsx';
import { AlertIcon } from '../Icons.jsx';
import { formatDay } from '../../utils.js';
import { OFFER_STATUS_BY_ID, formatMoney, preferenceScore } from '../../services/offerModel.js';
import { showValue } from './OfferCard.jsx';

const cell = 'px-3 py-2 text-sm align-top';
const dash = <span className="text-slate-400 dark:text-slate-500">Not stated</span>;

/**
 * Offers side by side. Amounts are compared only within one currency; the
 * highest stated figure is marked, never a "best offer".
 */
export default function OfferCompare({ offers, priorities }) {
  const currencies = [...new Set(offers.map((o) => o.currency))];
  const oneCurrency = currencies.length === 1;
  const highest = (field) => {
    if (!oneCurrency) return null;
    const values = offers.map((o) => o[field]).filter((v) => v !== null);
    return values.length >= 2 ? Math.max(...values) : null;
  };
  const money = (field) => {
    const top = highest(field);
    return (o) => (o[field] === null ? dash : (
      <>
        <span className="tabular-nums">{formatMoney(o[field], o.currency)}</span>
        {top !== null && o[field] === top && offers.filter((x) => x[field] === top).length < offers.length && <Tag tone="success" className="ml-1.5 align-middle">Highest</Tag>}
      </>
    ));
  };
  const list = (items) => (items.length ? <ul className="list-disc space-y-0.5 pl-4">{items.map((t) => <li key={t}>{t}</li>)}</ul> : <span className="text-slate-400 dark:text-slate-500">None noted</span>);

  // The company names head the columns.
  const rows = [
    ['Job title', (o) => o.role],
    ['Offer status', (o) => <Tag tone={OFFER_STATUS_BY_ID[o.status].tone}>{OFFER_STATUS_BY_ID[o.status].label}</Tag>],
    ['Fixed salary (yearly)', money('fixed')],
    ['Variable pay (yearly, at target)', money('variable')],
    ['Total stated CTC', money('ctc')],
    ['Bonus', (o) => (o.bonus === null ? dash : <span className="tabular-nums">{formatMoney(o.bonus, o.currency)} <span className="text-xs text-slate-500 dark:text-slate-400">{o.bonusType === 'annual' ? 'every year' : 'one-time'}</span></span>)],
    ['Benefits', (o) => (o.benefits ? <span className="whitespace-pre-line">{o.benefits}</span> : dash)],
    ['Location', (o) => o.location || dash],
    ['Work mode', (o) => (o.workMode ? showValue('workMode', o.workMode) : dash)],
    ['Joining date', (o) => (o.joiningDate ? formatDay(o.joiningDate) : dash)],
    ['Notice period', (o) => (o.noticePeriodDays === null ? dash : showValue('noticePeriodDays', o.noticePeriodDays))],
    ['Offer expiry', (o) => (o.expiryDate ? formatDay(o.expiryDate) : dash)],
    ['Pros', (o) => list(o.decision.pros)],
    ['Cons', (o) => list(o.decision.cons)],
    ['Your preference score', (o) => {
      const s = preferenceScore(o, priorities);
      return s.value === null ? <span className="text-slate-400 dark:text-slate-500">Not rated</span> : <span title={s.explanation}><span className="font-semibold tabular-nums">{s.value}%</span> <span className="text-xs text-slate-500 dark:text-slate-400">({s.rated} of {s.total} rated)</span></span>;
    }],
  ];

  return (
    <div className="space-y-2">
      {!oneCurrency && (
        <p role="note" className="flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
          <AlertIcon width={16} height={16} className="mt-0.5 shrink-0" />
          These offers use different currencies ({currencies.join(', ')}). Amounts are shown as entered and are not converted, so no figure is marked as highest.
        </p>
      )}
      <div className="thin-scroll overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[560px] border-collapse">
          <caption className="sr-only">Offers compared side by side</caption>
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800">
              <th scope="col" className={`${cell} w-44 text-left text-xs font-medium text-slate-500 dark:text-slate-400`}><span className="sr-only">Detail</span></th>
              {offers.map((o) => <th key={o.id} scope="col" className={`${cell} text-left font-semibold text-slate-900 dark:text-white`}>{o.company}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {rows.map(([label, get]) => (
              <tr key={label}>
                <th scope="row" className={`${cell} text-left text-xs font-medium text-slate-500 dark:text-slate-400`}>{label}</th>
                {offers.map((o) => <td key={o.id} className={`${cell} text-slate-800 dark:text-slate-200`}>{get(o)}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-slate-500 dark:text-slate-400">
        Figures are as stated by each company. Companies include different items in “CTC”, so compare the fixed salary too.
        Variable pay is a target, not a guarantee. Take-home pay isn’t calculated: it depends on tax and deductions.
        The preference score comes only from your own ratings.
      </p>
    </div>
  );
}
