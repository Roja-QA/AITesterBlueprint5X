import { useEffect, useState } from 'react';
import PageHeader from '../components/ui/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import { DownloadIcon, MoonIcon, ShieldIcon, SunIcon, UploadIcon } from '../components/Icons.jsx';
import { DB_VERSION, getBackups } from '../db.js';

function Card({ title, description, children }) {
  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h2>
      {description && <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">{description}</p>}
      <div className="mt-4">{children}</div>
    </section>
  );
}

const STORAGE_TEXT = {
  persisted: { title: 'Protected', body: 'The browser has agreed not to clear CareerFlow data automatically.', cls: 'text-emerald-700 bg-emerald-50 dark:bg-emerald-500/10 dark:text-emerald-300' },
  'not-persisted': { title: 'Not protected', body: 'The browser may clear site data when disk space runs low. Export a backup regularly.', cls: 'text-amber-800 bg-amber-50 dark:bg-amber-500/10 dark:text-amber-300' },
  unsupported: { title: 'Unknown', body: 'This browser does not report storage protection. Export a backup regularly.', cls: 'text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-300' },
  checking: { title: 'Checking…', body: '', cls: 'text-slate-700 bg-slate-100 dark:bg-slate-800 dark:text-slate-300' },
};

const SHORTCUTS = [
  ['N', 'Add a job'],
  ['/', 'Search (My Applications)'],
  ['Esc', 'Close a dialog or menu'],
  ['Space', 'Pick up / drop a focused card, then arrow keys to move it'],
  ['Double-click', 'Edit a card'],
];

/** Settings & Data Backup: theme, export/import, storage status, shortcuts. */
export default function SettingsPage({ theme, onThemeChange, onExport, onImport, storage, jobCount }) {
  const [snapshots, setSnapshots] = useState(null);
  useEffect(() => {
    getBackups().then((b) => setSnapshots(b.length)).catch(() => setSnapshots(null));
  }, [jobCount]);
  const s = STORAGE_TEXT[storage] || STORAGE_TEXT.checking;

  const themeOption = (value, label, Icon) => (
    <label className={`flex flex-1 cursor-pointer items-center gap-2 rounded-lg border px-3 py-2.5 text-sm font-medium
      has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500
      ${theme === value ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'border-slate-200 hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800'}`}>
      <input type="radio" name="theme" value={value} checked={theme === value} onChange={() => onThemeChange(value)} className="sr-only" />
      <Icon /> {label}
    </label>
  );

  return (
    <>
      <PageHeader title="Settings & Data Backup" description="Appearance, backups and how your data is stored." />
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto grid max-w-3xl gap-5">
          <Card title="Appearance" description="Choose a light or dark interface.">
            <fieldset className="flex max-w-sm gap-3">
              <legend className="sr-only">Theme</legend>
              {themeOption('light', 'Light', SunIcon)}
              {themeOption('dark', 'Dark', MoonIcon)}
            </fieldset>
          </Card>

          <Card title="Backup and restore" description="Your jobs live only in this browser. Export a backup file to keep a copy or move to another computer.">
            <div className="flex flex-wrap gap-2">
              <Button variant="primary" icon={<DownloadIcon />} onClick={onExport} title="Export all jobs as JSON">Export backup (.json)</Button>
              <Button icon={<UploadIcon />} onClick={onImport} title="Import jobs from a JSON backup">Restore from backup…</Button>
            </div>
            <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
              The backup includes your jobs (with their interview rounds and notes), daily goals, your interview question bank, saved job match analyses, and your offers with their decision notes and priorities. Restoring replaces all current jobs after you confirm; a snapshot of the current data is kept first. Questions, analyses and offers in the file are added; none are deleted. Backups from the older Job Tracker also work.
            </p>
            <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              Resume files in My Resumes are not included in this backup file. Keep your own copies of them; restoring a backup keeps the resume library as it is, and jobs keep the name of the resume they used.
            </p>
          </Card>

          <Card title="Storage">
            <div className={`flex items-start gap-3 rounded-lg p-3 text-sm ${s.cls}`} data-testid="storage-status">
              <ShieldIcon className="mt-0.5 shrink-0" />
              <div>
                <p className="font-semibold">{s.title}</p>
                {s.body && <p className="mt-0.5">{s.body}</p>}
              </div>
            </div>
            <dl className="mt-4 grid grid-cols-1 gap-3 text-sm sm:grid-cols-3">
              <div><dt className="text-slate-500 dark:text-slate-400">Jobs</dt><dd className="font-medium tabular-nums">{jobCount}</dd></div>
              <div><dt className="text-slate-500 dark:text-slate-400">Automatic snapshots</dt><dd className="font-medium tabular-nums">{snapshots ?? '–'}</dd></div>
              <div><dt className="text-slate-500 dark:text-slate-400">Database version</dt><dd className="font-medium tabular-nums">{DB_VERSION}</dd></div>
            </dl>
          </Card>

          <Card title="Keyboard shortcuts">
            <dl className="grid gap-2 text-sm">
              {SHORTCUTS.map(([key, what]) => (
                <div key={key} className="flex items-center gap-3">
                  <dt><kbd className="rounded border border-slate-300 bg-slate-50 px-1.5 py-0.5 font-mono text-xs dark:border-slate-600 dark:bg-slate-800">{key}</kbd></dt>
                  <dd className="text-slate-600 dark:text-slate-300">{what}</dd>
                </div>
              ))}
            </dl>
          </Card>
        </div>
      </div>
    </>
  );
}
