import { AwardIcon, BellIcon, BoardIcon, BookIcon, BookmarkIcon, CalendarIcon, FileIcon, OverviewIcon, SettingsIcon, TargetIcon } from './components/Icons.jsx';

/**
 * Sidebar navigation. `ready: false` pages are listed but disabled until the
 * stage that builds them; `stage` names that stage for the tooltip.
 */
export const NAV_GROUPS = [
  {
    label: 'My job search',
    items: [
      { id: 'overview', label: 'Overview', icon: OverviewIcon, ready: false, stage: 'Analytics' },
      { id: 'applications', label: 'My Applications', icon: BoardIcon, ready: true },
      { id: 'wishlist', label: 'Saved Jobs / Wishlist', icon: BookmarkIcon, ready: true },
      { id: 'interviews', label: 'Interview Calendar', icon: CalendarIcon, ready: false, stage: 'Interviews' },
      { id: 'follow-ups', label: 'Follow-up Reminders', icon: BellIcon, ready: false, stage: 'Follow-ups' },
    ],
  },
  {
    label: 'My career tools',
    items: [
      { id: 'resumes', label: 'My Resumes', icon: FileIcon, ready: false, stage: 'Resume library' },
      { id: 'match', label: 'Job Match Analyzer', icon: TargetIcon, ready: false, stage: 'Job match' },
      { id: 'prep', label: 'Interview Preparation', icon: BookIcon, ready: false, stage: 'Interviews' },
      { id: 'offers', label: 'My Offers', icon: AwardIcon, ready: false, stage: 'Offers' },
    ],
  },
  {
    label: 'Settings',
    items: [{ id: 'settings', label: 'Settings & Data Backup', icon: SettingsIcon, ready: true }],
  },
];

export const READY_ROUTES = NAV_GROUPS.flatMap((g) => g.items).filter((i) => i.ready);
export const DEFAULT_ROUTE = 'applications';
/** Old addresses that still open the right page (bookmarks from earlier versions). */
export const ROUTE_ALIASES = { board: 'applications' };
