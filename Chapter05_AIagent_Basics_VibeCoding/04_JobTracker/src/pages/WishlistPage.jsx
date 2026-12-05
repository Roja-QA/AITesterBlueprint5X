import { useMemo, useState } from 'react';
import PageHeader from '../components/ui/PageHeader.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import Tag from '../components/ui/Tag.jsx';
import PostingLink from '../components/PostingLink.jsx';
import { BellIcon, BookmarkIcon, CheckIcon, EditIcon, HistoryIcon, MapPinIcon, PlusIcon, SendIcon, TrashIcon } from '../components/Icons.jsx';
import { compareByDate, followUpInfo, formatDay, matchesQuery } from '../utils.js';

/** "Saved Jobs / Wishlist": jobs saved but not applied to yet, as a list. */
export default function WishlistPage({ jobs, onAdd, onEdit, onDelete, onMove, onFollowUpDone, onDetails }) {
  const [query, setQuery] = useState('');
  const saved = useMemo(() => jobs.filter((j) => j.status === 'wishlist').sort(compareByDate('newest')), [jobs]);
  const q = query.trim().toLowerCase();
  const visible = q ? saved.filter((j) => matchesQuery(j, q)) : saved;

  return (
    <>
      <PageHeader
        title="Saved Jobs"
        description={`${saved.length} saved job${saved.length === 1 ? '' : 's'} you haven't applied to yet.`}
        actions={
          <>
            {saved.length > 0 && <SearchInput value={query} onChange={setQuery} placeholder="Search saved jobs…" label="Search saved jobs" className="w-full sm:w-64" />}
            <Button variant="primary" icon={<PlusIcon />} onClick={() => onAdd('wishlist')}>Save a job</Button>
          </>
        }
      />
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        {saved.length === 0 ? (
          <EmptyState icon={<BookmarkIcon width={20} height={20} />} title="No saved jobs" action={<Button variant="primary" icon={<PlusIcon />} onClick={() => onAdd('wishlist')}>Save a job</Button>}>
            Keep track of interesting openings here until you're ready to apply.
          </EmptyState>
        ) : visible.length === 0 ? (
          <EmptyState title="No matches">No saved job matches “{query.trim()}”.</EmptyState>
        ) : (
          <ul className="mx-auto max-w-5xl divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900" aria-label="Saved jobs">
            {visible.map((job) => {
              const followUp = followUpInfo(job);
              return (
                <li key={job.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-sm font-semibold">{job.company}</h3>
                      {job.linkedinUrl && <PostingLink job={job} />}
                    </div>
                    <p className="truncate text-[13px] text-slate-600 dark:text-slate-300">{job.role}</p>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      {job.location && <span className="inline-flex items-center gap-1"><MapPinIcon width={12} height={12} />{job.location}</span>}
                      {job.source && <span>found on {job.source}</span>}
                      <span>Saved {formatDay(job.savedAt)}</span>
                      {job.salary && <span>{job.salary}</span>}
                      {followUp && <Tag tone={followUp.tone} icon={<BellIcon width={11} height={11} />}>{followUp.label}</Tag>}
                      {followUp && (
                        <button
                          type="button"
                          onClick={() => onFollowUpDone(job)}
                          className="inline-flex items-center gap-0.5 rounded-md px-1 py-0.5 text-[11px] font-medium text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300 dark:hover:bg-brand-500/15"
                          aria-label={`Mark follow-up done for ${job.company}`}
                          title="Mark this follow-up as done"
                        >
                          <CheckIcon width={12} height={12} /> Done
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-1.5">
                    <Button size="sm" variant="primary" icon={<SendIcon width={14} height={14} />} onClick={() => onMove(job, 'applied')} title="Move to Applied with today's date">
                      Mark applied
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => onDetails(job)} aria-label={`Details, follow-ups and timeline for ${job.company}`} title="Details, follow-ups and timeline"><HistoryIcon /></Button>
                    <Button size="sm" variant="ghost" onClick={() => onEdit(job)} aria-label={`Edit ${job.company}`} title="Edit"><EditIcon /></Button>
                    <Button size="sm" variant="ghost" onClick={() => onDelete(job)} aria-label={`Delete ${job.company}`} title="Delete" className="hover:!text-rose-600"><TrashIcon /></Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </>
  );
}
