import { useEffect, useRef, useState } from 'react';
import { marked } from 'marked';

// Render raw HTML in model output as text (Jira content flows into it).
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
marked.use({ renderer: { html: (t) => esc(typeof t === 'string' ? t : t.text) } });

async function api(path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, body !== undefined
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : undefined);
  } catch {
    throw new Error('Network error: backend is not reachable.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (HTTP ${res.status}).`);
  return data;
}

// ---------- Per-browser settings ----------
// Each user's settings live in their own browser and are sent with every request,
// so the server never stores or shares one user's secrets with another.
const STORE_KEY = 'ts-settings-v1';
const EMPTY = { jiraBaseUrl: '', jiraEmail: '', jiraToken: '', provider: '', ollamaUrl: '', ollamaModel: '', groqKey: '', groqModel: '' };
const loadLocal = () => { try { return { ...EMPTY, ...JSON.parse(localStorage.getItem(STORE_KEY) || '{}') }; } catch { return { ...EMPTY }; } };
const saveLocal = (c) => { try { localStorage.setItem(STORE_KEY, JSON.stringify(c)); } catch { /* storage blocked */ } };
const clearLocal = () => { try { localStorage.removeItem(STORE_KEY); } catch { /* storage blocked */ } };

// .env variable -> settings field
const ENV_MAP = {
  JIRA_BASE_URL: 'jiraBaseUrl', JIRA_EMAIL: 'jiraEmail', JIRA_TOKEN: 'jiraToken', JIRA_API_TOKEN: 'jiraToken',
  LLM_PROVIDER: 'provider', OLLAMA_URL: 'ollamaUrl', OLLAMA_MODEL: 'ollamaModel', GROQ_API_KEY: 'groqKey', GROQ_MODEL: 'groqModel',
};

function parseEnv(text) {
  const out = {};
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)$/);
    if (!m || !ENV_MAP[m[1]]) continue;
    let v = m[2].trim();
    if (/^(['"]).*\1$/.test(v)) v = v.slice(1, -1);
    else v = v.replace(/\s+#.*$/, '').trim();
    if (v) out[ENV_MAP[m[1]]] = v;
  }
  if (out.provider && !['groq', 'ollama'].includes(out.provider)) delete out.provider;
  return out;
}

function Result({ result, download }) {
  const { source, validation: v } = result;
  const problems = [
    ...result.warnings,
    v.missingSections.length && `Missing template sections: ${v.missingSections.join(', ')}. Generate again or add them by hand.`,
    v.extraSections.length && `Sections not in the template: ${v.extraSections.join(', ')}.`,
    v.outOfOrder && 'Sections are not in template order.',
    v.unknownReferences.length && `Issue keys not found in the Jira data: ${v.unknownReferences.join(', ')}. Verify before use.`,
    v.proposedCount === 0 && 'No item is labelled “Proposed:”. Recommendations may read as confirmed requirements, so review them carefully.',
  ].filter(Boolean);
  return (
    <>
      {result.mocked && <div className="banner mock">MOCK DATA: this issue comes from a local fixture, not live Jira.</div>}
      <div className="source">
        Source: {source.url ? <a href={source.url} target="_blank" rel="noreferrer">{source.key}</a> : <b>{source.key}</b>} — {source.summary}
        <span className="tag">{result.provider} · {result.model}</span>
        <div className="actions">
          <button className="ghost" onClick={() => navigator.clipboard.writeText(result.strategy).catch(() => {})}>Copy Markdown</button>
          <button className="ghost" onClick={download}>Download .md</button>
        </div>
      </div>
      <div className="meta">
        {source.issueType} · {result.acCount} acceptance criteria · {result.childCount} child issues · {v.sectionsFound}/{v.sectionsExpected} sections · {v.proposedCount} proposals · {v.insufficientCount} information gaps
      </div>
      {problems.length > 0 && <div className="banner">{problems.map((p) => <div key={p}>⚠ {p}</div>)}</div>}
      <article className="plan" dangerouslySetInnerHTML={{ __html: marked.parse(result.strategy) }} />
    </>
  );
}

function MainPage({ config }) {
  const [issueKey, setIssueKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);

  const download = () => {
    const url = URL.createObjectURL(new Blob([result.strategy], { type: 'text/markdown;charset=utf-8' }));
    Object.assign(document.createElement('a'), { href: url, download: `${result.source.key}_test_strategy.md` }).click();
    URL.revokeObjectURL(url);
  };

  const submit = async (e) => {
    e.preventDefault();
    if (loading) return;
    const key = issueKey.trim().toUpperCase();
    if (!/^[A-Z][A-Z0-9_]*-\d+$/.test(key)) { setError('Enter a valid Jira issue ID, e.g. PROJ-123.'); return; }
    setLoading(true); setError('');
    try { setResult(await api('/generate', { issueKey: key, config })); }
    catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="main">
      <section className="box reply">
        {loading && <div className="state"><span className="spinner" /> Fetching {issueKey.trim().toUpperCase()} from Jira and building the test strategy…</div>}
        {!loading && error && (result
          ? <div className="banner error">⚠ {error} The previous result is still shown below.</div>
          : <div className="state error">⚠ {error}</div>)}
        {!loading && !error && !result && <div className="state muted">Reply with Test Strategy<br /><small>Enter a Jira Epic or issue ID below to build a test strategy.</small></div>}
        {!loading && result && <Result result={result} download={download} />}
      </section>
      <form className="box prompt" onSubmit={submit}>
        <input value={issueKey} onChange={(e) => setIssueKey(e.target.value)} placeholder="Prompt (JIRA Epic or Ticket) — e.g. PROJ-123" aria-label="Jira issue ID" disabled={loading} />
        <button disabled={loading || !issueKey.trim()}>{loading ? 'Generating…' : 'Generate'}</button>
      </form>
    </div>
  );
}

function Status({ s }) {
  if (!s) return null;
  return <div className={`status ${s.ok ? 'ok' : s.loading ? '' : 'bad'}`}>{s.loading ? 'Testing…' : s.message}</div>;
}

function SettingsPage({ config, setConfig }) {
  const [server, setServer] = useState(null);
  const [form, setForm] = useState(config);
  const [jiraStatus, setJiraStatus] = useState(null);
  const [llmStatus, setLlmStatus] = useState(null);
  const [envMsg, setEnvMsg] = useState(null);
  const fileRef = useRef(null);

  useEffect(() => { api('/settings').then(setServer).catch(() => setServer({})); }, []);

  const provider = form.provider || server?.provider || 'groq';
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const save = (f = form) => { setConfig(f); saveLocal(f); };
  // Persist edits as the user types so the Main page always uses the latest values.
  useEffect(() => { save(form); }, [form]); // eslint-disable-line react-hooks/exhaustive-deps

  const test = async (kind, setStatus) => {
    setStatus({ loading: true });
    const f = { ...form, provider };
    save(f);
    try { const r = await api(`/test/${kind}`, { config: f }); setStatus({ ok: true, message: '✓ ' + r.message }); }
    catch (e) { setStatus({ ok: false, message: '✗ ' + e.message }); }
  };

  const importEnv = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 64 * 1024) { setEnvMsg({ ok: false, message: '✗ File too large for a .env file.' }); return; }
    const found = parseEnv(await file.text());
    const n = Object.keys(found).length;
    if (!n) { setEnvMsg({ ok: false, message: '✗ No supported variables found (JIRA_BASE_URL, JIRA_EMAIL, JIRA_TOKEN, GROQ_API_KEY, …).' }); return; }
    const f = { ...form, ...found };
    setForm(f); save(f);
    setEnvMsg({ ok: true, message: `✓ Imported ${n} value${n > 1 ? 's' : ''} from ${file.name}.` });
  };

  const clear = () => { clearLocal(); setForm({ ...EMPTY }); setConfig({ ...EMPTY }); setEnvMsg({ ok: true, message: '✓ Saved settings cleared from this browser.' }); };

  const ph = (val, fallback) => (val ? val : fallback);
  const secretPh = (isSet, label) => (isSet ? '•••••••• (server default — leave blank to use it)' : label);

  return (
    <div className="settings">
      <section className="box card">
        <h3>Import .env</h3>
        <p className="hint">Load your own <code>.env</code> file. It is read in your browser; only the recognised values below are kept.</p>
        <input ref={fileRef} type="file" accept=".env,.txt,text/plain" onChange={importEnv} hidden />
        <div className="row">
          <button onClick={() => fileRef.current?.click()}>Choose .env file…</button>
          <button className="secondary" onClick={clear}>Clear saved settings</button>
        </div>
        <Status s={envMsg} />
      </section>
      <section className="box card">
        <h3>JIRA Connection</h3>
        <p className="hint">The server’s default email and token are used only with its default URL. For another URL, enter your own.</p>
        <label>URL<input value={form.jiraBaseUrl} onChange={set('jiraBaseUrl')} placeholder={ph(server?.jiraBaseUrl, 'https://your-domain.atlassian.net')} /></label>
        <label>Email<input value={form.jiraEmail} onChange={set('jiraEmail')} placeholder={ph(server?.jiraEmail, 'you@example.com')} /></label>
        <label>Token<input type="password" value={form.jiraToken} onChange={set('jiraToken')} placeholder={secretPh(server?.jiraTokenSet, 'Jira API token')} autoComplete="off" /></label>
        <button disabled={jiraStatus?.loading} onClick={() => test('jira', setJiraStatus)}>Test Connection</button>
        <Status s={jiraStatus} />
      </section>
      <section className="box card">
        <h3>LLM Configuration</h3>
        <label className="radio"><input type="radio" checked={provider === 'ollama'} onChange={() => setForm({ ...form, provider: 'ollama' })} /> 1. Ollama Connection</label>
        <input value={form.ollamaUrl} onChange={set('ollamaUrl')} placeholder={ph(server?.ollamaUrl, 'http://localhost:11434')} disabled={provider !== 'ollama'} />
        <label className="radio"><input type="radio" checked={provider === 'groq'} onChange={() => setForm({ ...form, provider: 'groq' })} /> 2. <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer">Groq.com</a> (API Key)</label>
        <input type="password" value={form.groqKey} onChange={set('groqKey')} placeholder={secretPh(server?.groqKeySet, 'Groq API key')} disabled={provider !== 'groq'} autoComplete="off" />
        <button disabled={llmStatus?.loading} onClick={() => test('llm', setLlmStatus)}>{provider === 'ollama' ? 'Test Local LLM' : 'Test Groq.com'}</button>
        <Status s={llmStatus} />
      </section>
      <p className="note">Your settings are saved in this browser only and sent with each request. The server does not store them. Ollama must be reachable from the server; on a hosted deployment, <code>localhost</code> will not work.</p>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState('main');
  const [config, setConfig] = useState(loadLocal);
  return (
    <div className="app">
      <header>
        <h1>Test Strategy Builder</h1>
        <nav>
          <button className={page === 'main' ? 'active' : ''} onClick={() => setPage('main')}>Main page</button>
          <button className={page === 'settings' ? 'active' : ''} onClick={() => setPage('settings')}>Settings</button>
        </nav>
      </header>
      {/* Keep MainPage mounted so input/result survive navigation */}
      <div hidden={page !== 'main'}><MainPage config={config} /></div>
      {page === 'settings' && <SettingsPage config={config} setConfig={setConfig} />}
    </div>
  );
}
