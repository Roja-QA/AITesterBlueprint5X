# Job Tracker (local-first)

A Kanban-style job application tracker that runs entirely in your browser. Data is stored in **IndexedDB** — no backend, no login, no API calls.

## Run it

```bash
npm install
npm run dev        # opens http://localhost:5173
```

Production build: `npm run build` then `npm run preview`.

## Features

- **6 columns:** Wishlist → Applied → Follow-up → Interview → Offer → Rejected, each with a live card count and its own scroll
- **Drag and drop** between columns (`@dnd-kit/core`): mouse, touch (press and hold) and keyboard (focus a card, press Space, use the arrow keys, Space to drop)
- **Add / edit** through a modal form that checks required fields (company, role) and the URL format before saving
- **Delete** with a confirmation dialog
- **Cards** show company, role, resume tag, salary, days since applied and a LinkedIn link
- **Search** by company or role (press `/` to focus it)
- **Sort** each column by date (newest/oldest); the choice is remembered
- **Light/dark mode** toggle (remembered; first visit follows the OS setting)
- **Export** all jobs as a JSON backup and **Import** one to restore (replaces current data after you confirm)
- Resume field suggests resume names you have used before

Shortcuts: `N` adds a job, `/` focuses search, `Esc` closes dialogs, double-click a card to edit it.

> Moving a card out of **Wishlist** sets its "Date applied" to today. You can change the date later in the edit form.

## Data model

| Field        | Type                              |
|--------------|-----------------------------------|
| id           | UUID                              |
| company      | string, required                  |
| role         | string, required                  |
| linkedinUrl  | http(s) URL, optional             |
| resume       | string, optional                  |
| dateApplied  | `YYYY-MM-DD`, defaults to today   |
| salary       | string, optional                  |
| notes        | string, optional                  |
| status       | `wishlist` \| `applied` \| `followup` \| `interview` \| `offer` \| `rejected` |
| createdAt / updatedAt | ISO timestamps           |

IndexedDB database `job-tracker`, object store `jobs` (keyPath `id`, index on `status`).

## Project structure

```
src/
  App.jsx                 board, toolbar, drag-and-drop, import/export, theme
  db.js                   IndexedDB access through `idb`
  constants.js            columns and colors
  utils.js                dates, validation, import normalization
  components/
    Column.jsx            droppable column with count and sort toggle
    JobCard.jsx           draggable card
    JobFormModal.jsx      add/edit form with validation
    ConfirmDialog.jsx     delete/import confirmation
    Modal.jsx, Icons.jsx
```

Tech: React 19, Vite, Tailwind CSS v4, `idb`, `@dnd-kit/core`.

> Data lives in this browser profile only. Export a backup before clearing site data or switching browsers.
