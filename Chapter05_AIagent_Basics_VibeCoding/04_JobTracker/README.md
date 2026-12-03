# CareerFlow – Personal Job Search Assistant

**Apply. Track. Follow Up. Get Hired.**

A local-first job-search tracker for one job seeker. Everything is stored in the browser's **IndexedDB**: no backend, no login, no API calls.

> CareerFlow is being built in stages from the original Job Tracker (see `Prompts/`). Done so far: data foundation, bug fixes, and the UI/branding/navigation stage.

## Run it

```bash
npm install
npm run dev        # opens http://localhost:5173
```

Keep that terminal open while you use the app (`Ctrl+C` stops it). Production build: `npm run build`, then `npm run preview`.

**Always use http://localhost:5173.** Browser data belongs to the exact address, so the same app on another port would open with an empty board. The dev server is pinned to 5173: if that port is busy it stops with `Port 5173 is already in use` instead of moving elsewhere. Close the other server (or its terminal) and run `npm run dev` again.

**Windows PowerShell:** if `npm` fails with *running scripts is disabled* / *UnauthorizedAccess*, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or use `npm.cmd run dev`.

## Pages

The sidebar groups pages under **My job search**, **My career tools** and **Settings**. On tablets and phones (under 1024px wide) it opens from the ☰ menu button.

| Page | Status |
|------|--------|
| Overview | Dashboard: daily tracker and goals, KPIs, charts, recent activity (`#/overview`) |
| My Applications | Kanban board (default page, `#/applications`) |
| Saved Jobs / Wishlist | List of Wishlist jobs with search and *Mark applied* (`#/wishlist`) |
| Settings & Data Backup | Theme, export/restore, storage status, shortcuts (`#/settings`) |
| Interview Calendar, Follow-up Reminders, My Resumes, Job Match Analyzer, Interview Preparation, My Offers | Shown greyed out with a **Soon** label until their stage is built |

Old `#/board` links still open My Applications.

## Features

- **Board** with 6 columns: Wishlist → Applied → Follow-up → Interview → Offer → Rejected, each with a live count and its own scroll
- **Drag and drop** between columns: mouse, touch (press and hold) and keyboard (focus a card, press Space, use the arrow keys, Space to drop)
- **Add / edit** with one shared form, grouped into Job, Application, Contact and Details. It checks:
  - required company name and job title
  - posting URL and contact email format
  - dates: not in the future; follow-up not before the saved/applied date
  - **duplicates:** the same posting URL, or the same company and job title (case and spacing ignored). You see which job matches and can go back or *Save anyway*.
- **Job details:** company, title, posting URL (LinkedIn or any site), source, location, status, resume used, salary, next follow-up date, contact name and email, job description, notes
- **Cards** show company, title, location, source, status, resume, salary, follow-up date (highlighted when due today or overdue) and the application date with days since applying
- **Separate dates:** *Date saved* and *Date applied*. Wishlist cards show "Saved 3 Dec"; other columns show "Applied 3 Dec · 5d ago"
- **Status history:** every status change (drag or form) is recorded with a timestamp, for later analytics
- **Unsaved-changes protection:** closing an edited form asks before discarding
- **Delete** with a confirmation dialog
- **Search** by company or role (`/` focuses it), **sort** each column by date
- **Light/dark mode**, **export** to JSON and **import** from JSON (accepts both CareerFlow and old Job Tracker backups)

- **Several tabs at once:** changes appear in every open tab. Saving an edit applies only the fields you changed to the latest saved copy, so a stale tab can't erase another tab's work. Editing a job deleted elsewhere is refused with a message.
- **Storage status:** the app asks the browser to protect its data. The sidebar and Settings show whether the browser agreed; if not, they suggest exporting backups.

Shortcuts: `N` adds a job, `/` focuses search, `Esc` closes dialogs, double-click a card to edit it. Shortcuts ignore Ctrl/Alt/Cmd combinations.

### Overview dashboard

Everything is worked out from the jobs stored in IndexedDB; nothing is hard-coded.

- **Daily application tracker** with Daily / Weekly / Monthly views: jobs saved, applications submitted, follow-ups completed and interviews attended in the current day, week (Monday start) or month.
- **Daily goals** (save, apply, follow up): stored in the database and included in backups. The weekly and monthly targets are the daily goal × the days so far; a met goal shows a tick and "Goal met".
- **Application activity** chart: applications per day (14 days), week (12 weeks) or month (12 months). Hover or focus it and use the arrow keys to read values; every chart has a *View as table* option.
- **Date filter** (Today, This week, This month, All time, Custom) for the KPIs, charts and activity. Cards marked **Now** show the current state.
- **KPIs:** jobs saved, Wishlist, applications, pending follow-ups (with overdue), interviews scheduled, offers, rejections.
- **Charts:** jobs by status, applications by source, conversion (application → interview, interview → offer), resume performance.
- **Recent activity** from real timestamps; click a company to open the job.
- **Follow-up done:** a *Done* button next to a card's follow-up date records the follow-up and asks for the next date.
- **Interview date and time** on the form (shown for Interview, Offer and Rejected). The card shows "Interview 10 Dec · 2:30 PM".

How the numbers are counted:

| Number | Rule |
|--------|------|
| Saved | each job once, on its *Date saved* |
| Applications | each job once, on its *Date applied*. Wishlist jobs never count; moving between columns never adds another |
| Offers, rejections | once, on the day the job first moved to that status. Jobs from the original Job Tracker have no move dates, so they count only in *All time* |
| Reached interview | the job was ever in Interview or Offer, or has an interview date |
| Interview attended / scheduled | attended once the date (and time, if given) has passed; scheduled while still ahead |
| Follow-ups completed | one per *Done*, on the day it was marked |
| Application → interview | applications in the period that reached interview ÷ applications in the period |
| Interview → offer | of those, the ones that reached Offer ÷ the ones that reached interview |

### Date rules

- Moving a job out of Wishlist sets *Date applied* to today if it's empty.
- Moving it back to Wishlist clears *Date applied*. The status history keeps the earlier moves.
- *Date saved* can't be later than *Date applied*; it's adjusted automatically if needed.

## Data

IndexedDB database `job-tracker` (the name is kept from the original app so existing data is found). Current version: **2**.

| Store     | Key  | Contents |
|-----------|------|----------|
| `jobs`    | `id` | One record per job (index on `status`) |
| `backups` | `id` | Automatic snapshots taken before an upgrade or a JSON import |
| `settings` | `key` | User settings kept with the data: `dailyGoals` (v3) |

### Job record

| Field          | Type |
|----------------|------|
| id             | UUID |
| company, role  | string, required |
| linkedinUrl    | http(s) URL or empty |
| source         | string, e.g. LinkedIn, Naukri, Referral |
| location       | string |
| resume         | string |
| salary         | string |
| jobDescription | string |
| notes          | string |
| contactName, contactEmail | string; email format checked |
| followUpDate   | `YYYY-MM-DD` or empty |
| followUpLog    | `[{ due, doneAt }]`, one entry per completed follow-up |
| interviewDate, interviewTime | `YYYY-MM-DD` and `HH:MM`, or empty |
| status         | `wishlist` \| `applied` \| `followup` \| `interview` \| `offer` \| `rejected` |
| savedAt        | `YYYY-MM-DD` |
| appliedAt      | `YYYY-MM-DD`, or empty while in Wishlist |
| statusHistory  | `[{ status, at, migrated? }]` |
| createdAt, updatedAt | ISO timestamps |

`contactName`, `contactEmail`, `followUpDate`, `followUpLog`, `interviewDate` and `interviewTime` were added without changing job records in a migration. Older records simply don't have them and are read as empty.

### Migrations

Migrations live in `src/db.js` and run once, in order, when the app opens an older database. If a step fails, the whole upgrade is rolled back and the old data is left untouched.

- **v1 → v2:** saves a snapshot of all v1 jobs in `backups`, then upgrades each job. The old `dateApplied` becomes `savedAt` for Wishlist jobs and `appliedAt` for the rest. New fields start empty, and each job gets one history entry for its current status, marked `migrated`.

- **v2 → v3:** adds the `settings` store for daily goals. Job records are not touched.

Backups exported from v3 also carry the daily goals; restoring an older backup leaves your goals as they are.

If another tab still has the old version open, the upgrade waits and the page says so.

## Project structure

```
src/
  App.jsx                   wires pages, form, dialogs, import/export, theme
  routes.js                 sidebar groups and pages (ready or "Soon")
  db.js                     IndexedDB access and versioned migrations
  constants.js              statuses and their colours
  utils.js                  date labels, follow-up labels, sorting, search match
  index.css                 Tailwind setup and brand colour tokens (royal blue, soft purple)
  services/jobModel.js      job record rules: create, update, move, upgrade, import checks
  services/jobValidation.js form validation and duplicate detection
  services/analytics.js     dashboard calculations: ranges, KPIs, tracker, goals, series, conversion, activity
  hooks/useJobs.js          jobs state backed by IndexedDB
  hooks/useGoals.js         daily goals in the settings store, synced across tabs
  hooks/useHashRoute.js     page navigation through the URL hash (#/applications)
  hooks/usePersistentStorage.js  asks the browser to keep the data and reports the answer
  pages/OverviewPage.jsx    Overview dashboard
  pages/ApplicationsPage.jsx  My Applications (header, search, board)
  pages/BoardPage.jsx       Kanban board and drag-and-drop
  pages/WishlistPage.jsx    Saved Jobs list
  pages/SettingsPage.jsx    Settings & Data Backup
  components/
    layout/AppShell.jsx     sidebar on desktop, menu drawer on tablet/phone
    layout/Sidebar.jsx      brand, Add job, grouped navigation, storage status, theme
    ui/                     Button, StatusBadge, Tag, PageHeader, EmptyState, SearchInput, FormField, Segmented
    charts/                 ColumnChart, BarList, Meter, ChartCard (with "View as table")
    dashboard/              ActivityTracker, KpiGrid, RangeFilter, ActivityFeed, GoalsDialog
    FollowUpDoneDialog.jsx  records a completed follow-up and the next date
    Column.jsx, JobCard.jsx board column and card
    PostingLink.jsx         link to the original posting (LinkedIn or other site)
    JobFormModal.jsx        reusable add/edit form
    ErrorBoundary.jsx       recovery screen for unexpected errors
    ConfirmDialog.jsx, Modal.jsx, Icons.jsx
```

Tech: React 19, Vite, Tailwind CSS v4, `idb`, `@dnd-kit/core`.

> Data lives in this browser profile only. Export a backup before clearing site data or switching browsers.
