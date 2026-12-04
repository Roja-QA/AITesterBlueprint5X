/**
 * Personal question bank (Stage 5). Pure functions, no React or IndexedDB.
 *
 * Question:
 * { id, category, question, answer, tags: string[],
 *   confidence: 'new' | 'practising' | 'confident',
 *   source: where it came from (e.g. "Acme – Technical Round, 10 Dec 2026") or '',
 *   createdAt, updatedAt }
 */
import { isIsoTime, newId, str } from './core.js';

export const QUESTION_CATEGORIES = [
  'Manual Testing', 'Selenium', 'Playwright', 'API Testing', 'Java', 'JavaScript / TypeScript', 'SQL', 'AI Testing',
];

export const CONFIDENCE_LEVELS = [
  { id: 'new', label: 'To practise', tone: 'warning' },
  { id: 'practising', label: 'Practising', tone: 'accent' },
  { id: 'confident', label: 'Confident', tone: 'success' },
];
export const CONFIDENCE_BY_ID = Object.fromEntries(CONFIDENCE_LEVELS.map((c) => [c.id, c]));

export const QUESTION_MAX = 1000;
export const ANSWER_MAX = 5000;
export const CATEGORY_MAX = 60;
export const TAGS_MAX = 20;

const norm = (v) => str(v).trim().toLowerCase().replace(/\s+/g, ' ');

/** The listed spelling of a category typed in any case ("sql" → "SQL"); other text is a custom category. */
export function canonicalCategory(value) {
  const v = str(value).trim().replace(/\s+/g, ' ').slice(0, CATEGORY_MAX);
  return QUESTION_CATEGORIES.find((c) => norm(c) === norm(v)) || v;
}

export function parseTags(text) {
  const list = Array.isArray(text) ? text : str(text).split(',');
  const seen = new Set();
  const out = [];
  for (const raw of list) {
    const t = str(raw).trim().replace(/\s+/g, ' ').slice(0, 40);
    if (!t || seen.has(t.toLowerCase())) continue;
    seen.add(t.toLowerCase());
    out.push(t);
  }
  return out;
}

/** Errors for the question form: { field: message }. */
export function validateQuestion(f) {
  const errors = {};
  const category = canonicalCategory(f.category);
  if (!category) errors.category = 'Choose a category, or name your own.';
  if (!str(f.question).trim()) errors.question = 'Write the question.';
  else if (str(f.question).trim().length > QUESTION_MAX) errors.question = `Keep the question under ${QUESTION_MAX} characters.`;
  if (str(f.answer).length > ANSWER_MAX) errors.answer = `Keep the answer under ${ANSWER_MAX} characters.`;
  if (parseTags(f.tags).length > TAGS_MAX) errors.tags = `Up to ${TAGS_MAX} tags.`;
  return errors;
}

/** Another question with the same text in the same category (case and spacing ignored), or null. */
export function findDuplicateQuestion(questions, f, excludeId = null) {
  const q = norm(f.question);
  const c = norm(canonicalCategory(f.category));
  if (!q) return null;
  return questions.find((x) => x.id !== excludeId && norm(x.question) === q && norm(x.category) === c) ?? null;
}

function fields(f) {
  return {
    category: canonicalCategory(f.category),
    question: str(f.question).trim().slice(0, QUESTION_MAX),
    answer: str(f.answer).trim().slice(0, ANSWER_MAX),
    tags: parseTags(f.tags),
    confidence: CONFIDENCE_BY_ID[f.confidence] ? f.confidence : 'new',
  };
}

export function createQuestion(f, now = new Date()) {
  const at = now.toISOString();
  return { id: newId(), ...fields(f), source: str(f.source).trim(), createdAt: at, updatedAt: at };
}

export function updateQuestion(q, f, now = new Date()) {
  return { ...q, ...fields({ ...q, ...f }), updatedAt: now.toISOString() };
}

/** Clean a stored or imported record; null if unusable. */
export function normalizeQuestion(raw) {
  if (!raw || typeof raw !== 'object' || typeof raw.id !== 'string' || !raw.id || !str(raw.question).trim()) return null;
  const createdAt = isIsoTime(raw.createdAt) ? raw.createdAt : new Date(0).toISOString();
  const f = fields(raw);
  return { id: raw.id, ...f, category: f.category || 'Other', source: str(raw.source), createdAt, updatedAt: isIsoTime(raw.updatedAt) ? raw.updatedAt : createdAt };
}

/** The fixed categories plus any custom ones in use, with counts: [{ name, count, custom }]. */
export function categoryCounts(questions) {
  const counts = new Map(QUESTION_CATEGORIES.map((c) => [c, 0]));
  for (const q of questions) counts.set(q.category, (counts.get(q.category) || 0) + 1);
  return [...counts.entries()].map(([name, count]) => ({ name, count, custom: !QUESTION_CATEGORIES.includes(name) }));
}

export const QUESTION_SORTS = [
  { id: 'recent', label: 'Recently updated' },
  { id: 'practise', label: 'To practise first' },
  { id: 'category', label: 'Category' },
  { id: 'alpha', label: 'Question (A–Z)' },
];
const CONFIDENCE_ORDER = { new: 0, practising: 1, confident: 2 };

/** Search question, answer, tags and source; filter by category and confidence; sort. */
export function filterQuestions(questions, { query = '', category = '', confidence = '', sort = 'recent' } = {}) {
  const q = norm(query);
  const list = questions.filter((x) => (!category || x.category === category)
    && (!confidence || x.confidence === confidence)
    && (!q || [x.question, x.answer, x.source, x.category, ...x.tags].some((v) => norm(v).includes(q))));
  const cmp = {
    recent: (a, b) => b.updatedAt.localeCompare(a.updatedAt),
    practise: (a, b) => CONFIDENCE_ORDER[a.confidence] - CONFIDENCE_ORDER[b.confidence] || b.updatedAt.localeCompare(a.updatedAt),
    category: (a, b) => a.category.localeCompare(b.category) || a.question.localeCompare(b.question),
    alpha: (a, b) => a.question.localeCompare(b.question, undefined, { sensitivity: 'base' }),
  }[sort] || (() => 0);
  return list.sort(cmp);
}
