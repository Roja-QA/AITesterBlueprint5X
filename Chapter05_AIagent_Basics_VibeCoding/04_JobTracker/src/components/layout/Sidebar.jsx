import { NAV_GROUPS } from '../../routes.js';
import { MoonIcon, PlusIcon, ShieldIcon, SunIcon } from '../Icons.jsx';
import Button from '../ui/Button.jsx';

function Brand() {
  return (
    <div className="flex items-center gap-2.5 px-3">
      <img src="/favicon.svg" alt="" className="h-8 w-8" />
      <div className="min-w-0">
        <p className="text-[15px] leading-tight font-semibold text-slate-900 dark:text-white">CareerFlow</p>
        <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">Apply. Track. Follow Up. Get Hired.</p>
      </div>
    </div>
  );
}

function NavItem({ item, active, onNavigate, badge }) {
  const Icon = item.icon;
  const base = 'flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-[13px] font-medium';
  if (!item.ready) {
    return (
      <li>
        <span aria-disabled="true" title={`Coming in the ${item.stage} stage`} className={`${base} cursor-not-allowed text-slate-400 dark:text-slate-500`}>
          <Icon className="shrink-0 opacity-70" />
          <span className="truncate">{item.label}</span>
          <span className="ml-auto rounded bg-slate-100 px-1.5 py-px text-[10px] font-semibold tracking-wide text-slate-500 uppercase dark:bg-slate-800 dark:text-slate-400">
            Soon<span className="sr-only">, not available yet</span>
          </span>
        </span>
      </li>
    );
  }
  return (
    <li>
      <a
        href={`#/${item.id}`}
        onClick={(e) => { e.preventDefault(); onNavigate(item.id); }}
        aria-current={active ? 'page' : undefined}
        className={`${base} transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500
          ${active
            ? 'bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200'
            : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white'}`}
      >
        <Icon className={`shrink-0 ${active ? 'text-brand-600 dark:text-brand-300' : ''}`} />
        <span className="truncate">{item.label}</span>
        {badge?.count > 0 && (
          <span className={`relative ml-auto rounded-full px-1.5 text-[11px] font-semibold tabular-nums ${badge.urgent ? 'bg-rose-600 text-white dark:bg-rose-500' : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'}`} title={badge.title}>
            <span className="sr-only">, </span>{badge.count}<span className="sr-only"> {badge.title}</span>
          </span>
        )}
      </a>
    </li>
  );
}

const STORAGE_LABEL = {
  persisted: { text: 'Storage protected', cls: 'text-emerald-600 dark:text-emerald-400' },
  'not-persisted': { text: 'Back up your data', cls: 'text-amber-600 dark:text-amber-400' },
};

/** Sidebar content, used both as the desktop rail and inside the mobile drawer. */
export default function Sidebar({ route, onNavigate, onAddJob, theme, onToggleTheme, storage, badges = {} }) {
  const storageInfo = STORAGE_LABEL[storage];
  return (
    <div className="flex h-full flex-col gap-4 py-4">
      <Brand />
      <div className="px-3">
        <Button variant="primary" className="w-full" icon={<PlusIcon />} onClick={onAddJob} title="Add job (N)">
          Add job
        </Button>
      </div>
      <nav aria-label="Main" className="thin-scroll flex-1 space-y-5 overflow-y-auto px-2">
        {NAV_GROUPS.map((group) => (
          <div key={group.label}>
            <h2 className="mb-1 px-3 text-[11px] font-semibold tracking-wider text-slate-500 uppercase dark:text-slate-500">{group.label}</h2>
            <ul className="space-y-0.5">
              {group.items.map((item) => <NavItem key={item.id} item={item} active={item.id === route} onNavigate={onNavigate} badge={badges[item.id]} />)}
            </ul>
          </div>
        ))}
      </nav>
      <div className="flex items-center gap-2 border-t border-slate-200 px-3 pt-3 dark:border-slate-800">
        {storageInfo ? (
          <a
            href="#/settings"
            onClick={(e) => { e.preventDefault(); onNavigate('settings'); }}
            className={`mr-auto inline-flex items-center gap-1.5 rounded-md px-1.5 py-1 text-xs font-medium hover:bg-slate-100 dark:hover:bg-slate-800 ${storageInfo.cls}`}
          >
            <ShieldIcon width={14} height={14} /> {storageInfo.text}
          </a>
        ) : <span className="mr-auto" />}
        <Button variant="ghost" size="sm" onClick={onToggleTheme} aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`} title="Toggle theme">
          {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
        </Button>
      </div>
    </div>
  );
}
