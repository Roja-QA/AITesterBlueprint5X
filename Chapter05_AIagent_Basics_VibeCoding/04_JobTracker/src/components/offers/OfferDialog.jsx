import { useMemo, useState } from 'react';
import Modal from '../Modal.jsx';
import Button from '../ui/Button.jsx';
import { FormField, FormSection, errorProps, inputClass } from '../ui/FormField.jsx';
import { AlertIcon } from '../Icons.jsx';
import { STATUS_BY_ID } from '../../constants.js';
import { todayISO } from '../../services/core.js';
import {
  BONUS_TYPES, CURRENCIES, EMPTY_OFFER_FORM, LONG_MAX, OFFER_STATUSES, TEXT_MAX, WORK_MODES,
  formatMoney, indianUnits, offerToForm, parseAmount, validateOffer,
} from '../../services/offerModel.js';

const ORDER = ['jobId', 'company', 'role', 'status', 'receivedDate', 'expiryDate', 'currency', 'ctc', 'fixed', 'variable', 'bonus', 'bonusType', 'location', 'workMode', 'noticePeriodDays', 'joiningDate', 'benefits', 'notes'];

/**
 * Add or edit an offer. `target`: { offer?, jobId? } (null closes).
 * Linking an application fills in the company, title and location.
 */
export default function OfferDialog({ target, ...rest }) {
  return target ? <OfferForm key={target.offer?.id ?? `new-${target.jobId ?? ''}`} offer={target.offer} jobId={target.jobId} {...rest} /> : null;
}

function AmountHint({ text, currency, hint }) {
  const { value, error } = parseAmount(text);
  if (error || value === null) return hint;
  const units = indianUnits(value, currency);
  return `= ${formatMoney(value, currency)} a year${units ? ` (${units})` : ''}`;
}

function OfferForm({ offer, jobId, jobs, offers, onSave, onClose }) {
  const jobById = useMemo(() => new Map(jobs.map((j) => [j.id, j])), [jobs]);
  const start = () => {
    if (offer) return offerToForm(offer);
    const job = jobById.get(jobId);
    return { ...EMPTY_OFFER_FORM, receivedDate: todayISO(), ...(job ? { jobId: job.id, company: job.company, role: job.role, location: job.location || '' } : {}) };
  };
  const [form, setForm] = useState(start);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);
  const { errors: allErrors, warnings } = validateOffer(form, { offers, excludeId: offer?.id ?? null, today: todayISO() });
  const errors = submitted ? allErrors : {};
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  // Applications that can be linked: not Wishlist, and without another offer.
  const linkable = useMemo(() => jobs
    .filter((j) => j.status !== 'wishlist' && !offers.some((o) => o.jobId === j.id && o.id !== offer?.id))
    .sort((a, b) => a.company.localeCompare(b.company) || a.role.localeCompare(b.role)), [jobs, offers, offer]);
  const linked = jobById.get(form.jobId);
  const linkMissing = form.jobId && !linked;

  const pickJob = (id) => {
    const job = jobById.get(id);
    setForm((f) => (job ? { ...f, jobId: id, company: job.company, role: job.role, location: f.location || job.location || '' } : { ...f, jobId: '' }));
  };

  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    const first = ORDER.find((k) => allErrors[k]);
    if (first) {
      document.getElementById(`of-${first}`)?.focus();
      return;
    }
    setBusy(true);
    const ok = await onSave(form);
    setBusy(false);
    if (ok) onClose();
  };

  const field = (k, extra = {}) => ({ id: `of-${k}`, value: form[k], onChange: set(k), className: inputClass(errors[k]), ...errorProps(`of-${k}`, errors[k]), ...extra });
  const moves = linked && linked.status !== 'offer' && (!offer || offer.jobId !== linked.id);

  return (
    <Modal open onClose={onClose} labelledBy="of-title" size="max-w-2xl">
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 id="of-title" className="text-base font-semibold">{offer ? `Edit offer: ${offer.company}` : 'Add offer'}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">Enter yearly amounts as stated in the offer letter. Take-home pay is not calculated.</p>
        </div>
        <div className="thin-scroll min-h-0 flex-1 space-y-6 overflow-y-auto px-5 py-5">
          <FormSection title="Offer">
            <FormField label="Application" htmlFor="of-jobId" error={errors.jobId} className="sm:col-span-2"
              hint={linkMissing ? 'The linked application was deleted. The offer keeps its own company and title.' : moves ? `Saving moves this application from ${STATUS_BY_ID[linked.status].label} to the Offer column.` : 'Links this offer to the application on your board.'}>
              <select {...field('jobId')} onChange={(e) => pickJob(e.target.value)}>
                <option value="">Not linked to an application</option>
                {linkMissing && <option value={form.jobId}>Deleted application</option>}
                {linkable.map((j) => <option key={j.id} value={j.id}>{j.company} – {j.role} ({STATUS_BY_ID[j.status].label})</option>)}
              </select>
            </FormField>
            <FormField label="Company" htmlFor="of-company" required error={errors.company}>
              <input {...field('company', { maxLength: TEXT_MAX, autoFocus: !offer && !jobId })} />
            </FormField>
            <FormField label="Job title" htmlFor="of-role" required error={errors.role}>
              <input {...field('role', { maxLength: TEXT_MAX })} />
            </FormField>
            <FormField label="Status" htmlFor="of-status" required error={errors.status}>
              <select {...field('status')}>{OFFER_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}</select>
            </FormField>
            <FormField label="Date received" htmlFor="of-receivedDate" required error={errors.receivedDate}>
              <input type="date" {...field('receivedDate', { max: todayISO() })} />
            </FormField>
            <FormField label="Offer expiry date" htmlFor="of-expiryDate" error={errors.expiryDate} hint="The last day to accept.">
              <input type="date" {...field('expiryDate', { min: form.receivedDate || undefined })} />
            </FormField>
          </FormSection>

          <FormSection title="Pay (yearly, as stated)">
            <FormField label="Currency" htmlFor="of-currency" required error={errors.currency}>
              <select {...field('currency')}>{CURRENCIES.map((c) => <option key={c} value={c}>{c}</option>)}</select>
            </FormField>
            <FormField label="Total CTC (cost to company)" htmlFor="of-ctc" error={errors.ctc}
              hint={<AmountHint text={form.ctc} currency={form.currency} hint="The total package figure in the offer letter." />}>
              <input inputMode="decimal" {...field('ctc', { placeholder: 'e.g. 1800000' })} />
            </FormField>
            <FormField label="Fixed salary" htmlFor="of-fixed" error={errors.fixed}
              hint={<AmountHint text={form.fixed} currency={form.currency} hint="Guaranteed base pay before tax." />}>
              <input inputMode="decimal" {...field('fixed')} />
            </FormField>
            <FormField label="Variable pay" htmlFor="of-variable" error={errors.variable}
              hint={<AmountHint text={form.variable} currency={form.currency} hint="Performance-linked pay at target; not guaranteed." />}>
              <input inputMode="decimal" {...field('variable')} />
            </FormField>
            <FormField label="Bonus" htmlFor="of-bonus" error={errors.bonus}
              hint={<AmountHint text={form.bonus} currency={form.currency} hint="e.g. a joining or retention bonus." />}>
              <input inputMode="decimal" {...field('bonus')} />
            </FormField>
            <FormField label="Bonus is paid" htmlFor="of-bonusType" error={errors.bonusType}>
              <select {...field('bonusType')} disabled={!form.bonus.trim()}>{BONUS_TYPES.map((b) => <option key={b.id} value={b.id}>{b.label}</option>)}</select>
            </FormField>
          </FormSection>

          <FormSection title="Work">
            <FormField label="Work location" htmlFor="of-location" error={errors.location}>
              <input {...field('location', { maxLength: TEXT_MAX, placeholder: 'e.g. Bengaluru' })} />
            </FormField>
            <FormField label="Work mode" htmlFor="of-workMode" error={errors.workMode}>
              <select {...field('workMode')}>
                <option value="">Not stated</option>
                {WORK_MODES.map((m) => <option key={m.id} value={m.id}>{m.label}</option>)}
              </select>
            </FormField>
            <FormField label="Notice period (days)" htmlFor="of-noticePeriodDays" error={errors.noticePeriodDays} hint="As stated in the offer, e.g. 60.">
              <input inputMode="numeric" {...field('noticePeriodDays')} />
            </FormField>
            <FormField label="Expected joining date" htmlFor="of-joiningDate" error={errors.joiningDate}>
              <input type="date" {...field('joiningDate', { min: form.receivedDate || undefined })} />
            </FormField>
            <FormField label="Benefits" htmlFor="of-benefits" error={errors.benefits} className="sm:col-span-2" hint="e.g. health insurance for family, learning budget, stock options. Not added to the CTC.">
              <textarea rows={3} {...field('benefits', { maxLength: LONG_MAX })} className={`${inputClass(errors.benefits)} resize-y`} />
            </FormField>
            <FormField label="Additional notes" htmlFor="of-notes" error={errors.notes} className="sm:col-span-2">
              <textarea rows={3} {...field('notes', { maxLength: LONG_MAX })} className={`${inputClass(errors.notes)} resize-y`} />
            </FormField>
          </FormSection>

          {warnings.length > 0 && (
            <ul aria-label="Please check" className="space-y-1 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
              {warnings.map((w) => <li key={w} className="flex items-start gap-2"><AlertIcon width={14} height={14} className="mt-0.5 shrink-0" />{w}</li>)}
            </ul>
          )}
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy}>{offer ? 'Save offer' : 'Add offer'}</Button>
        </div>
      </form>
    </Modal>
  );
}
