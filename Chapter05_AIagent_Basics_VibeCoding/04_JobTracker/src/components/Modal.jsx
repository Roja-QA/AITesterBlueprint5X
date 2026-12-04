import { useEffect, useRef } from 'react';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/**
 * Accessible overlay: closes on Escape or backdrop click, keeps Tab focus
 * inside the dialog, and returns focus to the element that opened it.
 * The dialog never exceeds the window height; children can use flex layout
 * to keep their header and footer visible while the body scrolls.
 * placement="right" shows it as a full-height panel on the right.
 */
export default function Modal({ open, onClose, labelledBy, children, size = 'max-w-lg', placement = 'center' }) {
  const dialogRef = useRef(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  // Remember the opener during render: autoFocus inside the dialog moves focus before effects run.
  const openerRef = useRef(null);
  const wasOpenRef = useRef(false);
  if (open && !wasOpenRef.current) openerRef.current = document.activeElement;
  wasOpenRef.current = open;

  useEffect(() => {
    if (!open) return;
    const opener = openerRef.current;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    // Move focus into the dialog unless a child already took it (autoFocus or
    // its own effect): keyboard and screen-reader users start inside.
    const dialog = dialogRef.current;
    if (dialog && !dialog.contains(document.activeElement)) {
      const target = dialog.querySelector('[autofocus]') || dialog.querySelector(FOCUSABLE);
      target?.focus();
    }

    const onKey = (e) => {
      // With a dialog open on top of another (e.g. a round over the job panel), only the top one reacts.
      const open = document.querySelectorAll('[role=dialog][aria-modal=true]');
      if (open.length && open[open.length - 1] !== dialogRef.current) return;
      if (e.key === 'Escape') {
        onCloseRef.current();
        return;
      }
      if (e.key !== 'Tab' || !dialogRef.current) return;
      const items = [...dialogRef.current.querySelectorAll(FOCUSABLE)].filter((el) => el.offsetParent !== null);
      if (!items.length) return;
      const first = items[0];
      const last = items[items.length - 1];
      const inside = dialogRef.current.contains(document.activeElement);
      if (e.shiftKey && (document.activeElement === first || !inside)) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && (document.activeElement === last || !inside)) {
        e.preventDefault();
        first.focus();
      }
    };
    // Capture phase: a control that stops key events from bubbling (e.g. card
    // buttons that must not start a drag) can't swallow Escape or Tab.
    document.addEventListener('keydown', onKey, true);

    return () => {
      document.removeEventListener('keydown', onKey, true);
      document.body.style.overflow = prevOverflow;
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, [open]);

  if (!open) return null;
  const right = placement === 'right';
  return (
    <div
      className={`fixed inset-0 z-50 flex bg-slate-900/40 backdrop-blur-[2px] ${right ? 'justify-end' : 'items-center justify-center p-4'}`}
      onMouseDown={(e) => e.target === e.currentTarget && onCloseRef.current()}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        className={`flex max-h-full w-full ${size} flex-col overflow-hidden border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900 ${right ? 'h-full border-l' : 'rounded-xl border'}`}
      >
        {children}
      </div>
    </div>
  );
}
