/**
 * Form validation and duplicate detection for jobs. Pure functions, no React.
 */
import { isDateString, isTimeString, todayISO } from './jobModel.js';

// Practical email check: something@domain.tld, no spaces.
const EMAIL_RE = /^[^\s@]+@[^\s@.]+(\.[^\s@.]+)+$/;

export function isValidEmail(value) {
  return EMAIL_RE.test(value);
}

/** Phone: digits with optional +, spaces, dashes, dots and brackets; 7–15 digits. */
export function isValidPhone(value) {
  const v = String(value).trim();
  if (!/^\+?[\d\s\-().]+$/.test(v)) return false;
  const digits = v.replace(/\D/g, '').length;
  return digits >= 7 && digits <= 15;
}

export function isValidUrl(value) {
  try {
    const u = new URL(value);
    return (u.protocol === 'http:' || u.protocol === 'https:') && Boolean(u.hostname.includes('.') || u.hostname === 'localhost');
  } catch {
    return false;
  }
}

const formatDay = (iso) => {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
};

/**
 * Validate job form values. Returns { field: message } for each problem.
 * `today` is injectable for tests.
 */
export function validateJobForm(f, today = todayISO()) {
  const errors = {};
  const text = (k) => String(f[k] ?? '').trim();

  if (!text('company')) errors.company = 'Enter the company name.';
  else if (text('company').length > 120) errors.company = 'Company name is too long (max 120 characters).';
  if (!text('role')) errors.role = 'Enter the job title.';
  else if (text('role').length > 150) errors.role = 'Job title is too long (max 150 characters).';

  if (text('linkedinUrl') && !isValidUrl(text('linkedinUrl'))) {
    errors.linkedinUrl = 'Enter a full web address, e.g. https://www.linkedin.com/jobs/view/123';
  }
  if (text('contactEmail') && !isValidEmail(text('contactEmail'))) {
    errors.contactEmail = 'Enter a valid email address, e.g. priya@company.com';
  }

  if (text('contactPhone') && !isValidPhone(text('contactPhone'))) {
    errors.contactPhone = 'Enter a phone number with 7 to 15 digits, e.g. +91 98765 43210';
  }

  // Dates
  if (!f.savedAt) errors.savedAt = 'Enter the date you saved this job.';
  else if (!isDateString(f.savedAt)) errors.savedAt = 'Enter a valid date.';
  else if (f.savedAt > today) errors.savedAt = 'Date saved can’t be in the future.';

  if (f.status !== 'wishlist') {
    if (!f.appliedAt) errors.appliedAt = 'Enter the date you applied.';
    else if (!isDateString(f.appliedAt)) errors.appliedAt = 'Enter a valid date.';
    else if (f.appliedAt > today) errors.appliedAt = 'Date applied can’t be in the future.';
  }

  if (f.followUpDate) {
    const start = f.status !== 'wishlist' && isDateString(f.appliedAt) ? f.appliedAt : f.savedAt;
    if (!isDateString(f.followUpDate)) errors.followUpDate = 'Enter a valid date.';
    else if (isDateString(start) && f.followUpDate < start) {
      errors.followUpDate = `Follow-up can’t be before the date ${f.status !== 'wishlist' ? 'applied' : 'saved'} (${formatDay(start)}).`;
    }
  }

  // Interview date may be in the future (scheduled) or past (attended), but not before applying.
  if (f.interviewDate) {
    if (!isDateString(f.interviewDate)) errors.interviewDate = 'Enter a valid date.';
    else if (f.status !== 'wishlist' && isDateString(f.appliedAt) && f.interviewDate < f.appliedAt) {
      errors.interviewDate = `Interview can’t be before the date applied (${formatDay(f.appliedAt)}).`;
    }
  }
  if (f.interviewTime) {
    if (!isTimeString(f.interviewTime)) errors.interviewTime = 'Enter a valid time.';
    else if (!f.interviewDate) errors.interviewTime = 'Add the interview date too, or clear the time.';
  }
  return errors;
}

/** Comparable form of a posting URL: host without www, path without trailing slash; query and hash ignored. */
export function normalizeUrl(value) {
  try {
    const u = new URL(String(value).trim());
    return `${u.hostname.replace(/^www\./, '').toLowerCase()}${u.pathname.replace(/\/+$/, '').toLowerCase()}`;
  } catch {
    return '';
  }
}

const normText = (v) => String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');

/**
 * Other jobs at the same company (case and spacing ignored). Not a duplicate
 * on its own (people apply for several roles), so the form only mentions it.
 */
export function findSameCompany(jobs, candidate, excludeId = null) {
  const company = normText(candidate.company);
  if (!company) return [];
  return jobs.filter((j) => j.id !== excludeId && normText(j.company) === company);
}

/**
 * Existing jobs that look like the same posting: same posting URL, or the
 * same company and job title (case and spacing ignored).
 * Returns [{ job, reason: 'url' | 'company-role' }].
 */
export function findDuplicates(jobs, candidate, excludeId = null) {
  const url = normalizeUrl(candidate.linkedinUrl);
  const company = normText(candidate.company);
  const role = normText(candidate.role);
  const out = [];
  for (const job of jobs) {
    if (job.id === excludeId) continue;
    if (url && normalizeUrl(job.linkedinUrl) === url) out.push({ job, reason: 'url' });
    else if (company && role && normText(job.company) === company && normText(job.role) === role) out.push({ job, reason: 'company-role' });
  }
  return out;
}
