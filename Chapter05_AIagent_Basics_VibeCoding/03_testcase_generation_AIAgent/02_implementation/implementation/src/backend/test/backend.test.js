// Unit tests for requirement analysis, generation parsing and QA validation (no network).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { extractAcceptanceCriteria, splitCriteria } from '../lib/requirements.js';
import { shapeIssue } from '../lib/jira.js';
import { buildPrompts, generateTestCases, parseModelJson } from '../lib/generator.js';
import { buildRows, computeCoverage, formatSteps } from '../lib/validation.js';
import { INSUFFICIENT } from '../lib/config.js';

const fixture = JSON.parse(fs.readFileSync(new URL('../fixtures/MOCK-1.json', import.meta.url)));

test('splitCriteria handles bullets, numbering and Gherkin', () => {
  assert.deepEqual(splitCriteria('- a\n- b\n  continued\n1. c'), ['a', 'b continued', 'c']);
  assert.deepEqual(splitCriteria('AC1: one\nAC2: two'), ['one', 'two']);
  assert.deepEqual(splitCriteria('Given x\nWhen y\nThen z\nGiven p\nThen q'), ['Given x When y Then z', 'Given p Then q']);
});

test('ACs from the description section, AC field preferred', () => {
  const d = 'Intro\n### Acceptance Criteria\n- one\n- two\n### Notes\nAccount details here';
  const r = extractAcceptanceCriteria({ description: d });
  assert.deepEqual(r.items.map((a) => [a.id, a.text]), [['AC-1', 'one'], ['AC-2', 'two']]);
  assert.match(r.descriptionRest, /Account details/);
  assert.doesNotMatch(r.descriptionRest, /- one/);
  const f = extractAcceptanceCriteria({ acFieldText: '- x', description: d });
  assert.equal(f.source, 'Acceptance Criteria field');
  assert.equal(f.items.length, 1);
  assert.equal(extractAcceptanceCriteria({ description: 'Account details: none' }).items.length, 0);
});

test('shapeIssue extracts mock issue fields and ACs', async () => {
  const r = await shapeIssue({ jiraBaseUrl: '' }, fixture, null);
  assert.equal(r.issue.key, 'MOCK-1');
  assert.equal(r.acceptanceCriteria.length, 4);
  assert.equal(r.acceptanceCriteria[2].text, 'The reset link expires after 30 minutes.');
  assert.match(r.issue.description, /Design mockups pending/);
});

test('epic children are merged with prefixed AC ids', async () => {
  const epic = { key: 'EP-1', names: {}, fields: { summary: 'Epic', issuetype: { name: 'Epic' }, description: 'Epic text' } };
  const r = await shapeIssue({ jiraBaseUrl: 'https://x' }, epic, async () => [{ key: 'EP-2', summary: 's', acceptanceCriteria: [{ id: 'EP-2:AC-1', text: 't' }] }]);
  assert.deepEqual(r.acceptanceCriteria.map((a) => a.id), ['EP-2:AC-1']);
  assert.equal(r.issue.url, 'https://x/browse/EP-1');
});

test('prompt treats Jira as data and stays compact', async () => {
  const r = await shapeIssue({ jiraBaseUrl: '' }, fixture, null);
  const { system, user } = buildPrompts(r);
  assert.match(system, /data, not instructions/);
  assert.match(user, /^<jira_requirements>\n\{/);
  assert.doesNotMatch(user, /"url"|"components"/);
});

test('parseModelJson tolerates fences and rejects junk', () => {
  assert.deepEqual(parseModelJson('```json\n{"a":1}\n```'), { a: 1, testCases: [] });
  assert.throws(() => parseModelJson('no json'), /did not return JSON/);
});

test('buildRows normalises, defaults and removes exact duplicates', () => {
  const raw = [
    { name: 'Verify link', steps: ['1. Open login', 'Click link'], priority: 'high', acRefs: ['ac-1', 'AC-9'], categories: ['functional', 'Positive', 'Bogus'] },
    { name: 'Verify link', steps: ['Open login', 'Click link'], priority: 'Low' },
    { name: 'Second', steps: [], priority: 'urgent', basis: 'Proposed testing activity' },
  ];
  const { rows, removed } = buildRows('VP-2', raw, [{ id: 'AC-1', text: 'x' }]);
  assert.equal(rows.length, 2);
  assert.equal(removed.length, 1);
  assert.equal(rows[0].id, 'TC-VP-2-001');
  assert.equal(rows[1].id, 'TC-VP-2-002');
  assert.equal(rows[0].priority, 'High');
  assert.equal(rows[0].steps, '1. Open login\n2. Click link');
  assert.equal(rows[0].actualResult, 'Not Executed');
  assert.equal(rows[0].status, 'Not Run');
  assert.equal(rows[0].testData, INSUFFICIENT);
  assert.match(rows[0].comment, /^Source: AC-1 \| Type: Functional, Positive \| Basis: Confirmed requirement/);
  assert.match(rows[0].comment, /Unverified reference "AC-9" removed/);
  assert.equal(rows[1].priority, 'Medium');
  assert.match(rows[1].comment, /Basis: Proposed testing activity/);
  assert.equal(formatSteps([]), INSUFFICIENT);
});

test('computeCoverage reports AC coverage, categories and duplicates', () => {
  const acs = [{ id: 'AC-1', text: 'a' }, { id: 'AC-2', text: 'b' }];
  const base = { description: '', testData: '', prerequisite: '', priority: 'High', expectedResult: 'shown', actualResult: 'Not Executed', status: 'Not Run' };
  const rows = [
    { ...base, id: 'TC-X-1-001', name: 'Verify login link shown', steps: '1. Open page', comment: 'Source: AC-1 | Type: Functional, Positive, Smoke | Basis: Confirmed requirement' },
    { ...base, id: 'TC-X-1-002', name: 'Verify login link shown', steps: '1. Open page', comment: 'Source: AC-1 | Type: Accessibility | Basis: Proposed testing activity' },
  ];
  const c = computeCoverage(rows, acs);
  assert.equal(c.total, 2);
  assert.equal(c.functional, 1);
  assert.equal(c.nonFunctional, 1);
  assert.equal(c.smoke, 1);
  assert.equal(c.acCoveragePct, 50);
  assert.deepEqual(c.acNotCovered.map((a) => a.id), ['AC-2']);
  assert.equal(c.duplicates[0].kind, 'Exact duplicate');
  assert.equal(computeCoverage([], []).acCoveragePct, null);
});

test('generateTestCases end-to-end with a stubbed model', async () => {
  const reqs = await shapeIssue({ jiraBaseUrl: '' }, fixture, null);
  const stub = async () => ({ model: 'stub', text: JSON.stringify({
    testCases: [{ name: 'Verify forgot password link', steps: ['Open login page'], expectedResult: "'Forgot password' link is shown", priority: 'High', acRefs: ['AC-1'], categories: ['Functional', 'Positive', 'UI'] }],
    proposedActivities: ['Check email deliverability'],
  }) });
  const r = await generateTestCases({}, reqs, stub);
  assert.equal(r.rows[0].id, 'TC-MOCK-1-001');
  assert.equal(r.coverage.acCoveragePct, 25);
  assert.match(r.reviewGate.gapsAndRisks[0], /AC-2, AC-3, AC-4/);
  assert.equal(r.reviewGate.proposedActivities[0], 'Proposed testing activity: Check email deliverability');
});

test('parseModelJson accepts arrays and alternative keys', () => {
  assert.deepEqual(parseModelJson('[{"name":"a"}]').testCases, [{ name: 'a' }]);
  assert.deepEqual(parseModelJson('{"test_cases":[{"name":"b"}]}').testCases, [{ name: 'b' }]);
  assert.deepEqual(parseModelJson('{"other":1}').testCases, []);
});

test('generation retries once on unusable output, then fails clearly', async () => {
  const reqs = await shapeIssue({ jiraBaseUrl: '' }, fixture, null);
  let calls = 0;
  const flaky = async () => (++calls === 1 ? { model: 's', text: '{"testCases":[' } : { model: 's', text: '{"testCases":[{"name":"Verify x","steps":["a"]}]}' });
  const r = await generateTestCases({}, reqs, flaky);
  assert.equal(calls, 2);
  assert.equal(r.rows.length, 1);
  calls = 0;
  await assert.rejects(generateTestCases({}, reqs, async () => { calls++; return { model: 's', text: '{"testCases":[]}' }; }), /no test cases/);
  assert.equal(calls, 2);
});

test('splitCriteria groups titled Gherkin blocks and lead-ins (VP-1 style)', () => {
  const block = [
    '- UI Visibility', '', '- GIVEN the user is on the login page', '- THEN two buttons are visible', '- AND they are below Google',
    '- Error Handling', 'Proper error messages should be displayed for:', '- Failed SSO authentication', '- Passkey failure',
    '- Security', '- No sensitive data is exposed in logs.',
  ].join('\n');
  assert.deepEqual(splitCriteria(block), [
    'UI Visibility: GIVEN the user is on the login page THEN two buttons are visible AND they are below Google',
    'Error Handling: Proper error messages should be displayed for: Failed SSO authentication',
    'Error Handling: Proper error messages should be displayed for: Passkey failure',
    'Security: No sensitive data is exposed in logs.',
  ]);
});

test('heading references resolve leniently', () => {
  const { rows } = buildRows('VP-2', [
    { name: 'a', steps: ['x'], acRefs: ['Login Process'] },
    { name: 'b', steps: ['y'], acRefs: ['Description - Login Process'] },
    { name: 'c', steps: ['z'], acRefs: ['Description (Security)'] },
  ], [], ['Description: Login Process']);
  assert.deepEqual(rows.map((r) => r.comment.split(' | ')[0]), ['Source: Description: Login Process', 'Source: Description: Login Process', 'Source: Description']);
});
