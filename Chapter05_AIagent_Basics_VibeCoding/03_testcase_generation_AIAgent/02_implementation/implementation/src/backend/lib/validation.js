// QA validation: normalise model output into the 11-column format, remove duplicates,
// compute coverage and traceability. Everything is derived from the 11 visible columns,
// so it can be recomputed after the user edits the table.
import { INSUFFICIENT } from './config.js';

export const COLUMNS = [
  ['id', 'Test Case ID'], ['name', 'Test Case Name'], ['description', 'Description'], ['testData', 'Test Data'],
  ['prerequisite', 'Pre-requisite'], ['priority', 'Priority'], ['steps', 'Steps to Reproduce'],
  ['expectedResult', 'Expected Result'], ['actualResult', 'Actual Result'], ['status', 'Status'], ['comment', 'Comment'],
];
export const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];
export const CATEGORIES = ['Functional', 'Non-functional', 'Positive', 'Negative', 'Boundary', 'Edge', 'UI', 'Smoke', 'Sanity',
  'Regression', 'Security', 'Performance', 'Compatibility', 'Accessibility'];
export const BASES = ['Confirmed requirement', 'Inference (low confidence)', 'Proposed testing activity'];
const NON_FUNCTIONAL = ['Non-functional', 'Security', 'Performance', 'Compatibility', 'Accessibility'];

const txt = (v) => (Array.isArray(v) ? v.map((x) => String(x ?? '').trim()).filter(Boolean).join('\n') : String(v ?? '').trim());
const orInsufficient = (v) => txt(v) || INSUFFICIENT;
const pick = (list, v) => list.find((x) => x.toLowerCase() === String(v ?? '').trim().toLowerCase().replace(/^nonfunctional$/, 'non-functional'));

export function formatSteps(steps) {
  const arr = (Array.isArray(steps) ? steps : String(steps ?? '').split(/\r?\n/))
    .map((s) => String(s ?? '').replace(/^\s*(?:step\s*)?\d+\s*[.):-]\s*/i, '').trim()).filter(Boolean);
  return arr.length ? arr.map((s, i) => `${i + 1}. ${s}`).join('\n') : INSUFFICIENT;
}

const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const tokens = (s) => new Set(norm(s).split(' ').filter((w) => w.length > 2));
function jaccard(a, b) {
  if (!a.size || !b.size) return 0;
  let inter = 0;
  for (const w of a) if (b.has(w)) inter++;
  return inter / (a.size + b.size - inter);
}

export const tcId = (key, n) => `TC-${key}-${String(n).padStart(3, '0')}`;

// Raw model test cases -> rows. Returns { rows, removed }.
export function buildRows(issueKey, rawCases, acceptanceCriteria, extraRefs = []) {
  const acIds = new Map(acceptanceCriteria.map((a) => [a.id.toLowerCase(), a.id]));
  const otherRefs = new Map(['Description', 'Summary', issueKey, ...extraRefs].map((r) => [r.toLowerCase(), r]));
  // Accept "Login Process", "Description - Login Process" etc. for a "Description: Login Process" heading.
  for (const r of extraRefs) {
    const m = r.match(/^Description: (.+)$/);
    if (m && !otherRefs.has(m[1].toLowerCase())) otherRefs.set(m[1].toLowerCase(), r);
  }
  const resolveRef = (k) => {
    if (acIds.has(k) || otherRefs.has(k)) return acIds.get(k) || otherRefs.get(k);
    const m = k.match(/^description\s*[:>\-–—/]*\s*(.*)$/);
    if (m) return otherRefs.get(`description: ${m[1]}`) || otherRefs.get(m[1]) || 'Description';
    return null;
  };
  const rows = [];
  const removed = [];
  const seen = new Map();
  for (const tc of Array.isArray(rawCases) ? rawCases : []) {
    if (!tc || typeof tc !== 'object') continue;
    const name = orInsufficient(tc.name);
    const steps = formatSteps(tc.steps);
    const sig = norm(name) + '|' + norm(steps);
    if (seen.has(sig)) { removed.push({ name, duplicateOf: seen.get(sig) }); continue; }
    const notes = [];
    let priority = pick(PRIORITIES, tc.priority);
    if (!priority) { priority = 'Medium'; notes.push('Priority not provided by the model; set to Medium for review.'); }
    const refs = [];
    for (const r of [].concat(tc.acRefs || [])) {
      const k = String(r).trim().toLowerCase();
      const known = resolveRef(k);
      if (known) { if (!refs.includes(known)) refs.push(known); } else if (k) notes.push(`Unverified reference "${String(r).trim()}" removed.`);
    }
    const categories = [...new Set([].concat(tc.categories || []).map((c) => pick(CATEGORIES, c)).filter(Boolean))];
    const basis = pick(BASES, tc.basis) || (/propos/i.test(tc.basis) ? BASES[2] : /infer/i.test(tc.basis) ? BASES[1] : BASES[0]);
    const id = tcId(issueKey, rows.length + 1);
    seen.set(sig, id);
    rows.push({
      id, name,
      description: orInsufficient(tc.description),
      testData: orInsufficient(tc.testData),
      prerequisite: orInsufficient(tc.prerequisite),
      priority, steps,
      expectedResult: orInsufficient(tc.expectedResult),
      actualResult: 'Not Executed',
      status: 'Not Run',
      comment: [`Source: ${refs.join(', ') || 'None stated'}`, `Type: ${categories.join(', ') || 'Unclassified'}`, `Basis: ${basis}`,
        txt(tc.comment), ...notes].filter(Boolean).join(' | '),
    });
  }
  return { rows, removed };
}

// Parse "Source: ...", "Type: ..." and "Basis: ..." from a Comment cell.
export function parseComment(comment) {
  const seg = (label) => (String(comment || '').match(new RegExp(`${label}:\\s*([^|]*)`, 'i')) || [])[1]?.trim() || '';
  return {
    refs: seg('Source').split(/\s*,\s*/).filter(Boolean),
    categories: seg('Type').split(/\s*,\s*/).map((c) => pick(CATEGORIES, c)).filter(Boolean),
    basis: seg('Basis'),
  };
}

export function computeCoverage(rows, acceptanceCriteria, removed = []) {
  const parsed = rows.map((r) => ({ row: r, ...parseComment(r.comment) }));
  const count = (cat) => parsed.filter((p) => p.categories.includes(cat)).length;
  const covered = new Map();
  for (const p of parsed) for (const ref of p.refs) {
    const ac = acceptanceCriteria.find((a) => a.id.toLowerCase() === ref.toLowerCase());
    if (ac) covered.set(ac.id, [...(covered.get(ac.id) || []), p.row.id]);
  }
  const traceability = acceptanceCriteria.map((a) => ({ id: a.id, text: a.text, testCases: covered.get(a.id) || [] }));

  const duplicates = removed.map((r) => ({ kind: 'Removed (exact duplicate)', ids: [r.duplicateOf], name: r.name }));
  const idCounts = rows.reduce((m, r) => m.set(r.id, (m.get(r.id) || 0) + 1), new Map());
  for (const [id, n] of idCounts) if (n > 1) duplicates.push({ kind: 'Duplicate Test Case ID', ids: [id], name: '' });
  const tok = rows.map((r) => tokens(`${r.name} ${r.steps} ${r.expectedResult}`));
  for (let i = 0; i < rows.length; i++) for (let j = i + 1; j < rows.length; j++) {
    const exact = norm(rows[i].name) === norm(rows[j].name) && norm(rows[i].steps) === norm(rows[j].steps);
    if (exact || jaccard(tok[i], tok[j]) >= 0.9) {
      duplicates.push({ kind: exact ? 'Exact duplicate' : 'Possible duplicate', ids: [rows[i].id, rows[j].id], name: rows[j].name });
    }
  }

  return {
    total: rows.length,
    functional: count('Functional'),
    nonFunctional: parsed.filter((p) => p.categories.some((c) => NON_FUNCTIONAL.includes(c))).length,
    positive: count('Positive'), negative: count('Negative'),
    boundary: count('Boundary'), edge: count('Edge'),
    ui: count('UI'),
    smoke: count('Smoke'), sanity: count('Sanity'), regression: count('Regression'),
    security: count('Security'), performance: count('Performance'), compatibility: count('Compatibility'), accessibility: count('Accessibility'),
    byPriority: Object.fromEntries(PRIORITIES.map((p) => [p, rows.filter((r) => r.priority === p).length])),
    byBasis: Object.fromEntries(BASES.map((b) => [b, parsed.filter((p) => p.basis === b).length])),
    acTotal: acceptanceCriteria.length,
    acCovered: covered.size,
    acCoveragePct: acceptanceCriteria.length ? Math.round((covered.size / acceptanceCriteria.length) * 100) : null,
    acNotCovered: traceability.filter((t) => !t.testCases.length).map(({ id, text }) => ({ id, text })),
    traceability,
    duplicates,
  };
}

// Validate a client-submitted table before recomputing coverage.
export function sanitizeRows(rows) {
  if (!Array.isArray(rows) || rows.length > 300) return null;
  return rows.map((r) => Object.fromEntries(COLUMNS.map(([k]) => [k, String(r?.[k] ?? '').slice(0, 5000)])));
}
