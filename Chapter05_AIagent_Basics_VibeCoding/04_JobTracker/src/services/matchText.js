/**
 * Small text helpers shared by the Job Match Analyzer and saved analyses.
 * Kept apart from the analyzer so the rest of the app can group and restore
 * saved analyses without loading the matching rules and skill list.
 */

/** Bump when the matching rules change in a way that changes results. */
export const ENGINE_VERSION = 1;

/** Lower-case with typographic quotes and dashes made plain; line breaks kept. */
export function normalize(text) {
  return String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/[‘’ʼ]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[‐-―−]/g, '-')
    .replace(/[ \t]/g, ' ')
    .replace(/[•▪◦●■·]/g, ' ')
    .toLowerCase();
}

/** A short stable key for "the same job description", ignoring case and spacing. */
export function jobKey(text) {
  const s = normalize(text).replace(/\s+/g, ' ').trim();
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i += 1) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return `jd-${h.toString(16).padStart(8, '0')}-${s.length}`;
}
