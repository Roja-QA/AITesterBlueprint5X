import { forwardRef } from 'react';
import { CloseIcon, SearchIcon } from '../Icons.jsx';

/** Search box with a clear button. */
const SearchInput = forwardRef(function SearchInput({ value, onChange, placeholder, label, className = '' }, ref) {
  return (
    <div className={`relative ${className}`}>
      <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-slate-400" />
      <input
        ref={ref}
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className="h-9 w-full rounded-lg border border-slate-200 bg-white pr-8 pl-8 text-sm outline-none placeholder:text-slate-400 focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20 dark:border-slate-700 dark:bg-slate-950 [&::-webkit-search-cancel-button]:hidden"
      />
      {value && (
        <button type="button" onClick={() => onChange('')} className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200" aria-label="Clear search">
          <CloseIcon width={14} height={14} />
        </button>
      )}
    </div>
  );
});

export default SearchInput;
