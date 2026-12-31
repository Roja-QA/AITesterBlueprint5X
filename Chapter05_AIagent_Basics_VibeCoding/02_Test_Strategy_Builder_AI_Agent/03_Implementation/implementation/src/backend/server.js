import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AppError, ENV_FILE, ISSUE_KEY_RE, config, publicSettings, resolveSettings } from './lib/config.js';
import { fetchRequirements, jiraRequest } from './lib/jira.js';
import { testLLM } from './lib/llm.js';
import { generateStrategy } from './lib/generator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 5080;
// Local dev reads the canonical template; deployments use the copy bundled next to this file.
const TEMPLATE_PATH = [
  path.resolve(__dirname, '../../../../02_Plan/Teststrategy.md'),
  path.resolve(__dirname, 'Teststrategy.md'),
].find((p) => fs.existsSync(p));

const app = express();
app.use(express.json({ limit: '100kb' }));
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
  if (!ISSUE_KEY_RE.test(key)) throw new AppError(400, 'Invalid Jira issue ID. Expected a format like PROJ-123.');
  if (!TEMPLATE_PATH) throw new AppError(500, 'Test strategy template (Teststrategy.md) not found.');
  const template = fs.readFileSync(TEMPLATE_PATH, 'utf8');
  const reqs = await fetchRequirements(cfg, key); // throws on failure: no strategy without a retrieved issue
  const result = await generateStrategy(cfg, reqs, template);
  res.json({
    ...result,
    mocked: cfg.mockJira,
    source: { key: reqs.issue.key, url: reqs.issue.url, summary: reqs.issue.summary, issueType: reqs.issue.issueType },
    acCount: reqs.acceptanceCriteria.length,
    childCount: reqs.children.length,
    warnings: reqs.warnings,
    provider: cfg.provider,
  });
}));

app.use('/api', (_req, res) => res.status(404).json({ error: 'Not found.' }));

export default app;

export function startServer() {
  return app.listen(PORT, () => {
    console.log(`Backend on http://localhost:${PORT}`);
    console.log(`Config: ${ENV_FILE ? 'loaded .env' : 'no .env found'} | Jira ${config.jiraBaseUrl ? 'configured' : 'NOT configured'}`
      + ` | LLM provider: ${config.provider}${config.mockJira ? ' | MOCK_JIRA=1 (mocked Jira data)' : ''}`);
  });
}

if (!process.env.VERCEL && process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) startServer();
