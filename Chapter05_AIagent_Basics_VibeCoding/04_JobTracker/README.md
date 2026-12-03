# CareerFlow – Personal Job Search Assistant

**Apply. Track. Follow Up. Get Hired.**

A local-first job-search tracker for one job seeker. Everything is stored in the browser's **IndexedDB**: no backend, no login, no API calls.

> CareerFlow is being built in stages from the original Job Tracker (see `Prompts/`). Stage 1 (foundation) is done.

## Run it

```bash
npm install
npm run dev        # opens http://localhost:5173
```

Keep that terminal open while you use the app (`Ctrl+C` stops it). Production build: `npm run build`, then `npm run preview`.

**Always use http://localhost:5173.** Browser data belongs to the exact address, so the same app on another port would open with an empty board. The dev server is pinned to 5173: if that port is busy it stops with `Port 5173 is already in use` instead of moving elsewhere. Close the other server (or its terminal) and run `npm run dev` again.

**Windows PowerShell:** if `npm` fails with *running scripts is disabled* / *UnauthorizedAccess*, run `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` once, or use `npm.cmd run dev`.

## Features

- **Board** with 6 columns: Wishlist → Applied → Follow-up → Interview → Offer → Rejected, each with a live count and its own scroll
- **Drag and drop** between columns: mouse, touch (press and hold) and keyboard (focus a card, press Space, use the arrow keys, Space to drop)
- **Add / edit** through a form that checks required fields, URL format, and that dates aren't in the future
- **Job details:** company, role, LinkedIn URL, job source, location, resume used, salary, job description, notes
- **Separate dates:** *Date saved* and *Date applied*. Wishlist cards show "Saved 3d ago", other columns show "Applied 3d ago"
- **Status history:** every status change (drag or form) is recorded with a timestamp, for later analytics
- **Unsaved-changes protection:** closing an edited form asks before discarding
- **Delete** with a confirmation dialog
- **Search** by company or role (`/` focuses it), **sort** each column by date
- **Light/dark mode**, **export** to JSON and **import** from JSON (accepts both CareerFlow and old Job Tracker backups)

- **Several tabs at once:** changes appear in every open tab. Saving an edit applies only the fields you changed to the latest saved copy, so a stale tab can't erase another tab's work. Editing a job deleted elsewhere is refused with a message.
- **Storage status:** the app asks the browser to protect its data. If the browser declines, a note under the search bar suggests exporting backups.

Shortcuts: `N` adds a job, `/` focuses search, `Esc` closes dialogs, double-click a card to edit it. Shortcuts ignore Ctrl/Alt/Cmd combinations.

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

### Job record (v2)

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
| status         | `wishlist` \| `applied` \| `followup` \| `interview` \| `offer` \| `rejected` |
| savedAt        | `YYYY-MM-DD` |
| appliedAt      | `YYYY-MM-DD`, or empty while in Wishlist |
| statusHistory  | `[{ status, at, migrated? }]` |
| createdAt, updatedAt | ISO timestamps |

### Migrations

Migrations live in `src/db.js` and run once, in order, when the app opens an older database. If a step fails, the whole upgrade is rolled back and the old data is left untouched.

- **v1 → v2:** saves a snapshot of all v1 jobs in `backups`, then upgrades each job. The old `dateApplied` becomes `savedAt` for Wishlist jobs and `appliedAt` for the rest. New fields start empty, and each job gets one history entry for its current status, marked `migrated`.

If another tab still has the old version open, the upgrade waits and the page says so.

## Project structure

```
src/
  App.jsx                   app shell: header, navigation, form/confirm dialogs, import/export, theme
  db.js                     IndexedDB access and versioned migrations
  constants.js              statuses and colors
  utils.js                  date labels, URL check, sorting
  services/jobModel.js      job record rules: create, update, move, upgrade, import checks
  hooks/useJobs.js          jobs state backed by IndexedDB
  hooks/useHashRoute.js     page navigation through the URL hash (#/board)
  hooks/usePersistentStorage.js  asks the browser to keep the data and reports the answer
  pages/BoardPage.jsx       Kanban board and drag-and-drop
  components/
    AppNav.jsx              page tabs
    Column.jsx, JobCard.jsx board column and card
    JobFormModal.jsx        add/edit form with validation
    ErrorBoundary.jsx       recovery screen for unexpected errors
    ConfirmDialog.jsx, Modal.jsx, Icons.jsx
```

Tech: React 19, Vite, Tailwind CSS v4, `idb`, `@dnd-kit/core`.

> Data lives in this browser profile only. Export a backup before clearing site data or switching browsers.
