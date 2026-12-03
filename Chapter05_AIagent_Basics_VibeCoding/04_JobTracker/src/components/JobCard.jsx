import { useDraggable } from '@dnd-kit/core';
import { STATUS_BY_ID } from '../constants.js';
import { daysLabel } from '../utils.js';
import { primaryDate } from '../services/jobModel.js';
import { CalendarIcon, EditIcon, ExternalLinkIcon, LinkedInIcon, TrashIcon } from './Icons.jsx';

// Inner controls must not start a drag: stop pointer events, and stop key
// events so Enter/Space on Edit or Delete doesn't pick up the card.
const stop = (e) => e.stopPropagation();
const isolate = { onPointerDown: stop, onKeyDown: stop };

function hostOf(url) {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return '';
  }
}

/** Posting link: LinkedIn icon for LinkedIn URLs, a generic link icon for any other site. */
function PostingLink({ job }) {
  const host = hostOf(job.linkedinUrl);
  const isLinkedIn = host === 'linkedin.com' || host.endsWith('.linkedin.com');
  const site = isLinkedIn ? 'LinkedIn' : host || 'job site';
  return (
    <a
      href={job.linkedinUrl}
      target="_blank"
      rel="noopener noreferrer"
      {...isolate}
      onClick={stop}
      className={`shrink-0 rounded p-1 ${isLinkedIn ? 'text-[#0A66C2] hover:bg-blue-50 dark:text-sky-400' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'} dark:hover:bg-slate-800`}
      title={`Open job posting on ${site}`}
      aria-label={`Open posting for ${job.role} at ${job.company} on ${site}`}
    >
      {isLinkedIn ? <LinkedInIcon /> : <ExternalLinkIcon />}
    </a>
  );
}

/** Presentational card, shared by the board and the drag overlay. */
export function CardBody({ job, onEdit, onDelete, overlay = false }) {
  const status = STATUS_BY_ID[job.status];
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
          <p className="truncate text-[13px] text-slate-600 dark:text-slate-400" title={job.role}>
            {job.role}
          </p>
          {(job.location || job.source) && (
            <p className="mt-0.5 truncate text-[11px] text-slate-500 dark:text-slate-400">
              {[job.location, job.source].filter(Boolean).join(' · ')}
            </p>
          )}
        </div>
        {job.linkedinUrl && <PostingLink job={job} />}
      </div>

      <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
        {job.resume && (
          <span className="max-w-full truncate rounded-md bg-indigo-50 px-1.5 py-0.5 text-[11px] font-medium text-indigo-700 dark:bg-indigo-500/15 dark:text-indigo-300" title={`Resume: ${job.resume}`}>
            {job.resume}
          </span>
        )}
        {job.salary && (
          <span className="truncate rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            {job.salary}
          </span>
        )}
      </div>

      <div className="mt-2 flex items-center justify-between">
        <span className="flex items-center gap-1 text-[11px] text-slate-500 dark:text-slate-400" title={primaryDate(job)}>
          <CalendarIcon width={12} height={12} />
          {daysLabel(job)}
        </span>
        {!overlay && (
          <div className="flex gap-0.5 opacity-100 transition sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100">
            <button
              type="button"
              {...isolate}
              onClick={(e) => { stop(e); onEdit(job); }}
              className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
              aria-label="Edit job"
              title="Edit"
            >
              <EditIcon width={14} height={14} />
            </button>
            <button
              type="button"
              {...isolate}
              onClick={(e) => { stop(e); onDelete(job); }}
              className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-500/10 dark:hover:text-rose-400"
              aria-label="Delete job"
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

export default function JobCard({ job, onEdit, onDelete }) {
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
      className={`touch-none outline-none focus-visible:rounded-lg focus-visible:ring-2 focus-visible:ring-indigo-500 ${isDragging ? 'opacity-30' : ''}`}
      aria-label={`${job.company}, ${job.role}. Press space to pick up and move.`}
    >
      <CardBody job={job} onEdit={onEdit} onDelete={onDelete} />
    </div>
  );
}
