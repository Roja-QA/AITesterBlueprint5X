import { forwardRef } from 'react';
import PageHeader from '../components/ui/PageHeader.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import { BoardIcon, PlusIcon } from '../components/Icons.jsx';
import BoardPage from './BoardPage.jsx';
import { matchesQuery } from '../utils.js';

const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

/** "My Applications": the six-column Kanban board with search. */
const ApplicationsPage = forwardRef(function ApplicationsPage({ jobs, query, onQueryChange, onAdd, onEdit, onDelete, onMove, onFollowUpDone }, searchRef) {
  const q = query.trim().toLowerCase();
  const matches = q ? jobs.filter((j) => matchesQuery(j, q)).length : jobs.length;

  return (
    <>
      <PageHeader
        title="My Applications"
        description={q ? `Showing ${matches} of ${plural(jobs.length, 'job')} matching “${query.trim()}”` : `${plural(jobs.length, 'job')} across six stages. Drag a card to update its status.`}
        actions={<SearchInput ref={searchRef} value={query} onChange={onQueryChange} placeholder="Search company or title…  ( / )" label="Search jobs by company or title" className="w-full sm:w-72" />}
      />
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
          <BoardPage jobs={jobs} query={query} onMove={onMove} onAdd={onAdd} onEdit={onEdit} onDelete={onDelete} onFollowUpDone={onFollowUpDone} />
        )}
      </div>
    </>
  );
});

export default ApplicationsPage;
