import Button from '../ui/Button.jsx';
import Tag from '../ui/Tag.jsx';
import { inputClass } from '../ui/FormField.jsx';
import { AlertIcon, EditIcon, NoteIcon, TrashIcon } from '../Icons.jsx';
import { STATUS_BY_ID } from '../../constants.js';
import { formatDay } from '../../utils.js';
import {
  BONUS_TYPES, FIELD_LABELS, OFFER_STATUSES, OFFER_STATUS_BY_ID, WORK_MODE_BY_ID, expiryState, formatMoney, payBreakdown, preferenceScore,
} from '../../services/offerModel.js';

const BONUS_LABEL = { one_time: 'one-time', annual: 'every year' };
const NOT_STATED = 'Not stated';

/** A stored value as text, for the details and the change history. */
export function showValue(field, v, currency) {
  if (v === null || v === undefined || v === '') return '–';
  if (['ctc', 'fixed', 'variable', 'bonus'].includes(field)) return formatMoney(v, currency);
  if (field === 'workMode') return WORK_MODE_BY_ID[v]?.label ?? v;
  if (field === 'bonusType') return BONUS_TYPES.find((b) => b.id === v)?.label ?? v;
  if (field === 'noticePeriodDays') return v === 0 ? 'Immediate' : `${v} days`;
  if (/Date$/.test(field)) return formatDay(v);
  return String(v);
}

/** "Expires in 3 days" and similar, for an open offer near or past its expiry date. */
export function ExpiryNote({ offer, today, onMarkExpired }) {
  const e = expiryState(offer, today);
  if (!e) return null;
  const text = e.kind === 'passed' ? `Expiry date passed ${e.days} day${e.days === 1 ? '' : 's'} ago (${formatDay(offer.expiryDate)})`
    : e.kind === 'today' ? 'Expires today' : `Expires in ${e.days} day${e.days === 1 ? '' : 's'} (${formatDay(offer.expiryDate)})`;
  return (
    <p className={`flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-medium ${e.kind === 'soon' ? 'text-amber-800 dark:text-amber-300' : 'text-rose-700 dark:text-rose-400'}`}>
      <AlertIcon width={13} height={13} /> {text}
      {e.kind === 'passed' && onMarkExpired && (
        <button type="button" onClick={() => onMarkExpired(offer)} className="font-semibold underline hover:no-underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500">Mark as expired</button>
      )}
    </p>
  );
}

function Money({ label, value, currency, note, strong }) {
  return (
    <div className="min-w-0">
      <dt className="text-[11px] font-medium tracking-wide text-slate-500 uppercase dark:text-slate-400">{label}</dt>
      <dd className={`tabular-nums ${strong ? 'text-base font-semibold text-slate-900 dark:text-white' : 'text-sm text-slate-800 dark:text-slate-200'}`}>
        {value === null ? <span className="text-slate-400 dark:text-slate-500">{NOT_STATED}</span> : formatMoney(value, currency)}
        {value !== null && note && <span className="ml-1 text-xs font-normal text-slate-500 dark:text-slate-400">{note}</span>}
      </dd>
    </div>
  );
}

function History({ offer }) {
  // Amounts are shown in the currency in force before and after each change.
  const revisions = [];
  let currency = offer.currency;
  for (let i = offer.revisions.length - 1; i >= 0; i -= 1) {
    const r = offer.revisions[i];
    const cur = r.changes.find((c) => c.field === 'currency');
    const before = cur ? cur.from : currency;
    revisions.push({
      at: r.at,
      key: `r${i}`,
      text: r.changes.map((c) => `${FIELD_LABELS[c.field] || c.field}: ${showValue(c.field, c.from, before)} → ${showValue(c.field, c.to, currency)}`).join('; '),
    });
    currency = before;
  }
  const items = [
    ...offer.statusHistory.map((h, i) => ({ at: h.at, key: `s${i}`, text: i === 0 ? `Recorded as ${OFFER_STATUS_BY_ID[h.status].label}` : `Status set to ${OFFER_STATUS_BY_ID[h.status].label}`, note: h.note })),
    ...revisions,
  ].sort((a, b) => b.at.localeCompare(a.at));
  return (
    <details className="text-xs">
      <summary className="cursor-pointer font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300">History ({items.length})</summary>
      <ol className="mt-1.5 space-y-1 border-l-2 border-slate-200 pl-3 dark:border-slate-700">
        {items.map((it) => (
          <li key={it.key} className="text-slate-600 dark:text-slate-300">
            <time dateTime={it.at} className="text-slate-500 dark:text-slate-400">{formatDay(it.at.slice(0, 10))}</time> · {it.text}{it.note ? ` – “${it.note}”` : ''}
          </li>
        ))}
      </ol>
    </details>
  );
}

/** One offer: pay as stated, work details, decision summary and actions. */
export default function OfferCard({ offer: o, job, jobMissing, priorities, today, selected, onSelect, onEdit, onDecision, onStatus, onDelete, onDetails }) {
  const status = OFFER_STATUS_BY_ID[o.status];
  const score = preferenceScore(o, priorities);
  const breakdown = payBreakdown(o);
  const title = `${o.company} – ${o.role}`;
  return (
    <li>
      <article aria-label={title} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-start gap-x-3 gap-y-2">
          <label className="mt-1 flex items-center" title="Select for comparison">
            <input type="checkbox" checked={selected} onChange={(e) => onSelect(o.id, e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-brand-600" />
            <span className="sr-only">Compare {title}</span>
          </label>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-base font-semibold text-slate-900 dark:text-white">{o.company}</h3>
            <p className="truncate text-sm text-slate-600 dark:text-slate-300">{o.role}</p>
            <div className="mt-1 flex flex-wrap items-center gap-1.5">
              <Tag tone={status.tone}>{status.label}</Tag>
              {job && (
                <button type="button" onClick={() => onDetails(job)} className="text-xs font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300">
                  Application: {STATUS_BY_ID[job.status].label}
                </button>
              )}
              {jobMissing && <span className="text-xs text-slate-500 dark:text-slate-400">Linked application was deleted</span>}
              <span className="text-xs text-slate-500 dark:text-slate-400">{o.receivedDate ? `Received ${formatDay(o.receivedDate)}` : 'Date received not recorded'}</span>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-1">
            <label htmlFor={`os-${o.id}`} className="sr-only">Status of the offer from {o.company}</label>
            <select id={`os-${o.id}`} value={o.status} onChange={(e) => onStatus(o, e.target.value)} className={`${inputClass()} !h-8 !w-auto !py-0.5 text-xs`}>
              {OFFER_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <Button size="sm" variant="ghost" icon={<NoteIcon />} onClick={() => onDecision(o)} aria-label={`Decision notes for ${o.company}`}>Notes</Button>
            <Button size="sm" variant="ghost" onClick={() => onEdit(o)} aria-label={`Edit offer from ${o.company}`} title="Edit"><EditIcon /></Button>
            <Button size="sm" variant="ghost" onClick={() => onDelete(o)} aria-label={`Delete offer from ${o.company}`} title="Delete" className="hover:!text-rose-600"><TrashIcon /></Button>
          </div>
        </div>

        <div className="mt-2"><ExpiryNote offer={o} today={today} onMarkExpired={(x) => onStatus(x, 'expired')} /></div>

        <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 rounded-lg bg-slate-50 p-3 sm:grid-cols-4 dark:bg-slate-800/50">
          <Money label="Total CTC (stated)" value={o.ctc} currency={o.currency} strong />
          <Money label="Fixed salary" value={o.fixed} currency={o.currency} />
          <Money label="Variable pay" value={o.variable} currency={o.currency} note="at target" />
          <Money label="Bonus" value={o.bonus} currency={o.currency} note={BONUS_LABEL[o.bonusType]} />
        </dl>
        {breakdown.length > 0 && <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">{breakdown.join(' ')}</p>}

        <dl className="mt-3 grid grid-cols-1 gap-x-4 gap-y-1.5 text-sm sm:grid-cols-2">
          {[
            ['Location', o.location || NOT_STATED],
            ['Work mode', showValue('workMode', o.workMode) === '–' ? NOT_STATED : showValue('workMode', o.workMode)],
            ['Notice period', o.noticePeriodDays === null ? NOT_STATED : showValue('noticePeriodDays', o.noticePeriodDays)],
            ['Joining date', o.joiningDate ? formatDay(o.joiningDate) : NOT_STATED],
            ['Offer expiry', o.expiryDate ? formatDay(o.expiryDate) : NOT_STATED],
          ].map(([k, v]) => (
            <div key={k} className="flex gap-2">
              <dt className="w-28 shrink-0 text-slate-500 dark:text-slate-400">{k}</dt>
              <dd className={`min-w-0 break-words ${v === NOT_STATED ? 'text-slate-400 dark:text-slate-500' : 'text-slate-800 dark:text-slate-200'}`}>{v}</dd>
            </div>
          ))}
        </dl>
        {o.benefits && <p className="mt-2 text-sm whitespace-pre-line text-slate-700 dark:text-slate-300"><span className="text-slate-500 dark:text-slate-400">Benefits: </span>{o.benefits}</p>}
        {o.notes && <p className="mt-1 text-sm whitespace-pre-line text-slate-700 dark:text-slate-300"><span className="text-slate-500 dark:text-slate-400">Notes: </span>{o.notes}</p>}

        <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-slate-100 pt-2 text-xs text-slate-600 dark:border-slate-800 dark:text-slate-300">
          <span>{o.decision.pros.length} pro{o.decision.pros.length === 1 ? '' : 's'} · {o.decision.cons.length} con{o.decision.cons.length === 1 ? '' : 's'}</span>
          <span title={score.explanation}>Preference score: {score.value === null ? 'not rated' : `${score.value}%`}</span>
          {o.decision.notes && <span className="truncate">Decision notes added</span>}
          <span className="sm:ml-auto"><History offer={o} /></span>
        </div>
      </article>
    </li>
  );
}
