import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { resolveSettings } from '../lib/config.js';
import { fetchRequirements } from '../lib/jira.js';
import { buildPrompts, generateStrategy } from '../lib/generator.js';
import { validateStrategy } from '../lib/validation.js';

const template = fs.readFileSync(new URL('../Teststrategy.md', import.meta.url), 'utf8');
const mock = () => fetchRequirements({ mockJira: true }, 'MOCK-1');
const defaults = { jiraBaseUrl: 'https://team.atlassian.net', jiraEmail: 'qa@example.com', jiraToken: 'server-token', provider: 'groq' };

test('server Jira credentials are never sent to an overridden URL', () => {
  const s = resolveSettings({ config: { jiraBaseUrl: 'https://other.example.com' } }, defaults);
  assert.equal(s.jiraToken, '');
  assert.equal(s.jiraEmail, '');
});

test('same URL keeps server credentials; user values override', () => {
  assert.equal(resolveSettings({ config: { jiraBaseUrl: 'https://team.atlassian.net/' } }, defaults).jiraToken, 'server-token');
  assert.equal(resolveSettings({ config: { jiraToken: 'mine' } }, defaults).jiraToken, 'mine');
});

test('non-http URL is rejected', () => {
  assert.throws(() => resolveSettings({ config: { jiraBaseUrl: 'file:///etc' } }, defaults), /http/);
});

test('template matches the bundled and canonical copies', () => {
  const canonical = fs.readFileSync(new URL('../../../../../02_Plan/Teststrategy.md', import.meta.url), 'utf8');
  assert.equal(template.replace(/\r/g, ''), canonical.replace(/\r/g, ''));
});

test('prompt carries the template and wraps Jira data', async () => {
  const { system, user } = buildPrompts(await mock(), template);
  assert.ok(system.includes('## 11. Risks & Mitigations'));
  assert.ok(user.startsWith('<jira_requirements>'));
  assert.ok(user.includes('MOCK-1'));
});

test('a complete strategy passes validation', () => {
  const v = validateStrategy(template, template, 'MOCK-1');
  assert.deepEqual(v.missingSections, []);
  assert.equal(v.outOfOrder, false);
});

test('missing sections and invented issue keys are reported', () => {
  const v = validateStrategy('## 2. Scope\nSee MOCK-99', template, 'MOCK-1');
  assert.ok(v.missingSections.includes('1. Objective'));
  assert.deepEqual(v.unknownReferences, ['MOCK-99']);
});

test('code fences are stripped and empty output fails', async () => {
  const reqs = await mock();
  const ok = await generateStrategy({}, reqs, template, async () => ({ text: '```markdown\n## 2. Scope\n```', model: 'stub' }));
  assert.equal(ok.strategy, '## 2. Scope');
  await assert.rejects(generateStrategy({}, reqs, template, async () => ({ text: '', model: 'stub' })), /empty/);
});
