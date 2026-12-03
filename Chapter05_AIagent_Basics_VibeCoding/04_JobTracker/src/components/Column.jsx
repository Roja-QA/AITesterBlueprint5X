import { useDroppable } from '@dnd-kit/core';
import JobCard from './JobCard.jsx';
import { PlusIcon, SortIcon } from './Icons.jsx';

export default function Column({ status, jobs, sortOrder, onToggleSort, onAdd, onEdit, onDelete, filtered }) {
  const { setNodeRef, isOver } = useDroppable({ id: status.id });

  return (
    <section className="flex h-full w-72 shrink-0 flex-col rounded-xl bg-slate-100/80 dark:bg-slate-900/60" aria-label={`${status.label} column`}>
      <header className="flex items-center justify-between px-3 pt-3 pb-2">
        <div className="flex items-center gap-2">
          <span className={`h-2 w-2 rounded-full ${status.dot}`} />
          <h2 className="text-[13px] font-semibold text-slate-700 dark:text-slate-200">{status.label}</h2>
          <span className="rounded-full bg-white px-1.5 text-[11px] font-medium tabular-nums text-slate-500 shadow-sm dark:bg-slate-800 dark:text-slate-400">
            {jobs.length}
          </span>
        </div>
        <div className="flex items-center gap-0.5">
          <button
            type="button"
            onClick={onToggleSort}
            className="flex items-center gap-1 rounded px-1.5 py-1 text-[11px] text-slate-500 hover:bg-white hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            title={`Sorted by date: ${sortOrder}. Click to toggle.`}
          >
            <SortIcon width={12} height={12} />
            {sortOrder === 'newest' ? 'Newest' : 'Oldest'}
          </button>
          <button
            type="button"
            onClick={onAdd}
            className="rounded p-1 text-slate-500 hover:bg-white hover:text-slate-800 dark:hover:bg-slate-800 dark:hover:text-slate-200"
            aria-label={`Add job to ${status.label}`}
            title={`Add to ${status.label}`}
          >
            <PlusIcon width={14} height={14} />
          </button>
        </div>
      </header>

      <div
        ref={setNodeRef}
        className={`thin-scroll mx-1.5 mb-1.5 flex min-h-24 flex-1 flex-col gap-2 overflow-y-auto rounded-lg p-1.5 transition-colors
          ${isOver ? 'bg-indigo-100/70 ring-2 ring-indigo-300 ring-inset dark:bg-indigo-500/10 dark:ring-indigo-500/40' : ''}`}
      >
        {jobs.map((job) => (
          <JobCard key={job.id} job={job} onEdit={onEdit} onDelete={onDelete} />
        ))}
        {jobs.length === 0 && (
          <div className="flex flex-1 items-center justify-center rounded-lg border border-dashed border-slate-300 py-8 text-xs text-slate-400 dark:border-slate-700 dark:text-slate-500">
            {filtered ? 'No matches' : 'Drop cards here'}
          </div>
        )}
      </div>
    </section>
  );
}
