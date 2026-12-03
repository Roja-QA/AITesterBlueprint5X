import { useEffect, useMemo, useState } from 'react';
import { DndContext, DragOverlay, KeyboardSensor, PointerSensor, TouchSensor, closestCorners, useSensor, useSensors } from '@dnd-kit/core';
import { STATUSES, STATUS_BY_ID } from '../constants.js';
import { compareByDate, matchesQuery } from '../utils.js';
import { activeFilterCount, matchesFilters } from '../services/filters.js';
import Column from '../components/Column.jsx';
import { CardBody } from '../components/JobCard.jsx';

const SORT_KEY = 'jt-sort';

/** Kanban board: filtering, per-column sort and drag-and-drop between statuses. */
export default function BoardPage({ jobs, query, filters, onMove, onAdd, onEdit, onDelete, onFollowUpDone, onDetails }) {
  const [sortOrders, setSortOrders] = useState(() => {
    try { return JSON.parse(localStorage.getItem(SORT_KEY)) || {}; } catch { return {}; }
  });
  const [activeId, setActiveId] = useState(null);

  useEffect(() => localStorage.setItem(SORT_KEY, JSON.stringify(sortOrders)), [sortOrders]);

  const q = query.trim().toLowerCase();
  const filtered = Boolean(q) || activeFilterCount(filters) > 0;
  const columns = useMemo(() => {
    const visible = jobs.filter((j) => matchesQuery(j, q) && matchesFilters(j, filters));
    // A status filter shows just that column.
    return STATUSES.filter((s) => !filters.status || s.id === filters.status).map((s) => ({
      status: s,
      jobs: visible.filter((j) => j.status === s.id).sort(compareByDate(sortOrders[s.id] || 'newest')),
    }));
  }, [jobs, q, filters, sortOrders]);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 6 } }),
    useSensor(KeyboardSensor)
  );
  const activeJob = activeId ? jobs.find((j) => j.id === activeId) : null;

  const onDragEnd = ({ active, over }) => {
    setActiveId(null);
    if (!over || !STATUS_BY_ID[over.id]) return;
    const job = jobs.find((j) => j.id === active.id);
    if (job && job.status !== over.id) onMove(job, over.id);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={({ active }) => setActiveId(active.id)}
      onDragEnd={onDragEnd}
      onDragCancel={() => setActiveId(null)}
    >
      <div className="flex h-full min-w-max gap-3 p-4 sm:px-6">
        {columns.map(({ status, jobs: colJobs }) => (
          <Column
            key={status.id}
            status={status}
            jobs={colJobs}
            filtered={filtered}
            sortOrder={sortOrders[status.id] || 'newest'}
            onToggleSort={() => setSortOrders((o) => ({ ...o, [status.id]: (o[status.id] || 'newest') === 'newest' ? 'oldest' : 'newest' }))}
            onAdd={() => onAdd(status.id)}
            onEdit={onEdit}
            onDelete={onDelete}
            onFollowUpDone={onFollowUpDone}
            onDetails={onDetails}
          />
        ))}
      </div>
      <DragOverlay dropAnimation={{ duration: 180 }}>
        {activeJob ? <div className="w-[16.5rem]"><CardBody job={activeJob} overlay /></div> : null}
      </DragOverlay>
    </DndContext>
  );
}
