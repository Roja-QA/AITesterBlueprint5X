import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const INSUFFICIENT = 'Insufficient information to determine.';
export const ISSUE_KEY_RE = /^[A-Z][A-Z0-9_]*-\d+$/;

export class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// Load the nearest .env walking up from this folder (local dev only).
function findEnv(dir) {
  for (let d = dir; ; d = path.dirname(d)) {
    const f = path.join(d, '.env');
    if (fs.existsSync(f)) return f;
    if (path.dirname(d) === d) return null;
  }
}
export const ENV_FILE = process.env.VERCEL ? null : (process.env.ENV_PATH || findEnv(__dirname));
if (ENV_FILE && fs.existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

const trimUrl = (v) => String(v || '').trim().replace(/\/+$/, '');

// Server defaults. Never mutated: each request may carry its own overrides.
export const config = Object.freeze({
  jiraBaseUrl: trimUrl(process.env.JIRA_BASE_URL),
  jiraEmail: (process.env.JIRA_EMAIL || '').trim(),
  jiraToken: (process.env.JIRA_TOKEN || process.env.JIRA_API_TOKEN || '').trim(),
  provider: process.env.LLM_PROVIDER || (process.env.GROQ_API_KEY || process.env.VERCEL ? 'groq' : 'ollama'),
  groqKey: (process.env.GROQ_API_KEY || '').trim(),
  groqModel: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  ollamaUrl: trimUrl(process.env.OLLAMA_URL || 'http://localhost:11434'),
  ollamaModel: process.env.OLLAMA_MODEL || '',
  mockJira: process.env.MOCK_JIRA === '1',
});

// Merge request overrides over server defaults. Blank values keep the default.
export function resolveSettings(body, defaults = config) {
  const c = (body && typeof body.config === 'object' && body.config) || {};
  const str = (v) => (typeof v === 'string' ? v.trim() : '');
  const url = (v, label) => {
    const s = trimUrl(str(v));
    if (s && !/^https?:\/\/[^\s/]+/i.test(s)) throw new AppError(400, `${label} must start with http:// or https://.`);
    return s;
  };
  const s = { ...defaults };
  const jiraUrl = url(c.jiraBaseUrl, 'Jira URL');
  // The server's Jira credentials are only ever sent to the server's Jira URL.
  if (jiraUrl && jiraUrl !== defaults.jiraBaseUrl) Object.assign(s, { jiraBaseUrl: jiraUrl, jiraEmail: '', jiraToken: '' });
  if (str(c.jiraEmail)) s.jiraEmail = str(c.jiraEmail);
  if (str(c.jiraToken)) s.jiraToken = str(c.jiraToken);
  if (['ollama', 'groq'].includes(c.provider)) s.provider = c.provider;
  if (url(c.ollamaUrl, 'Ollama URL')) s.ollamaUrl = url(c.ollamaUrl, 'Ollama URL');
  if (str(c.ollamaModel)) s.ollamaModel = str(c.ollamaModel);
  if (str(c.groqKey)) s.groqKey = str(c.groqKey);
  if (str(c.groqModel)) s.groqModel = str(c.groqModel);
  return s;
}

export const publicSettings = () => ({
  jiraBaseUrl: config.jiraBaseUrl,
  jiraEmail: config.jiraEmail.replace(/^(.{2}).*(@.*)$/, '$1•••$2'),
  jiraTokenSet: Boolean(config.jiraToken),
  provider: config.provider,
  groqKeySet: Boolean(config.groqKey),
  groqModel: config.groqModel,
  ollamaUrl: config.ollamaUrl,
  ollamaModel: config.ollamaModel,
  mockJira: config.mockJira,
});

export async function safeFetch(url, opts = {}, label) {
  try {
    return await fetch(url, { ...opts, signal: AbortSignal.timeout(opts.timeout || 30000) });
  } catch (e) {
    if (e?.name === 'TimeoutError') throw new AppError(504, `${label} did not respond in time.`);
    throw new AppError(502, `Network error: could not reach ${label}.`);
  }
}
