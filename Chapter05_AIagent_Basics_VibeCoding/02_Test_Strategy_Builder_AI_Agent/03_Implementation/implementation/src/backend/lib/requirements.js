// Requirement analysis: Atlassian Document Format -> text, and acceptance-criteria extraction.

export function adfToText(node) {
  if (!node) return '';
  if (typeof node === 'string') return node;
  if (node.type === 'text') return node.text || '';
  if (node.type === 'hardBreak') return '\n';
  const kids = (node.content || []).map(adfToText);
  switch (node.type) {
    case 'paragraph': return kids.join('') + '\n';
    case 'heading': return `${'#'.repeat(node.attrs?.level || 2)} ${kids.join('')}\n`;
    case 'listItem': return `- ${kids.join('').trim().replace(/\n+/g, ' ')}\n`;
    case 'bulletList': case 'orderedList': return kids.join('') + '\n';
    case 'codeBlock': return kids.join('') + '\n';
    case 'tableRow': return '| ' + kids.map((k) => k.trim()).join(' | ') + ' |\n';
    case 'mention': return node.attrs?.text || '';
    case 'inlineCard': return node.attrs?.url || '';
    default: return kids.join('');
  }
}

const AC_HEADING = /^\s*(?:#+\s*|\*\*|\*|_)?\s*(?:acceptance\s*criteria\b|ACs?(?=\s*(?:\*\*|\*|_)?\s*:))\s*(?:\*\*|\*|_)?\s*:?\s*(.*)$/i;
const ANY_HEADING = /^\s*(?:#+\s+\S|\*\*[^*]+\*\*\s*:?\s*$|[A-Z][A-Za-z /&-]{2,40}:\s*$)/;
const MARKER = /^\s*(?:[-*•]\s+|\d+[.)]\s+|AC\s*-?\s*\d+\s*[:.)-]\s*|\[[ x]\]\s+)/i;
const GHERKIN = /^\s*(?:scenario|given)\b/i;

const GHERKIN_CONT = /^(?:when|then|and|but)\b/i;
const SMALL_WORDS = /^(?:and|or|of|for|the|a|an|to|in|on|with|&|\/|-)$/i;
// Short Title-Case line without end punctuation, e.g. "SSO Login Flow" or "Security".
const isGroupTitle = (t) => {
  const words = t.split(/\s+/);
  return words.length <= 4 && !/[.:;!?,"]$/.test(t) && !GHERKIN.test(t) && !GHERKIN_CONT.test(t)
    && words.some((w) => /^[A-Z]/.test(w)) && words.every((w) => SMALL_WORDS.test(w) || /^[A-Z0-9]/.test(w));
};

// Split an acceptance-criteria block into individual criteria.
// Gherkin steps (WHEN/THEN/AND/BUT) join their GIVEN; group titles and "...for:" lead-ins prefix the items below them.
export function splitCriteria(text) {
  const lines = String(text || '').split(/\r?\n/).map((l) => l.replace(/\s+$/, '')).filter((l) => l.trim() && !/^\|?\s*[-:| ]+\|?\s*$/.test(l));
  if (!lines.length) return [];
  const hasMarkers = lines.some((l) => MARKER.test(l));
  const items = [];
  let group = '';
  let leadIn = '';
  let current = null;
  for (const line of lines) {
    const marked = MARKER.test(line);
    const t = line.replace(MARKER, '').replace(/\s+/g, ' ').trim();
    if (!t) continue;
    if (isGroupTitle(t) && lines.length > 1) { group = t; leadIn = ''; current = null; continue; }
    if (/:$/.test(t)) { leadIn = t; current = null; continue; }
    if (current && (current.gherkin ? GHERKIN_CONT.test(t) : hasMarkers && !marked && !GHERKIN.test(t))) {
      current.text += ' ' + t;
      continue;
    }
    const prefix = [group && `${group}:`, leadIn].filter(Boolean).join(' ');
    current = { text: prefix ? `${prefix} ${t}` : t, gherkin: GHERKIN.test(t) };
    items.push(current);
  }
  return items.map((i) => i.text);
}

// Returns { items: [{id, text, source}], source, descriptionRest }.
// Order of preference: dedicated Jira AC field, then an "Acceptance Criteria" section of the description.
export function extractAcceptanceCriteria({ acFieldText = '', description = '' }, prefix = '') {
  const id = (i) => `${prefix}AC-${i + 1}`;
  const fromField = splitCriteria(acFieldText);
  if (fromField.length) {
    return { items: fromField.map((text, i) => ({ id: id(i), text, source: 'Acceptance Criteria field' })), source: 'Acceptance Criteria field', descriptionRest: description };
  }
  const lines = String(description || '').split(/\r?\n/);
  const start = lines.findIndex((l) => AC_HEADING.test(l) && l.trim().length < 200);
  if (start === -1) return { items: [], source: 'None', descriptionRest: description };
  const inline = lines[start].match(AC_HEADING)[1] || '';
  let end = start + 1;
  while (end < lines.length && !(ANY_HEADING.test(lines[end]) && !MARKER.test(lines[end]))) end++;
  const block = [inline, ...lines.slice(start + 1, end)].join('\n');
  const items = splitCriteria(block);
  const rest = [...lines.slice(0, start), ...lines.slice(end)].join('\n').trim();
  return {
    items: items.map((text, i) => ({ id: id(i), text, source: 'Description' })),
    source: items.length ? 'Description' : 'None',
    descriptionRest: items.length ? rest : description,
  };
}

export function truncate(text, max) {
  const s = String(text || '');
  return s.length > max ? { text: s.slice(0, max) + ' …[truncated]', truncated: true } : { text: s, truncated: false };
}
