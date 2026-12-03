import { ExternalLinkIcon, LinkedInIcon } from './Icons.jsx';

/** Host of an http(s) address, or '' for anything else (including javascript: or data: links from an imported file). */
function hostOf(url) {
  try {
    const u = new URL(url);
    return u.protocol === 'http:' || u.protocol === 'https:' ? u.hostname.replace(/^www\./, '') : '';
  } catch {
    return '';
  }
}

/** Opens the original job posting: LinkedIn icon for LinkedIn URLs, a generic link icon otherwise. */
export default function PostingLink({ job, className = '', ...props }) {
  const host = hostOf(job.linkedinUrl);
  if (!host) return null;
  const isLinkedIn = host === 'linkedin.com' || host.endsWith('.linkedin.com');
  const site = isLinkedIn ? 'LinkedIn' : host;
  return (
    <a
      href={job.linkedinUrl}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => e.stopPropagation()}
      {...props}
      className={`shrink-0 rounded p-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500
        ${isLinkedIn ? 'text-[#0A66C2] hover:bg-blue-50 dark:text-sky-400' : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'} dark:hover:bg-slate-800 ${className}`}
      title={`Open job posting on ${site}`}
      aria-label={`Open posting for ${job.role} at ${job.company} on ${site}`}
    >
      {isLinkedIn ? <LinkedInIcon /> : <ExternalLinkIcon />}
    </a>
  );
}
