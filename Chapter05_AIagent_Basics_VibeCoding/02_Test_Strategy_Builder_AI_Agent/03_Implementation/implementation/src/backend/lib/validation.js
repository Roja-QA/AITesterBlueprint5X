// QA validation of the generated strategy: template sections, review gate, unknown Jira references.

const headings = (md) => [...String(md).matchAll(/^##\s+(.+?)\s*$/gm)].map((m) => m[1]);
const norm = (h) => h.replace(/[*_`]/g, '').replace(/\s+/g, ' ').trim().toLowerCase();

export function validateStrategy(strategy, template, sourceText) {
  const expected = headings(template);
  const found = headings(strategy).map(norm);
  const missingSections = expected.filter((h) => !found.includes(norm(h)));
  const positions = expected.map((h) => found.indexOf(norm(h))).filter((i) => i >= 0);
  const outOfOrder = positions.some((p, i) => i > 0 && p < positions[i - 1]);
  const extraSections = headings(strategy).filter((h) => !expected.map(norm).includes(norm(h)));
  // A Jira-style key in the output that never appears in the source is a likely invention.
  const keys = (t) => new Set(String(t).match(/\b[A-Z][A-Z0-9_]+-\d+\b/g) || []);
  const known = keys(sourceText);
  const prefixes = new Set([...known].map((k) => k.split('-')[0]));
  const unknownReferences = [...keys(strategy)].filter((k) => prefixes.has(k.split('-')[0]) && !known.has(k));
  return {
    sectionsExpected: expected.length,
    sectionsFound: expected.length - missingSections.length,
    missingSections,
    extraSections,
    outOfOrder,
    unknownReferences,
    insufficientCount: String(strategy).split('Insufficient information to determine').length - 1,
    proposedCount: (String(strategy).match(/Proposed:/g) || []).length,
  };
}
