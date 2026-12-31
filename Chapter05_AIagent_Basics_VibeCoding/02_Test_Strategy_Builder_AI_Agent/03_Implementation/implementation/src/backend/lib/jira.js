// Jira integration (read-only): issue retrieval, Epic children, linked-issue references.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError, safeFetch } from './config.js';
import { adfToText, extractAcceptanceCriteria, truncate } from './requirements.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const MAX_DESC = 12000;
const MAX_CHILD_DESC = 1200;
const MAX_CHILDREN = 15;
const MAX_LINKS = 10;

function requireJiraConfig(cfg) {
  const missing = [];
  if (!cfg.jiraBaseUrl) missing.push('JIRA_BASE_URL');
  if (!cfg.jiraEmail) missing.push('JIRA_EMAIL');
  if (!cfg.jiraToken) missing.push('JIRA_TOKEN');
  if (missing.length) throw new AppError(400, `Missing Jira configuration in .env: ${missing.join(', ')}.`);
}

export async function jiraRequest(cfg, pathname, body) {
  requireJiraConfig(cfg);
  const auth = Buffer.from(`${cfg.jiraEmail}:${cfg.jiraToken}`).toString('base64');
  const res = await safeFetch(`${cfg.jiraBaseUrl}${pathname}`, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Basic ${auth}`, Accept: 'application/json', ...(body && { 'Content-Type': 'application/json' }) },
    body: body ? JSON.stringify(body) : undefined,
  }, 'Jira');
  if (res.ok) return res.json();
  const map = {
    400: 'Jira rejected the request (bad request).',
    401: 'Jira authentication failed. Check JIRA_EMAIL and JIRA_TOKEN in .env.',
    403: 'Permission denied: this Jira account cannot view the issue.',
    404: 'Jira issue not found, or this account does not have access to it.',
    429: 'Jira rate limit reached. Wait a moment and retry.',
  };
  throw new AppError([400, 401, 403, 404, 429].includes(res.status) ? res.status : 502, map[res.status] || `Jira returned HTTP ${res.status}.`);
}

const findField = (names, re) => Object.keys(names || {}).find((id) => re.test(names[id]));

function linkedIssues(fields) {
  return (fields.issuelinks || []).slice(0, MAX_LINKS).map((l) => {
    const other = l.outwardIssue || l.inwardIssue;
    return other && {
      key: other.key,
      relation: l.outwardIssue ? l.type?.outward : l.type?.inward,
      summary: other.fields?.summary || '',
      issueType: other.fields?.issuetype?.name || '',
    };
  }).filter(Boolean);
}

async function fetchChildren(cfg, key, acFieldId, warnings) {
  try {
    const r = await jiraRequest(cfg, '/rest/api/3/search/jql', {
      jql: `parent = "${key}" ORDER BY key ASC`,
      fields: ['summary', 'description', 'issuetype', 'status', 'priority', acFieldId].filter(Boolean),
      maxResults: MAX_CHILDREN,
    });
    const issues = r.issues || [];
    if (r.nextPageToken || r.isLast === false) warnings.push(`Only the first ${MAX_CHILDREN} child issues of ${key} were used.`);
    return issues.map((c) => {
      const f = c.fields || {};
      const description = adfToText(f.description).trim();
      const ac = extractAcceptanceCriteria({ acFieldText: acFieldId ? adfToText(f[acFieldId]).trim() : '', description }, `${c.key}:`);
      const desc = truncate(ac.descriptionRest, MAX_CHILD_DESC);
      if (desc.truncated) warnings.push(`Description of ${c.key} was truncated to keep the prompt small.`);
      return {
        key: c.key, summary: f.summary || '', issueType: f.issuetype?.name || '', status: f.status?.name || '',
        priority: f.priority?.name || '', description: desc.text, acceptanceCriteria: ac.items,
      };
    });
  } catch (e) {
    warnings.push(`Child issues of ${key} could not be retrieved: ${e.message}`);
    return [];
  }
}

// Fetch an issue and shape it into compact, traceable requirements.
export async function fetchRequirements(cfg, key) {
  if (cfg.mockJira) return loadMock(key);
  const data = await jiraRequest(cfg, `/rest/api/3/issue/${encodeURIComponent(key)}?expand=names`);
  return shapeIssue(cfg, data, (acFieldId, warnings) => fetchChildren(cfg, data.key, acFieldId, warnings));
}

export async function shapeIssue(cfg, data, getChildren) {
  const f = data.fields || {};
  const names = data.names || {};
  const warnings = [];
  const acFieldId = findField(names, /acceptance\s*criteria/i);
  const description = adfToText(f.description).trim();
  const ac = extractAcceptanceCriteria({ acFieldText: acFieldId ? adfToText(f[acFieldId]).trim() : '', description });
  const desc = truncate(ac.descriptionRest, MAX_DESC);
  if (desc.truncated) warnings.push(`Description of ${data.key} was truncated to ${MAX_DESC} characters.`);
  const issueType = f.issuetype?.name || '';
  const isEpic = /epic/i.test(issueType) || f.issuetype?.hierarchyLevel === 1;
  const children = isEpic && getChildren ? await getChildren(acFieldId, warnings) : [];
  if (isEpic && getChildren && !children.length && !warnings.some((w) => w.includes('could not'))) warnings.push(`Epic ${data.key} has no accessible child issues.`);
  const allAcs = [...ac.items, ...children.flatMap((c) => c.acceptanceCriteria)];
  if (!allAcs.length) warnings.push('No acceptance criteria were found in the Jira issue.');
  return {
    issue: {
      key: data.key,
      url: cfg.jiraBaseUrl ? `${cfg.jiraBaseUrl}/browse/${data.key}` : '',
      summary: f.summary || '',
      issueType,
      status: f.status?.name || '',
      priority: f.priority?.name || '',
      labels: f.labels || [],
      components: (f.components || []).map((c) => c.name),
      fixVersions: (f.fixVersions || []).map((v) => v.name),
      parent: f.parent ? `${f.parent.key} ${f.parent.fields?.summary || ''}`.trim() : '',
      description: desc.text,
    },
    acceptanceCriteria: allAcs,
    acSource: ac.source,
    children,
    subtasks: (f.subtasks || []).map((s) => ({ key: s.key, summary: s.fields?.summary || '' })),
    linkedIssues: linkedIssues(f),
    warnings,
  };
}

// Mock mode (MOCK_JIRA=1): serves fixtures/MOCK-*.json only. Results are flagged as mocked.
function loadMock(key) {
  const file = path.resolve(__dirname, '../fixtures', `${key}.json`);
  if (!/^MOCK-\d+$/.test(key) || !fs.existsSync(file)) throw new AppError(404, `Mock mode: no fixture for ${key}. Available: MOCK-1.`);
  return shapeIssue({ jiraBaseUrl: '' }, JSON.parse(fs.readFileSync(file, 'utf8')), null);
}
