import { useEffect, useRef, useState } from 'react';

const COLUMNS = [
  ['id', 'Test Case ID'], ['name', 'Test Case Name'], ['description', 'Description'], ['testData', 'Test Data'],
  ['prerequisite', 'Pre-requisite'], ['priority', 'Priority'], ['steps', 'Steps to Reproduce'],
  ['expectedResult', 'Expected Result'], ['actualResult', 'Actual Result'], ['status', 'Status'], ['comment', 'Comment'],
];
const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
const STATUSES = ['Not Run', 'Pass', 'Fail', 'Blocked'];
const ISSUE_KEY_RE = /^[A-Z][A-Z0-9_]*-\d+$/;

// Only the non-secret provider choice is kept in the browser. Credentials stay on the server.
const PROVIDER_KEY = 'tcg-provider';
const loadProvider = () => { try { return localStorage.getItem(PROVIDER_KEY) || ''; } catch { return ''; } };
const saveProvider = (p) => { try { localStorage.setItem(PROVIDER_KEY, p); } catch { /* storage blocked */ } };

async function api(path, body) {
  let res;
  try {
    res = await fetch(`/api${path}`, body !== undefined
      ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }
      : undefined);
  } catch {
    throw new Error('Network error: the backend is not reachable. Is it running?');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (HTTP ${res.status}).`);
  return data;
}

// ---------- Export helpers ----------
const csvCell = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
function downloadCsv(key, rows) {
  const csv = [COLUMNS.map(([, l]) => csvCell(l)).join(','), ...rows.map((r) => COLUMNS.map(([k]) => csvCell(r[k])).join(','))].join('\r\n');
  const url = URL.createObjectURL(new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
  const a = Object.assign(document.createElement('a'), { href: url, download: `${key}_test_cases.csv` });
  a.click();
  URL.revokeObjectURL(url);
}
const mdCell = (v) => String(v ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
function toMarkdown(result, rows, cov) {
  const list = (title, items) => `**${title}**\n${items.length ? items.map((i) => `- ${i}`).join('\n') : '- None'}\n`;
  const g = result.reviewGate;
  return [
    `# Test Cases: ${result.source.key} — ${result.source.summary}`, '',
    `| ${COLUMNS.map(([, l]) => l).join(' | ')} |`, `|${COLUMNS.map(() => '---').join('|')}|`,
    ...rows.map((r) => `| ${COLUMNS.map(([k]) => mdCell(r[k])).join(' | ')} |`), '',
    '## Coverage Summary', ...summaryLines(cov).map(([k, v]) => `- ${k}: ${v}`), '',
    '## HUMAN REVIEW GATE', list('Assumptions', g.assumptions), list('Missing information', g.missingInformation),
    list('Proposed testing activities', g.proposedActivities), list('Open questions', g.openQuestions),
    '**QA approval required before execution.**',
  ].join('\n');
}
function summaryLines(c) {
  return [
    ['Total test cases', c.total],
    ['Functional / Non-functional', `${c.functional} / ${c.nonFunctional}`],
    ['Positive / Negative', `${c.positive} / ${c.negative}`],
    ['Boundary / Edge', `${c.boundary} / ${c.edge}`],
    ['UI', c.ui],
    ['Smoke / Sanity / Regression', `${c.smoke} / ${c.sanity} / ${c.regression}`],
    ['Security / Performance / Compatibility / Accessibility', `${c.security} / ${c.performance} / ${c.compatibility} / ${c.accessibility}`],
    ['Acceptance criteria coverage', c.acCoveragePct === null ? 'N/A (no acceptance criteria documented)' : `${c.acCoveragePct}% (${c.acCovered}/${c.acTotal})`],
    ['Acceptance criteria not covered', c.acNotCovered.length ? c.acNotCovered.map((a) => a.id).join(', ') : 'None'],
    ['Duplicate test cases detected', c.duplicates.length ? c.duplicates.map((d) => `${d.kind}: ${d.ids.join(' ≈ ')}`).join('; ') : 'None'],
  ];
}

// ---------- Main page ----------
function Cell({ k, value, onChange }) {
  if (k === 'priority' || k === 'status') {
    const opts = k === 'priority' ? PRIORITIES : STATUSES;
    return (
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        {!opts.includes(value) && <option value={value}>{value}</option>}
        {opts.map((o) => <option key={o}>{o}</option>)}
      </select>
    );
  }
  const lines = String(value).split('\n').length + Math.floor(String(value).length / 40);
  return <textarea value={value} rows={Math.min(Math.max(lines, 2), 10)} onChange={(e) => onChange(e.target.value)} aria-label={k} />;
}

function List({ title, items }) {
  return (
    <div className="gate-item">
      <h4>{title}</h4>
      {items.length ? <ul>{items.map((i, n) => <li key={n}>{i}</li>)}</ul> : <p className="muted">None</p>}
    </div>
  );
}

function Results({ result, rows, setRows, coverage, validating }) {
  const [copied, setCopied] = useState(false);
  const update = (i, k, v) => setRows(rows.map((r, n) => (n === i ? { ...r, [k]: v } : r)));
  const addRow = () => {
    const nums = rows.map((r) => Number((r.id.match(/-(\d+)$/) || [])[1]) || 0);
    const next = String(Math.max(0, ...nums) + 1).padStart(3, '0');
    setRows([...rows, { id: `TC-${result.source.key}-${next}`, name: '', description: '', testData: '', prerequisite: '', priority: 'Medium', steps: '1. ', expectedResult: '', actualResult: 'Not Executed', status: 'Not Run', comment: 'Source:  | Type:  | Basis: Proposed testing activity | Added manually' }]);
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(toMarkdown(result, rows, coverage)); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
  };
  const s = result.source;
  const g = result.reviewGate;

  return (
    <div className="results">
      {result.mocked && <div className="banner mock">MOCK DATA: this issue comes from a local fixture, not live Jira (MOCK_JIRA=1).</div>}
      <div className="source">
        <div>
          {s.url ? <a href={s.url} target="_blank" rel="noreferrer"><b>{s.key}</b></a> : <b>{s.key}</b>} — {s.summary}
          <div className="meta">
            {[s.issueType, s.status, s.priority && `Priority: ${s.priority}`].filter(Boolean).map((m) => <span className="tag" key={m}>{m}</span>)}
            <span className="tag">{result.provider} · {result.model}</span>
          </div>
        </div>
        <div className="actions">
          <button className="ghost" onClick={addRow}>+ Add row</button>
          <button className="ghost" onClick={copy}>{copied ? 'Copied ✓' : 'Copy Markdown'}</button>
          <button className="ghost" onClick={() => downloadCsv(s.key, rows)}>Download CSV</button>
        </div>
      </div>
      {result.warnings.length > 0 && <div className="banner warn">{result.warnings.map((w) => <div key={w}>⚠ {w}</div>)}</div>}

      <details className="reqs">
        <summary>Requirements from Jira: {result.acceptanceCriteria.length} acceptance criteria ({result.acSource})
          {result.children.length > 0 && `, ${result.children.length} child issues`}
          {result.linkedIssues.length > 0 && `, ${result.linkedIssues.length} linked issues`}</summary>
        {result.acceptanceCriteria.length > 0 && <ol className="aclist">{result.acceptanceCriteria.map((a) => <li key={a.id}><b>{a.id}</b> {a.text}</li>)}</ol>}
        {result.children.length > 0 && <p><b>Child issues:</b> {result.children.map((c) => `${c.key} (${c.acCount} AC)`).join(', ')}</p>}
        {result.linkedIssues.length > 0 && <p><b>Linked (reference only):</b> {result.linkedIssues.map((l) => `${l.relation} ${l.key}`).join(', ')}</p>}
      </details>

      <div className="table-wrap">
        <table className="tc">
          <thead><tr>{COLUMNS.map(([k, l]) => <th key={k} className={`c-${k}`}>{l}</th>)}<th aria-label="Delete" /></tr></thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={i}>
                {COLUMNS.map(([k]) => <td key={k} className={`c-${k}`}><Cell k={k} value={r[k]} onChange={(v) => update(i, k, v)} /></td>)}
                <td><button className="del" title="Delete row" onClick={() => setRows(rows.filter((_, n) => n !== i))}>✕</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <section className="panel">
        <h3>Coverage Summary {validating && <span className="muted small">(updating…)</span>}</h3>
        <table className="kv"><tbody>{summaryLines(coverage).map(([k, v]) => <tr key={k}><th>{k}</th><td>{v}</td></tr>)}</tbody></table>
        {coverage.traceability.length > 0 && (
          <>
            <h4>Traceability (AC → test cases)</h4>
            <table className="kv"><tbody>{coverage.traceability.map((t) => (
              <tr key={t.id} className={t.testCases.length ? '' : 'gap'}><th title={t.text}>{t.id}</th><td>{t.testCases.join(', ') || 'Not covered'}</td></tr>
            ))}</tbody></table>
          </>
        )}
        <div className="gate-grid">
          <List title="Gaps and risks" items={g.gapsAndRisks} />
          <List title="Proposed testing activities" items={g.proposedActivities} />
        </div>
      </section>

      <section className="panel gate">
        <h3>HUMAN REVIEW GATE</h3>
        <div className="gate-grid">
          <List title="Assumptions" items={g.assumptions} />
          <List title="Missing information" items={g.missingInformation} />
          <List title="Proposed testing activities" items={g.proposedActivities} />
          <List title="Open questions" items={g.openQuestions} />
        </div>
        <p className="approval">⛔ QA approval required before execution. Test cases have not been executed.</p>
      </section>
    </div>
  );
}

function MainPage({ provider }) {
  const [issueKey, setIssueKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const [rows, setRows] = useState([]);
  const [coverage, setCoverage] = useState(null);
  const [validating, setValidating] = useState(false);
  const first = useRef(true);

  // Re-validate coverage and duplicates on the server after edits.
  useEffect(() => {
    if (!result) return undefined;
    if (first.current) { first.current = false; return undefined; }
    setValidating(true);
    const t = setTimeout(() => {
      api('/validate', { rows, acceptanceCriteria: result.acceptanceCriteria })
        .then((r) => setCoverage(r.coverage)).catch(() => {}).finally(() => setValidating(false));
    }, 600);
    return () => clearTimeout(t);
  }, [rows]); // eslint-disable-line react-hooks/exhaustive-deps

  const submit = async (e) => {
    e.preventDefault();
    if (loading) return;
    const key = issueKey.trim().toUpperCase();
    if (!ISSUE_KEY_RE.test(key)) { setError('Enter a valid Jira issue ID, for example VP-2.'); return; }
    setLoading(true); setError('');
    try {
      const r = await api('/generate', { issueKey: key, provider });
      first.current = true;
      setResult(r); setRows(r.rows); setCoverage(r.coverage);
    } catch (err) { setError(err.message); }
    finally { setLoading(false); }
  };

  return (
    <div className="main">
      <section className="box reply">
        {loading && <div className="state"><span className="spinner" /> Fetching {issueKey.trim().toUpperCase()} from Jira and generating test cases…<br /><small>This can take up to a minute.</small></div>}
        {!loading && error && (result
          ? <div className="banner error">⚠ {error} The previous result is still shown below.</div>
          : <div className="state error">⚠ {error}</div>)}
        {!loading && !error && !result && <div className="state muted">Reply with Test Cases<br /><small>Enter a Jira issue ID below to generate test cases.</small></div>}
        {!loading && result && coverage && <Results result={result} rows={rows} setRows={setRows} coverage={coverage} validating={validating} />}
      </section>
      <form className="box prompt" onSubmit={submit}>
        <input value={issueKey} onChange={(e) => setIssueKey(e.target.value)} placeholder="Prompt (JIRA Ticket), for example VP-2" disabled={loading} aria-label="Jira issue ID" />
        <button disabled={loading || !issueKey.trim()}>{loading ? 'Generating…' : 'Generate'}</button>
      </form>
    </div>
  );
}

// ---------- Settings page ----------
function Status({ s }) {
  if (!s) return null;
  return <div className={`status ${s.loading ? '' : s.ok ? 'ok' : 'bad'}`}>{s.loading ? 'Testing…' : s.message}</div>;
}

function SettingsPage({ provider, setProvider }) {
  const [server, setServer] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [jiraStatus, setJiraStatus] = useState(null);
  const [llmStatus, setLlmStatus] = useState(null);

  useEffect(() => { api('/settings').then(setServer).catch((e) => setLoadError(e.message)); }, []);
  const active = provider || server?.provider || 'groq';

  const test = async (kind, setStatus) => {
    setStatus({ loading: true });
    try { const r = await api(`/test/${kind}`, { provider: active }); setStatus({ ok: true, message: '✓ ' + r.message }); }
    catch (e) { setStatus({ ok: false, message: '✗ ' + e.message }); }
  };
  const choose = (p) => { setProvider(p); saveProvider(p); setLlmStatus(null); };
  const show = (v, missing = 'Not set in .env') => v || <span className="missing">{missing}</span>;

  if (loadError) return <div className="settings"><div className="box state error">⚠ {loadError}</div></div>;
  if (!server) return <div className="settings"><div className="box state"><span className="spinner" /> Loading settings…</div></div>;

  return (
    <div className="settings">
      {server.mockJira && <div className="banner mock">MOCK mode is on (MOCK_JIRA=1). Only fixture issues such as MOCK-1 are available.</div>}
      <section className="box card">
        <h3>JIRA Connection</h3>
        <div className="field"><span>Token</span><b>{server.jiraTokenSet ? 'Configured ••••••••' : show('')}</b></div>
        <div className="field"><span>Email</span><b>{show(server.jiraEmail)}</b></div>
        <div className="field"><span>URL</span><b>{show(server.jiraBaseUrl)}</b></div>
        <button disabled={jiraStatus?.loading} onClick={() => test('jira', setJiraStatus)}>Test Connection</button>
        <Status s={jiraStatus} />
      </section>
      <section className="box card">
        <h3>LLM Configuration</h3>
        <label className="radio"><input type="radio" checked={active === 'ollama'} onChange={() => choose('ollama')} /> 1. Ollama Connection</label>
        <div className="field sub"><span>URL</span><b>{server.ollamaUrl}</b></div>
        <div className="field sub"><span>Model</span><b>{server.ollamaModel || 'First installed model'}</b></div>
        <label className="radio"><input type="radio" checked={active === 'groq'} onChange={() => choose('groq')} /> 2. <a href="https://console.groq.com/keys" target="_blank" rel="noreferrer">Groq.com</a> (API Key)</label>
        <div className="field sub"><span>API key</span><b>{server.groqKeySet ? 'Configured ••••••••' : show('')}</b></div>
        <div className="field sub"><span>Model</span><b>{server.groqModel}</b></div>
        <button disabled={llmStatus?.loading} onClick={() => test('llm', setLlmStatus)}>{active === 'ollama' ? 'Test Local LLM' : 'Test Groq.com'}</button>
        <Status s={llmStatus} />
      </section>
      <p className="note">Credentials are read from the <code>.env</code> file on the server and never sent to the browser. To change them, edit <code>.env</code> and restart the backend.</p>
    </div>
  );
}

export default function App() {
  const [page, setPage] = useState('main');
  const [provider, setProvider] = useState(loadProvider);
  return (
    <div className="app">
      <header>
        <h1>Jira Test Case Generator</h1>
        <nav>
          <button className={page === 'main' ? 'active' : ''} onClick={() => setPage('main')}>Main page</button>
          <button className={page === 'settings' ? 'active' : ''} onClick={() => setPage('settings')}>Settings</button>
        </nav>
      </header>
      {/* MainPage stays mounted so input and results survive navigation */}
      <div hidden={page !== 'main'}><MainPage provider={provider} /></div>
      {page === 'settings' && <SettingsPage provider={provider} setProvider={setProvider} />}
    </div>
  );
}
