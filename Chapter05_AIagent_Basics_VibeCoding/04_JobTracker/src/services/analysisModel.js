/**
 * Saved Job Match analyses. Each record keeps the job details as entered,
 * which resume version was compared (a name snapshot, so the history still
 * reads correctly after the resume is renamed or deleted) and the full
 * result, so a saved analysis shows exactly what was seen at the time.
 * Analyses of the same job description share `jobKey`, which is how
 * different resume versions are compared.
 */
import { isIsoTime, newId, str } from './core.js';
import { ENGINE_VERSION, jobKey } from './matchText.js';
import { resumeLabel } from './resumeModel.js';

export function createAnalysis({ jobTitle, company, jobUrl, jobDescription, jobId }, resume, result, now = new Date()) {
  return {
    id: newId(),
    jobKey: jobKey(jobDescription),
    jobTitle: str(jobTitle).trim(),
    company: str(company).trim(),
    jobUrl: str(jobUrl).trim(),
    jobDescription: str(jobDescription).trim(),
    jobId: str(jobId),
    resumeId: resume.id,
    resumeFamilyId: resume.familyId,
    resumeLabel: resumeLabel(resume),
    resumeFileName: resume.fileName,
    engineVersion: ENGINE_VERSION,
    result,
    createdAt: now.toISOString(),
  };
}

/** Clean a stored or imported record; null if unusable. */
export function normalizeAnalysis(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !raw.id) return null;
  const jd = str(raw.jobDescription).trim();
  const r = raw.result;
  if (!jd || !r || typeof r !== 'object' || !r.scores || !Array.isArray(r.skills)) return null;
  return {
    id: raw.id,
    jobKey: str(raw.jobKey) || jobKey(jd),
    jobTitle: str(raw.jobTitle).trim(),
    company: str(raw.company).trim(),
    jobUrl: str(raw.jobUrl).trim(),
    jobDescription: jd,
    jobId: str(raw.jobId),
    resumeId: str(raw.resumeId),
    resumeFamilyId: str(raw.resumeFamilyId),
    resumeLabel: str(raw.resumeLabel) || 'Resume',
    resumeFileName: str(raw.resumeFileName),
    engineVersion: Number(raw.engineVersion) || 1,
    result: r,
    createdAt: isIsoTime(raw.createdAt) ? raw.createdAt : new Date(0).toISOString(),
  };
}

export const analysisTitle = (a) => [a.jobTitle, a.company].filter(Boolean).join(' at ') || 'Untitled job';

/**
 * Saved analyses grouped by job description, newest group first:
 * [{ jobKey, title, latest, analyses: [...newest first], resumes: n }]
 */
export function groupAnalyses(analyses) {
  const groups = new Map();
  for (const a of analyses) {
    const g = groups.get(a.jobKey) || { jobKey: a.jobKey, analyses: [] };
    g.analyses.push(a);
    groups.set(a.jobKey, g);
  }
  return [...groups.values()].map((g) => {
    const list = g.analyses.sort((x, y) => y.createdAt.localeCompare(x.createdAt));
    return { jobKey: g.jobKey, title: analysisTitle(list[0]), latest: list[0], analyses: list, resumes: new Set(list.map((a) => a.resumeId)).size };
  }).sort((x, y) => y.latest.createdAt.localeCompare(x.latest.createdAt));
}

/** The newest analysis per resume version, for side-by-side comparison. */
export function latestPerResume(analyses) {
  const by = new Map();
  for (const a of [...analyses].sort((x, y) => y.createdAt.localeCompare(x.createdAt))) if (!by.has(a.resumeId)) by.set(a.resumeId, a);
  return [...by.values()].sort((x, y) => (y.result.scores.overall.value ?? -1) - (x.result.scores.overall.value ?? -1));
}

export function filterAnalyses(groups, query) {
  const q = str(query).trim().toLowerCase();
  if (!q) return groups;
  return groups.filter((g) => g.analyses.some((a) => [a.jobTitle, a.company, a.resumeLabel].some((v) => v.toLowerCase().includes(q))));
}
