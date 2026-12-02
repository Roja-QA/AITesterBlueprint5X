// LLM provider client: Groq (OpenAI-compatible) or local Ollama, as configured in .env.
import { AppError, safeFetch } from './config.js';

const SEED = 42;

async function groqError(res, body) {
  body = body || await res.json().catch(() => ({}));
  const msg = String(body?.error?.message || '');
  const detail = msg.replace(/organization `[^`]*`/g, 'your organization').slice(0, 200);
  if (res.status === 401) return new AppError(401, 'Groq authentication failed. Check GROQ_API_KEY in .env.');
  if (res.status === 429) {
    const wait = (msg.match(/try again in ([\d.]+m?s|[\dm.]+s)/i) || [])[1];
    const tpm = /tokens per minute/i.test(msg) ? ' (tokens-per-minute limit of your Groq plan)' : '';
    return new AppError(429, `Groq rate limit reached${tpm}. Try again${wait ? ` in ${wait}` : ' in a minute'}.`);
  }
  if (res.status === 413) return new AppError(413, 'Request too large for the Groq model limits. Try a smaller issue.');
  return new AppError(502, `AI generation failed (Groq HTTP ${res.status}). ${detail}`.trim());
}

export async function ollamaModel(cfg) {
  if (cfg.ollamaModel) return cfg.ollamaModel;
  const res = await safeFetch(`${cfg.ollamaUrl}/api/tags`, {}, 'Ollama');
  if (!res.ok) throw new AppError(502, `Ollama returned HTTP ${res.status}.`);
  const models = ((await res.json()).models || []).map((m) => m.name).sort();
  if (!models.length) throw new AppError(400, 'Ollama has no models installed.');
  return models[0];
}

export async function callLLM(cfg, system, user, { json = true } = {}) {
  const messages = [{ role: 'system', content: system }, { role: 'user', content: user }];
  if (cfg.provider === 'groq') {
    if (!cfg.groqKey) throw new AppError(400, 'Missing AI configuration in .env: GROQ_API_KEY.');
    const send = (withJson) => safeFetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', timeout: 180000,
      headers: { Authorization: `Bearer ${cfg.groqKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: cfg.groqModel, temperature: 0, seed: SEED, messages,
        // gpt-oss models spend output tokens on hidden reasoning; keep it low to fit tokens-per-minute limits.
        ...(/gpt-oss/i.test(cfg.groqModel) && { reasoning_effort: 'low' }),
        ...(withJson && { response_format: { type: 'json_object' } }),
      }),
    }, 'Groq');
    let res = await send(json);
    if (res.status === 400 && json) {
      const body = await res.json().catch(() => ({}));
      // JSON mode rejected the output: Groq returns the raw generation, so reuse it instead of paying for a new call.
      if (body?.error?.failed_generation) return { text: body.error.failed_generation, model: cfg.groqModel, recovered: true };
      if (/response_format|json/i.test(body?.error?.message || '')) res = await send(false); // JSON mode unsupported by this model
      else throw await groqError(res, body);
    }
    if (!res.ok) throw await groqError(res);
    const choice = (await res.json()).choices?.[0];
    if (choice?.finish_reason === 'length') throw new AppError(502, 'AI generation failed: the model output was cut off (token limit). Try again or use a smaller issue.');
    return { text: choice?.message?.content || '', model: cfg.groqModel };
  }
  const model = await ollamaModel(cfg);
  const res = await safeFetch(`${cfg.ollamaUrl}/api/chat`, {
    method: 'POST', timeout: 600000, headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, stream: false, ...(json && { format: 'json' }), options: { temperature: 0, seed: SEED, num_ctx: 16384 }, messages }),
  }, 'Ollama');
  if (!res.ok) throw new AppError(502, `AI generation failed (Ollama HTTP ${res.status}).`);
  return { text: (await res.json()).message?.content || '', model };
}

export async function testLLM(cfg) {
  if (cfg.provider === 'groq') {
    if (!cfg.groqKey) throw new AppError(400, 'Missing AI configuration in .env: GROQ_API_KEY.');
    const r = await safeFetch('https://api.groq.com/openai/v1/models', { headers: { Authorization: `Bearer ${cfg.groqKey}` } }, 'Groq');
    if (!r.ok) throw await groqError(r);
    const ids = ((await r.json()).data || []).map((m) => m.id);
    if (!ids.includes(cfg.groqModel)) throw new AppError(400, `Groq key works, but model "${cfg.groqModel}" is unavailable. Set GROQ_MODEL in .env.`);
    return `Groq reachable. Model: ${cfg.groqModel}.`;
  }
  return `Ollama reachable. Model: ${await ollamaModel(cfg)}.`;
}
