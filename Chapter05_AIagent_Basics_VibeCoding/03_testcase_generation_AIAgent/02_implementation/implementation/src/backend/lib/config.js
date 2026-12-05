import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export const INSUFFICIENT = 'Insufficient information to determine.';
export const ISSUE_KEY_RE = /^[A-Z][A-Z0-9_]*-\d+$/;

export class AppError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

// Load the nearest .env walking up from this folder (finds the chapter-level .env).
function findEnv(dir) {
  for (let d = dir; ; d = path.dirname(d)) {
    const f = path.join(d, '.env');
    if (fs.existsSync(f)) return f;
    if (path.dirname(d) === d) return null;
  }
}
// On Vercel, configuration comes from the project's encrypted environment variables.
export const ENV_FILE = process.env.VERCEL ? null : (process.env.ENV_PATH || findEnv(__dirname));
if (ENV_FILE && fs.existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);

// Server-side configuration. Secrets never leave the backend.
export const config = Object.freeze({
  jiraBaseUrl: (process.env.JIRA_BASE_URL || '').trim().replace(/\/+$/, ''),
  jiraEmail: (process.env.JIRA_EMAIL || '').trim(),
  jiraToken: (process.env.JIRA_TOKEN || process.env.JIRA_API_TOKEN || '').trim(),
  provider: process.env.LLM_PROVIDER || (process.env.GROQ_API_KEY ? 'groq' : 'ollama'),
  groqKey: (process.env.GROQ_API_KEY || '').trim(),
  groqModel: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
  ollamaUrl: (process.env.OLLAMA_URL || 'http://localhost:11434').replace(/\/+$/, ''),
  ollamaModel: process.env.OLLAMA_MODEL || '',
  mockJira: process.env.MOCK_JIRA === '1',
});

// Per-request settings: only the (non-secret) provider choice may come from the browser.
export function resolveSettings(body) {
  const provider = body?.provider;
  return { ...config, provider: ['groq', 'ollama'].includes(provider) ? provider : config.provider };
}

export function publicSettings() {
  return {
    envLoaded: Boolean(ENV_FILE),
    jiraBaseUrl: config.jiraBaseUrl,
    jiraEmail: config.jiraEmail.replace(/^(.{2}).*(@.*)$/, '$1•••$2'),
    jiraTokenSet: Boolean(config.jiraToken),
    provider: config.provider,
    groqKeySet: Boolean(config.groqKey),
    groqModel: config.groqModel,
    ollamaUrl: config.ollamaUrl,
    ollamaModel: config.ollamaModel,
    mockJira: config.mockJira,
  };
}

export async function safeFetch(url, opts = {}, label) {
  try {
    return await fetch(url, { ...opts, signal: AbortSignal.timeout(opts.timeout || 30000) });
  } catch (e) {
    if (e?.name === 'TimeoutError') throw new AppError(504, `${label} did not respond in time.`);
    throw new AppError(502, `Network error: could not reach ${label}.`);
  }
}
