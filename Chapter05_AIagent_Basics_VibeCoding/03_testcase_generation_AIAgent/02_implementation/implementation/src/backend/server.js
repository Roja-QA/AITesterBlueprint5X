import express from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError, ENV_FILE, ISSUE_KEY_RE, config, publicSettings, resolveSettings } from './lib/config.js';
import { fetchRequirements, jiraRequest } from './lib/jira.js';
import { testLLM } from './lib/llm.js';
import { generateTestCases } from './lib/generator.js';
import { computeCoverage, sanitizeRows } from './lib/validation.js';

const PORT = Number(process.env.PORT) || 5070;
const app = express();
app.use(express.json({ limit: '1mb' }));

const wrap = (fn) => (req, res) => fn(req, res).catch((e) => {
  const known = e instanceof AppError;
  if (!known) console.error('Unexpected error:', e.message);
  res.status(known ? e.status : 500).json({ error: known ? e.message : 'Unexpected server error.' });
});

app.get('/api/settings', (_req, res) => res.json(publicSettings()));

app.post('/api/test/jira', wrap(async (req, res) => {
  if (config.mockJira) return res.json({ ok: true, message: 'MOCK mode is on (MOCK_JIRA=1): live Jira is not used.' });
  const me = await jiraRequest(resolveSettings(req.body), '/rest/api/3/myself');
  res.json({ ok: true, message: `Connected to Jira as ${me.displayName || 'user'}.` });
}));

app.post('/api/test/llm', wrap(async (req, res) => {
  res.json({ ok: true, message: await testLLM(resolveSettings(req.body)) });
}));

app.post('/api/generate', wrap(async (req, res) => {
  const cfg = resolveSettings(req.body);
  const key = String(req.body?.issueKey || '').trim().toUpperCase();
  if (!ISSUE_KEY_RE.test(key)) throw new AppError(400, 'Invalid Jira issue ID. Expected a format like VP-2.');
  const reqs = await fetchRequirements(cfg, key); // throws on failure: no test cases without a retrieved issue
  const result = await generateTestCases(cfg, reqs);
  res.json({
    mocked: cfg.mockJira,
    source: reqs.issue,
    acceptanceCriteria: reqs.acceptanceCriteria,
    acSource: reqs.acSource,
    children: reqs.children.map((c) => ({ key: c.key, summary: c.summary, issueType: c.issueType, acCount: c.acceptanceCriteria.length })),
    subtasks: reqs.subtasks,
    linkedIssues: reqs.linkedIssues,
    warnings: reqs.warnings,
    provider: cfg.provider,
    ...result,
  });
}));

// Recompute coverage, traceability and duplicates after the user edits the table.
app.post('/api/validate', wrap(async (req, res) => {
  const rows = sanitizeRows(req.body?.rows);
  const acs = Array.isArray(req.body?.acceptanceCriteria) ? req.body.acceptanceCriteria.slice(0, 300)
    .map((a) => ({ id: String(a?.id || ''), text: String(a?.text || '').slice(0, 2000) })).filter((a) => a.id) : null;
  if (!rows || !acs) throw new AppError(400, 'Invalid table data.');
  res.json({ coverage: computeCoverage(rows, acs) });
}));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

// Serve the built frontend if present (npm run build).
const dist = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../frontend/dist');
app.use(express.static(dist));

export default app;

export function startServer() {
  return app.listen(PORT, () => {
    console.log(`Backend on http://localhost:${PORT}`);
    console.log(`Config: ${ENV_FILE ? 'loaded .env' : 'no .env found'} | Jira ${config.jiraBaseUrl ? 'configured' : 'NOT configured'}`
      + ` | AI provider: ${config.provider}${config.mockJira ? ' | MOCK_JIRA=1 (mocked Jira data)' : ''}`);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) startServer();
