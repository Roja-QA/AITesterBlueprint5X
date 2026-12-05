import { useMemo, useState } from 'react';
import PageHeader from '../components/ui/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import Segmented from '../components/ui/Segmented.jsx';
import { inputClass } from '../components/ui/FormField.jsx';
import { AwardIcon, PlusIcon, SearchIcon, SettingsIcon } from '../components/Icons.jsx';
import OfferCard from '../components/offers/OfferCard.jsx';
import OfferCompare from '../components/offers/OfferCompare.jsx';
import OutcomesView from '../components/offers/OutcomesView.jsx';
import OfferDialog from '../components/offers/OfferDialog.jsx';
import DecisionDialog from '../components/offers/DecisionDialog.jsx';
import PrioritiesDialog from '../components/offers/PrioritiesDialog.jsx';
import { todayISO } from '../services/core.js';
import { OFFER_SORTS, OFFER_STATUSES, OFFER_STATUS_BY_ID, filterOffers } from '../services/offerModel.js';

const selectClass = `${inputClass()} !h-9 !py-1.5 sm:w-auto`;
const COMPARE_MAX = 4;

/**
 * My Offers: offer details, side-by-side comparison, decision notes and
 * application outcomes. Saving goes through `actions` (App), which also
 * keeps the linked application in step.
 */
export default function OffersPage({ offers, priorities, status, jobs, today, actions, onSavePriorities, requestConfirm, onDetails, onApplyTo }) {
  const [view, setView] = useState('offers');
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sort, setSort] = useState('recent');
  const [editing, setEditing] = useState(null); // { offer? , jobId? }
  const [deciding, setDeciding] = useState(null); // offer id
  const [prioritiesOpen, setPrioritiesOpen] = useState(false);
  const [picked, setPicked] = useState(null); // ids chosen for comparison; null = default
  const jobById = useMemo(() => new Map(jobs.map((j) => [j.id, j])), [jobs]);
  const visible = useMemo(() => filterOffers(offers, { query, status: statusFilter, sort }), [offers, query, statusFilter, sort]);
  const filtered = Boolean(query.trim() || statusFilter);
  const decidingOffer = offers.find((o) => o.id === deciding) ?? null;

  // By default compare the open offers (or the newest ones), up to four.
  const defaultPick = useMemo(() => {
    const open = filterOffers(offers.filter((o) => OFFER_STATUS_BY_ID[o.status].open), { sort: 'recent' });
    return (open.length >= 2 ? open : filterOffers(offers, { sort: 'recent' })).slice(0, COMPARE_MAX).map((o) => o.id);
  }, [offers]);
  const selected = (picked ?? defaultPick).filter((id) => offers.some((o) => o.id === id));
  const compared = selected.map((id) => offers.find((o) => o.id === id));
  const select = (id, on) => setPicked(() => {
    const base = selected.filter((x) => x !== id);
    return on ? [...base, id].slice(-COMPARE_MAX) : base;
  });

  const openCount = offers.filter((o) => OFFER_STATUS_BY_ID[o.status].open).length;
  const description = offers.length
    ? `${offers.length} offer${offers.length === 1 ? '' : 's'}${openCount ? `, ${openCount} awaiting your decision` : ''}. Stored only in this browser.`
    : 'Record job offers, compare them and note your decision. Stored only in this browser.';

  const askDelete = (o) => requestConfirm({
    title: 'Delete this offer?',
    message: `The offer from ${o.company} (${o.role}), with its decision notes and history, will be permanently deleted. The linked application and its timeline are not changed.`,
    confirmLabel: 'Delete offer',
    tone: 'danger',
    onConfirm: async () => {
      requestConfirm(null);
      if (await actions.remove(o)) setPicked((p) => p && p.filter((x) => x !== o.id));
    },
  });

  return (
    <>
      <PageHeader
        title="My Offers"
        description={description}
        actions={(
          <>
            <Segmented label="View" value={view} onChange={setView} options={[{ id: 'offers', label: `Offers (${offers.length})` }, { id: 'compare', label: 'Compare' }, { id: 'outcomes', label: 'Outcomes' }]} />
            <Button variant="primary" icon={<PlusIcon />} onClick={() => setEditing({})}>Add offer</Button>
          </>
        )}
      >
        {view === 'offers' && offers.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            <SearchInput value={query} onChange={setQuery} placeholder="Search company, title, location…" label="Search offers" className="w-full sm:w-72" />
            <select aria-label="Offer status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className={selectClass}>
              <option value="">Any status</option>
              {OFFER_STATUSES.map((s) => <option key={s.id} value={s.id}>{s.label}</option>)}
            </select>
            <select aria-label="Sort offers" value={sort} onChange={(e) => setSort(e.target.value)} className={selectClass}>
              {OFFER_SORTS.map((s) => <option key={s.id} value={s.id}>Sort: {s.label}</option>)}
            </select>
            {filtered && <Button size="sm" variant="ghost" onClick={() => { setQuery(''); setStatusFilter(''); }}>Clear filters</Button>}
          </div>
        )}
      </PageHeader>

      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-5xl space-y-5">
          {status === 'loading' && <p className="text-sm text-slate-500 dark:text-slate-400">Loading your offers…</p>}
          {status === 'error' && <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">Your offers couldn’t be loaded. Reload the page to try again; nothing has been changed.</p>}

          {status === 'ready' && view === 'offers' && (offers.length === 0 ? (
            <EmptyState icon={<AwardIcon width={20} height={20} />} title="No offers recorded yet" action={<Button variant="primary" icon={<PlusIcon />} onClick={() => setEditing({})}>Add offer</Button>}>
              Record each offer’s fixed salary, variable pay and stated CTC separately, with benefits, work mode, location and dates. Link it to the application it came from.
            </EmptyState>
          ) : visible.length === 0 ? (
            <EmptyState icon={<SearchIcon width={20} height={20} />} title="No matching offers">Try another search or clear the filters.</EmptyState>
          ) : (
            <>
              <p className="text-xs text-slate-500 dark:text-slate-400">Tick offers to compare them ({selected.length} selected, up to {COMPARE_MAX}).{selected.length >= 2 && <> <button type="button" onClick={() => setView('compare')} className="font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300">Compare {selected.length} offers</button></>}</p>
              <ul aria-label="Offers" className="space-y-4">
                {visible.map((o) => (
                  <OfferCard
                    key={o.id}
                    offer={o}
                    job={jobById.get(o.jobId)}
                    jobMissing={Boolean(o.jobId) && !jobById.has(o.jobId)}
                    priorities={priorities}
                    today={today || todayISO()}
                    selected={selected.includes(o.id)}
                    onSelect={select}
                    onEdit={(x) => setEditing({ offer: x })}
                    onDecision={(x) => setDeciding(x.id)}
                    onStatus={actions.setStatus}
                    onDelete={askDelete}
                    onDetails={onDetails}
                  />
                ))}
              </ul>
            </>
          ))}

          {status === 'ready' && view === 'compare' && (offers.length < 2 ? (
            <EmptyState icon={<AwardIcon width={20} height={20} />} title="Add at least two offers to compare" action={<Button variant="primary" icon={<PlusIcon />} onClick={() => setEditing({})}>Add offer</Button>}>
              Comparison shows fixed, variable and total stated CTC, benefits, location, work mode, joining date and status side by side.
            </EmptyState>
          ) : (
            <>
              <fieldset className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
                <legend className="sr-only">Offers to compare (up to {COMPARE_MAX})</legend>
                <span className="text-xs font-medium text-slate-600 dark:text-slate-300">Compare:</span>
                {filterOffers(offers, { sort: 'recent' }).map((o) => (
                  <label key={o.id} className="flex items-center gap-1.5 text-sm text-slate-800 dark:text-slate-200">
                    <input type="checkbox" checked={selected.includes(o.id)} onChange={(e) => select(o.id, e.target.checked)} className="h-4 w-4 rounded border-slate-300 accent-brand-600" />
                    {o.company} <span className="text-xs text-slate-500 dark:text-slate-400">({OFFER_STATUS_BY_ID[o.status].label})</span>
                  </label>
                ))}
                <Button size="sm" variant="ghost" icon={<SettingsIcon />} className="sm:ml-auto" onClick={() => setPrioritiesOpen(true)}>Your priorities</Button>
              </fieldset>
              {compared.length >= 2
                ? <OfferCompare offers={compared} priorities={priorities} />
                : <p className="rounded-lg border border-dashed border-slate-300 px-4 py-6 text-center text-sm text-slate-500 dark:border-slate-700 dark:text-slate-400">Choose at least two offers above.</p>}
            </>
          ))}

          {status === 'ready' && view === 'outcomes' && (
            <OutcomesView jobs={jobs} offers={offers} onDetails={onDetails} onApplyTo={onApplyTo} onAddOffer={(jobId) => setEditing({ jobId })} />
          )}
        </div>
      </div>

      <OfferDialog target={editing} jobs={jobs} offers={offers} onSave={(form) => (editing.offer ? actions.edit(editing.offer, form) : actions.create(form))} onClose={() => setEditing(null)} />
      <DecisionDialog offer={decidingOffer} priorities={priorities} onSave={(d) => actions.decide(decidingOffer, d)} onEditPriorities={() => setPrioritiesOpen(true)} onClose={() => setDeciding(null)} />
      <PrioritiesDialog open={prioritiesOpen} priorities={priorities} onSave={onSavePriorities} onClose={() => setPrioritiesOpen(false)} />
    </>
  );
}
