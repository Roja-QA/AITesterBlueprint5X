import { useDraggable } from '@dnd-kit/core';
import { STATUS_BY_ID } from '../constants.js';
import { dateLine, followUpInfo, interviewInfo } from '../utils.js';
import { BellIcon, CalendarIcon, CheckIcon, ClockIcon, EditIcon, FileIcon, HistoryIcon, MapPinIcon, TrashIcon } from './Icons.jsx';
import StatusBadge from './ui/StatusBadge.jsx';
import OutcomeBadge from './ui/OutcomeBadge.jsx';
import Tag from './ui/Tag.jsx';
import PostingLink from './PostingLink.jsx';

// Inner controls must not start a drag: stop pointer events, and stop key
// events so Enter/Space on Edit or Delete doesn't pick up the card.
const stop = (e) => e.stopPropagation();
export const isolate = { onPointerDown: stop, onKeyDown: stop };

/** Presentational card, shared by the board and the drag overlay. */
export function CardBody({ job, onEdit, onDelete, onFollowUpDone, onDetails, overlay = false }) {
  const status = STATUS_BY_ID[job.status];
  const followUp = followUpInfo(job);
  const interview = interviewInfo(job);
  return (
    <div
      className={`group rounded-lg border border-l-4 ${status.accent} border-y-slate-200 border-r-slate-200 bg-white p-3 shadow-sm transition-shadow
        dark:border-y-slate-800 dark:border-r-slate-800 dark:bg-slate-900
        ${overlay ? `rotate-1 cursor-grabbing shadow-xl ring-2 ${status.ring}` : 'cursor-grab hover:shadow-md active:cursor-grabbing'}`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100" title={job.company}>
            {job.company}
          </h3>
          <p className="truncate text-[13px] text-slate-600 dark:text-slate-300" title={job.role}>
            {job.role}
          </p>
        </div>
        {job.linkedinUrl && <PostingLink job={job} {...isolate} />}
      </div>

      {(job.location || job.source) && (
        <p className="mt-1.5 flex items-center gap-1 truncate text-[11px] text-slate-500 dark:text-slate-400">
          {job.location && <MapPinIcon width={12} height={12} className="shrink-0" />}
          <span className="truncate">
            {job.location}
            {job.location && job.source && ' · '}
            {job.source && <>via {job.source}</>}
          </span>
        </p>
      )}

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <StatusBadge status={job.status} />
        <OutcomeBadge outcome={job.outcome} />
        {job.resume && (
          <Tag tone="accent" icon={<FileIcon width={11} height={11} />} title={`Resume: ${job.resume}`}>
            {job.resume}
          </Tag>
        )}
        {job.salary && <Tag>{job.salary}</Tag>}
        {interview && (
          <Tag tone={interview.tone} icon={<ClockIcon width={11} height={11} />}>
            {interview.label}
          </Tag>
        )}
        {followUp && (
          <span className="inline-flex max-w-full items-center gap-0.5">
            <Tag tone={followUp.tone} icon={<BellIcon width={11} height={11} />} title={`Next follow-up: ${followUp.followUp.dueDate}${followUp.followUp.notes ? ` – ${followUp.followUp.notes}` : ''}`}>
              {followUp.label}
            </Tag>
            {!overlay && onFollowUpDone && (
              <button
                type="button"
                {...isolate}
                onClick={(e) => { stop(e); onFollowUpDone(job); }}
                className="inline-flex shrink-0 items-center gap-0.5 rounded-md px-1 py-0.5 text-[11px] font-medium text-brand-700 hover:bg-brand-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300 dark:hover:bg-brand-500/15"
                aria-label={`Mark follow-up done for ${job.company}`}
                title="Mark this follow-up as done"
              >
                <CheckIcon width={12} height={12} /> Done
              </button>
            )}
          </span>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between">
        <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400" title={job.status === 'wishlist' ? `Saved ${job.savedAt}` : `Applied ${job.appliedAt}`}>
          <CalendarIcon width={12} height={12} />
          {dateLine(job)}
        </span>
        {!overlay && (
          <div className="flex gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            {onDetails && (
              <button
                type="button"
                {...isolate}
                onClick={(e) => { stop(e); onDetails(job); }}
                className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                aria-label={`Details, follow-ups and timeline for ${job.company}`}
                title="Details, follow-ups and timeline"
              >
                <HistoryIcon width={14} height={14} />
              </button>
            )}
            <button
              type="button"
              {...isolate}
              onClick={(e) => { stop(e); onEdit(job); }}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label={`Edit ${job.company}`}
              title="Edit"
            >
              <EditIcon width={14} height={14} />
            </button>
            <button
              type="button"
              {...isolate}
              onClick={(e) => { stop(e); onDelete(job); }}
              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
              aria-label={`Delete ${job.company}`}
              title="Delete"
            >
              <TrashIcon width={14} height={14} />
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

export default function JobCard({ job, onEdit, onDelete, onFollowUpDone, onDetails }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: job.id, data: { status: job.status } });
  return (
    <div
      ref={setNodeRef}
      {...attributes}
      {...listeners}
      // dnd-kit sets role="button", but the card contains its own buttons and
      // a link; a button may not contain interactive controls, so use a group.
      role="group"
      aria-roledescription="draggable job card"
      onDoubleClick={() => onEdit(job)}
      className={`touch-none rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${isDragging ? 'opacity-30' : ''}`}
      aria-label={`${job.company}, ${job.role}, ${STATUS_BY_ID[job.status].label}. Press space to pick up and move.`}
    >
      <CardBody job={job} onEdit={onEdit} onDelete={onDelete} onFollowUpDone={onFollowUpDone} onDetails={onDetails} />
    </div>
  );
}
