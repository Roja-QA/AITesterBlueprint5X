const TONES = {
  neutral: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  accent: 'bg-accent-50 text-accent-700 dark:bg-accent-500/15 dark:text-accent-300',
  warning: 'bg-amber-50 text-amber-800 dark:bg-amber-500/15 dark:text-amber-300',
  danger: 'bg-rose-50 text-rose-700 dark:bg-rose-500/15 dark:text-rose-300',
  success: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-300',
};

/**
 * Small rounded label for metadata (resume, salary, follow-up...). `relative`
 * keeps screen-reader-only text inside it from escaping a scrolling board.
 */
export default function Tag({ tone = 'neutral', icon, children, className = '', ...props }) {
  return (
    <span className={`relative inline-flex max-w-full items-center gap-1 truncate rounded-md px-1.5 py-0.5 text-[11px] font-medium ${TONES[tone]} ${className}`} {...props}>
      {icon}
      <span className="truncate">{children}</span>
    </span>
  );
}
