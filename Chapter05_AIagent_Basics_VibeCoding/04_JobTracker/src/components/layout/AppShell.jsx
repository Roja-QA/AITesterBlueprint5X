import { useEffect, useRef, useState } from 'react';
import Sidebar from './Sidebar.jsx';
import { CloseIcon, MenuIcon, PlusIcon } from '../Icons.jsx';
import Button from '../ui/Button.jsx';

/**
 * Page frame: fixed sidebar on large screens (lg, 1024px+); on tablet and
 * phone a top bar with a menu button that opens the sidebar as a drawer.
 */
export default function AppShell({ children, ...sidebarProps }) {
  const [drawerOpen, setDrawerOpen] = useState(false);
  const menuButtonRef = useRef(null);
  const drawerRef = useRef(null);

  const closeDrawer = () => {
    setDrawerOpen(false);
    menuButtonRef.current?.focus();
  };

  // Drawer: Escape closes, Tab stays inside, first link gets focus.
  useEffect(() => {
    if (!drawerOpen) return;
    const el = drawerRef.current;
    el?.querySelector('a[aria-current], a, button')?.focus();
    const onKey = (e) => {
      if (e.key === 'Escape') closeDrawer();
      if (e.key !== 'Tab' || !el) return;
      const items = [...el.querySelectorAll('a[href], button:not([disabled])')];
      if (!items.length) return;
      if (e.shiftKey && document.activeElement === items[0]) { e.preventDefault(); items[items.length - 1].focus(); }
      else if (!e.shiftKey && document.activeElement === items[items.length - 1]) { e.preventDefault(); items[0].focus(); }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  // Close the drawer when the window grows to desktop width.
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onChange = () => mq.matches && setDrawerOpen(false);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  const navigateAndClose = (id) => {
    sidebarProps.onNavigate(id);
    setDrawerOpen(false);
  };
  const addAndClose = () => {
    setDrawerOpen(false);
    sidebarProps.onAddJob();
  };

  return (
    <div className="flex h-full">
      <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block dark:border-slate-800 dark:bg-slate-900" aria-label="Sidebar">
        <Sidebar {...sidebarProps} />
      </aside>

      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px]" onClick={closeDrawer} aria-hidden="true" />
          <div ref={drawerRef} role="dialog" aria-modal="true" aria-label="Navigation" className="absolute inset-y-0 left-0 w-72 max-w-[85vw] border-r border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
            <button type="button" onClick={closeDrawer} aria-label="Close menu" className="absolute top-4 right-3 z-10 rounded-md p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800">
              <CloseIcon />
            </button>
            <Sidebar {...sidebarProps} onNavigate={navigateAndClose} onAddJob={addAndClose} />
          </div>
        </div>
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-3 py-2 lg:hidden dark:border-slate-800 dark:bg-slate-900">
          <button
            ref={menuButtonRef}
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            aria-expanded={drawerOpen}
            className="rounded-md p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            <MenuIcon width={20} height={20} />
          </button>
          <img src="/favicon.svg" alt="" className="h-6 w-6" />
          <span className="mr-auto text-[15px] font-semibold">CareerFlow</span>
          <Button variant="primary" size="sm" icon={<PlusIcon />} onClick={sidebarProps.onAddJob} aria-label="Add job">
            <span className="hidden sm:inline">Add job</span>
          </Button>
        </div>
        {children}
      </div>
    </div>
  );
}
