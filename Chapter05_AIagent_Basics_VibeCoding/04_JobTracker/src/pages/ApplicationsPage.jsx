import { forwardRef, useState } from 'react';
import PageHeader from '../components/ui/PageHeader.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import FiltersPanel from '../components/FiltersPanel.jsx';
import { BoardIcon, FilterIcon, PlusIcon } from '../components/Icons.jsx';
import BoardPage from './BoardPage.jsx';
import { matchesQuery } from '../utils.js';
import { activeFilterCount, matchesFilters } from '../services/filters.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** "My Applications": the six-column Kanban board with search and filters. */
const ApplicationsPage = forwardRef(function ApplicationsPage({ jobs, query, onQueryChange, filters, onFiltersChange, onAdd, onEdit, onDelete, onMove, onFollowUpDone, onDetails }, searchRef) {
  const count = activeFilterCount(filters);
  const [showFilters, setShowFilters] = useState(count > 0);
  const q = query.trim().toLowerCase();
  const narrowed = Boolean(q) || count > 0;
  const matches = narrowed ? jobs.filter((j) => matchesQuery(j, q) && matchesFilters(j, filters)).length : jobs.length;

  let description = `${plural(jobs.length, 'job')} across six stages. Drag a card to update its status.`;
  if (narrowed) {
    const parts = [q && `matching “${query.trim()}”`, count && `with ${plural(count, 'filter')}`].filter(Boolean).join(' ');
    description = `Showing ${matches} of ${plural(jobs.length, 'job')} ${parts}`;
  }

  return (
    <>
      <PageHeader
        title="My Applications"
        description={description}
        actions={
          <>
            <SearchInput ref={searchRef} value={query} onChange={onQueryChange} placeholder="Search company or title…  ( / )" label="Search jobs by company or title" className="w-full sm:w-72" />
            <Button
              icon={<FilterIcon />}
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              aria-controls="filters-panel"
              className={count ? '!border-brand-300 !text-brand-700 dark:!border-brand-500/50 dark:!text-brand-200' : ''}
            >
              Filters{count > 0 && <span className="rounded-full bg-brand-600 px-1.5 text-[11px] font-semibold text-white tabular-nums dark:bg-brand-500">{count}</span>}
            </Button>
          </>
        }
      >
        {showFilters && <FiltersPanel filters={filters} onChange={onFiltersChange} count={count} />}
      </PageHeader>
      <div className="thin-scroll min-h-0 flex-1 overflow-x-auto">
        {jobs.length === 0 ? (
          <EmptyState
            icon={<BoardIcon width={20} height={20} />}
            title="No applications yet"
            action={<Button variant="primary" icon={<PlusIcon />} onClick={() => onAdd('wishlist')}>Add your first job</Button>}
          >
            Save a job you're interested in, then drag it across the board as you apply, follow up and interview.
          </EmptyState>
        ) : (
          <BoardPage jobs={jobs} query={query} filters={filters} onMove={onMove} onAdd={onAdd} onEdit={onEdit} onDelete={onDelete} onFollowUpDone={onFollowUpDone} onDetails={onDetails} />
        )}
      </div>
    </>
  );
});

export default ApplicationsPage;
