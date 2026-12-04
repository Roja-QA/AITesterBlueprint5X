/**
 * Plain text from a PDF, in the browser, with no library and no upload.
 *
 * Reads the objects of the file (including compressed object streams),
 * walks the page tree in order, and runs each page's content stream through
 * a small interpreter that keeps only the text-showing operators. Fonts are
 * decoded with their ToUnicode map when present, otherwise as WinAnsi.
 *
 * Works for text-based PDFs (exported from Word, Google Docs, browsers,
 * LaTeX and most resume builders). It can't read scanned pages (images of
 * text), encrypted files, or fonts with no Unicode information; in those
 * cases it throws PdfTextError with a message for the user.
 */

export class PdfTextError extends Error {
  constructor(message) {
    super(message);
    this.name = 'PdfTextError';
  }
}

// ---------- Bytes ----------
function bytesToBinary(bytes) {
  let out = '';
  for (let i = 0; i < bytes.length; i += 0x8000) out += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return out;
}
const binaryToBytes = (s) => Uint8Array.from(s, (c) => c.charCodeAt(0) & 0xff);

/** zlib inflate; keeps what was decoded before an error (some PDFs have trailing junk). */
async function inflate(bytes) {
  if (typeof DecompressionStream === 'undefined') throw new PdfTextError('This browser can’t read compressed PDFs. Try a current version of Chrome, Edge, Firefox or Safari.');
  const ds = new DecompressionStream('deflate');
  const writer = ds.writable.getWriter();
  writer.write(bytes).catch(() => {});
  writer.close().catch(() => {});
  const reader = ds.readable.getReader();
  const chunks = [];
  let size = 0;
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
      size += value.length;
    }
  } catch {
    // keep the partial output
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

// ---------- Object syntax ----------
const WS = new Set([0, 9, 10, 12, 13, 32]);
const DELIM = new Set('()<>[]{}/%'.split('').map((c) => c.charCodeAt(0)));
const isWs = (s, i) => WS.has(s.charCodeAt(i));
const isRegular = (s, i) => i < s.length && !WS.has(s.charCodeAt(i)) && !DELIM.has(s.charCodeAt(i));

class Ref { constructor(num) { this.num = num; } }
class Name { constructor(name) { this.name = name; } }
class PdfString { constructor(bytes) { this.bytes = bytes; } } // binary string
class Op { constructor(op) { this.op = op; } }

function skipWs(s, i) {
  for (;;) {
    while (i < s.length && isWs(s, i)) i += 1;
    if (s[i] === '%') { while (i < s.length && s[i] !== '\n' && s[i] !== '\r') i += 1; continue; }
    return i;
  }
}

function parseLiteral(s, i) {
  // s[i] === '('
  let depth = 1;
  let out = '';
  i += 1;
  while (i < s.length && depth > 0) {
    const c = s[i];
    if (c === '\\') {
      const n = s[i + 1];
      i += 2;
      if (n === 'n') out += '\n';
      else if (n === 'r') out += '\r';
      else if (n === 't') out += '\t';
      else if (n === 'b') out += '\b';
      else if (n === 'f') out += '\f';
      else if (n === '\r') { if (s[i] === '\n') i += 1; }
      else if (n === '\n') { /* line continuation */ }
      else if (n >= '0' && n <= '7') {
        let oct = n;
        while (oct.length < 3 && s[i] >= '0' && s[i] <= '7') { oct += s[i]; i += 1; }
        out += String.fromCharCode(parseInt(oct, 8) & 0xff);
      } else if (n !== undefined) out += n;
      continue;
    }
    if (c === '(') depth += 1;
    else if (c === ')') { depth -= 1; if (!depth) { i += 1; break; } }
    out += c;
    i += 1;
  }
  return { value: new PdfString(out), i };
}

function parseHex(s, i) {
  const end = s.indexOf('>', i);
  const hex = s.slice(i + 1, end < 0 ? s.length : end).replace(/[^0-9a-fA-F]/g, '');
  const padded = hex.length % 2 ? `${hex}0` : hex;
  let out = '';
  for (let k = 0; k < padded.length; k += 2) out += String.fromCharCode(parseInt(padded.slice(k, k + 2), 16));
  return { value: new PdfString(out), i: end < 0 ? s.length : end + 1 };
}

/**
 * Parse one value at `i`. Bare keywords come back as Op (used by content
 * streams). Returns { value, i } or null at the end of the input.
 */
function parseValue(s, i, depth = 0) {
  i = skipWs(s, i);
  if (i >= s.length || depth > 64) return null;
  const c = s[i];
  if (c === '<' && s[i + 1] === '<') {
    const dict = {};
    i += 2;
    for (;;) {
      i = skipWs(s, i);
      if (i >= s.length) break;
      if (s[i] === '>' && s[i + 1] === '>') { i += 2; break; }
      const key = parseValue(s, i, depth + 1);
      if (!key) break;
      i = key.i;
      if (!(key.value instanceof Name)) continue;
      const val = parseValue(s, i, depth + 1);
      if (!val) break;
      i = val.i;
      dict[key.value.name] = val.value;
    }
    return { value: dict, i };
  }
  if (c === '[') {
    const arr = [];
    i += 1;
    for (;;) {
      i = skipWs(s, i);
      if (i >= s.length) break;
      if (s[i] === ']') { i += 1; break; }
      const v = parseValue(s, i, depth + 1);
      if (!v) break;
      i = v.i;
      arr.push(v.value);
    }
    return { value: arr, i };
  }
  if (c === '(') return parseLiteral(s, i);
  if (c === '<') return parseHex(s, i);
  if (c === '/') {
    let j = i + 1;
    while (isRegular(s, j)) j += 1;
    const name = s.slice(i + 1, j).replace(/#([0-9a-fA-F]{2})/g, (m, h) => String.fromCharCode(parseInt(h, 16)));
    return { value: new Name(name), i: j };
  }
  if (c === ']' || c === '>' || c === ')' || c === '{' || c === '}') return { value: new Op(c), i: i + 1 };
  let j = i;
  while (isRegular(s, j)) j += 1;
  if (j === i) return { value: new Op(c), i: i + 1 };
  const word = s.slice(i, j);
  if (/^[+-]?(\d+\.?\d*|\.\d+)$/.test(word)) {
    // "12 0 R" is a reference
    if (/^\d+$/.test(word)) {
      const m = /^\s+(\d+)\s+R(?![^\s()<>[\]{}/%])/.exec(s.slice(j, j + 24));
      if (m) return { value: new Ref(Number(word)), i: j + m[0].length };
    }
    return { value: Number(word), i: j };
  }
  if (word === 'true') return { value: true, i: j };
  if (word === 'false') return { value: false, i: j };
  if (word === 'null') return { value: null, i: j };
  return { value: new Op(word), i: j };
}

// ---------- Document ----------
function filtersOf(dict) {
  const f = dict.Filter;
  if (!f) return [];
  return (Array.isArray(f) ? f : [f]).map((x) => (x instanceof Name ? x.name : ''));
}

class PdfDoc {
  constructor(bin) {
    this.bin = bin;
    this.objects = new Map(); // num -> { dict|value, stream: binary string | null }
    this.decoded = new Map();
    this.index();
  }

  index() {
    const s = this.bin;
    const re = /(\d+)\s+(\d+)\s+obj\b/g;
    let m;
    while ((m = re.exec(s))) {
      const num = Number(m[1]);
      const start = m.index + m[0].length;
      const parsed = parseValue(s, start);
      if (!parsed) continue;
      let after = skipWs(s, parsed.i);
      let stream = null;
      if (s.startsWith('stream', after)) {
        let dataStart = after + 6;
        if (s[dataStart] === '\r') dataStart += 1;
        if (s[dataStart] === '\n') dataStart += 1;
        const len = parsed.value && typeof parsed.value.Length === 'number' ? parsed.value.Length : -1;
        let dataEnd = -1;
        if (len >= 0 && s.startsWith('endstream', skipWs(s, dataStart + len))) dataEnd = dataStart + len;
        if (dataEnd < 0) {
          dataEnd = s.indexOf('endstream', dataStart);
          if (dataEnd < 0) dataEnd = s.length;
          while (dataEnd > dataStart && (s[dataEnd - 1] === '\n' || s[dataEnd - 1] === '\r')) dataEnd -= 1;
        }
        stream = s.slice(dataStart, dataEnd);
        after = dataEnd;
      }
      this.objects.set(num, { value: parsed.value, stream });
      const end = s.indexOf('endobj', after);
      re.lastIndex = end < 0 ? after : end + 6;
    }
  }

  async expandObjectStreams() {
    for (const [, obj] of [...this.objects]) {
      const d = obj.value;
      if (!obj.stream || !d || !(d.Type instanceof Name) || d.Type.name !== 'ObjStm') continue;
      const data = await this.streamData(obj);
      if (!data) continue;
      const n = Number(d.N) || 0;
      const first = Number(d.First) || 0;
      const header = data.slice(0, first).trim().split(/\s+/).map(Number);
      for (let k = 0; k < n; k += 1) {
        const num = header[2 * k];
        const off = header[2 * k + 1];
        if (!Number.isFinite(num) || !Number.isFinite(off) || this.objects.has(num)) continue;
        const parsed = parseValue(data, first + off);
        if (parsed) this.objects.set(num, { value: parsed.value, stream: null });
      }
    }
  }

  get(v) {
    let guard = 0;
    while (v instanceof Ref && guard < 32) { v = this.objects.get(v.num)?.value; guard += 1; }
    return v;
  }

  obj(v) { return v instanceof Ref ? this.objects.get(v.num) : null; }

  /** Decoded stream bytes as a binary string, or null when the filter isn't supported. */
  async streamData(obj) {
    if (!obj?.stream) return null;
    if (this.decoded.has(obj)) return this.decoded.get(obj);
    const filters = filtersOf(obj.value || {});
    let data = obj.stream;
    let ok = true;
    for (const f of filters) {
      if (f === 'FlateDecode' || f === 'Fl') data = bytesToBinary(await inflate(binaryToBytes(data)));
      else { ok = false; break; }
    }
    const result = ok ? data : null;
    this.decoded.set(obj, result);
    return result;
  }

  /** Pages in reading order: [{ dict, resources }] */
  pages() {
    const out = [];
    const seen = new Set();
    const walk = (node, inherited, depth) => {
      const d = this.get(node);
      if (!d || typeof d !== 'object' || depth > 32) return;
      if (node instanceof Ref) { if (seen.has(node.num)) return; seen.add(node.num); }
      const resources = d.Resources !== undefined ? this.get(d.Resources) : inherited;
      const type = d.Type instanceof Name ? d.Type.name : '';
      if (type === 'Pages' || Array.isArray(d.Kids)) {
        for (const kid of this.get(d.Kids) || []) walk(kid, resources, depth + 1);
      } else if (type === 'Page' || d.Contents !== undefined) out.push({ dict: d, resources: resources || {} });
    };
    let root = null;
    for (const [, o] of this.objects) {
      const d = o.value;
      if (d && d.Type instanceof Name && d.Type.name === 'Catalog') { root = d; }
    }
    if (root?.Pages) walk(root.Pages, {}, 0);
    if (!out.length) {
      // No usable page tree: take every page object in file order.
      for (const [, o] of [...this.objects].sort((a, b) => a[0] - b[0])) {
        const d = o.value;
        if (d && d.Type instanceof Name && d.Type.name === 'Page') out.push({ dict: d, resources: this.get(d.Resources) || {} });
      }
    }
    return out;
  }
}

// ---------- Fonts ----------
const WIN_ANSI_EXTRA = {
  0x80: '€', 0x82: '‚', 0x83: 'ƒ', 0x84: '„', 0x85: '…', 0x86: '†', 0x87: '‡', 0x88: 'ˆ', 0x89: '‰', 0x8a: 'Š', 0x8b: '‹', 0x8c: 'Œ', 0x8e: 'Ž',
  0x91: '‘', 0x92: '’', 0x93: '“', 0x94: '”', 0x95: '•', 0x96: '–', 0x97: '—', 0x98: '˜', 0x99: '™', 0x9a: 'š', 0x9b: '›', 0x9c: 'œ', 0x9e: 'ž', 0x9f: 'Ÿ',
};
const GLYPHS = {
  space: ' ', exclam: '!', quotedbl: '"', numbersign: '#', dollar: '$', percent: '%', ampersand: '&', quotesingle: "'", quoteright: '’', quoteleft: '‘',
  parenleft: '(', parenright: ')', asterisk: '*', plus: '+', comma: ',', hyphen: '-', minus: '-', period: '.', slash: '/', colon: ':', semicolon: ';',
  less: '<', equal: '=', greater: '>', question: '?', at: '@', bracketleft: '[', backslash: '\\', bracketright: ']', underscore: '_', braceleft: '{',
  bar: '|', braceright: '}', bullet: '•', endash: '–', emdash: '—', quotedblleft: '“', quotedblright: '”', ellipsis: '…', fi: 'fi', fl: 'fl', ff: 'ff',
  zero: '0', one: '1', two: '2', three: '3', four: '4', five: '5', six: '6', seven: '7', eight: '8', nine: '9', registered: '®', copyright: '©', trademark: '™',
};
function glyphToText(name) {
  if (GLYPHS[name]) return GLYPHS[name];
  if (/^[A-Za-z]$/.test(name)) return name;
  const uni = /^uni([0-9A-Fa-f]{4,})$/.exec(name) || /^u([0-9A-Fa-f]{4,6})$/.exec(name);
  if (uni) return String.fromCodePoint(parseInt(uni[1].slice(0, 6), 16));
  return '';
}
const winAnsi = (code) => WIN_ANSI_EXTRA[code] ?? String.fromCharCode(code);

const utf16 = (bin) => {
  let out = '';
  for (let k = 0; k + 1 < bin.length; k += 2) out += String.fromCharCode((bin.charCodeAt(k) << 8) | bin.charCodeAt(k + 1));
  return out;
};
const hexToBin = (hex) => parseHex(`<${hex}>`, 0).value.bytes;
const binToInt = (bin) => { let n = 0; for (let k = 0; k < bin.length; k += 1) n = n * 256 + bin.charCodeAt(k); return n; };

function parseCMap(text) {
  const map = new Map();
  const lengths = new Set();
  for (const block of text.matchAll(/begincodespacerange([\s\S]*?)endcodespacerange/g)) {
    for (const m of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<[0-9a-fA-F]+>/g)) lengths.add(Math.ceil(m[1].length / 2));
  }
  for (const block of text.matchAll(/beginbfchar([\s\S]*?)endbfchar/g)) {
    for (const m of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]*)>/g)) {
      map.set(binToInt(hexToBin(m[1])), utf16(hexToBin(m[2])));
      lengths.add(Math.ceil(m[1].length / 2));
    }
  }
  for (const block of text.matchAll(/beginbfrange([\s\S]*?)endbfrange/g)) {
    for (const m of block[1].matchAll(/<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(<[0-9a-fA-F]*>|\[[^\]]*\])/g)) {
      const lo = binToInt(hexToBin(m[1]));
      const hi = Math.min(binToInt(hexToBin(m[2])), lo + 65535);
      lengths.add(Math.ceil(m[1].length / 2));
      if (m[3][0] === '[') {
        const items = [...m[3].matchAll(/<([0-9a-fA-F]*)>/g)];
        items.forEach((it, k) => { if (lo + k <= hi) map.set(lo + k, utf16(hexToBin(it[1]))); });
      } else {
        const base = hexToBin(m[3].slice(1, -1));
        const units = [];
        for (let k = 0; k + 1 < base.length; k += 2) units.push((base.charCodeAt(k) << 8) | base.charCodeAt(k + 1));
        for (let code = lo; code <= hi; code += 1) {
          const u = units.slice();
          u[u.length - 1] += code - lo;
          map.set(code, String.fromCharCode(...u));
        }
      }
    }
  }
  const bytes = lengths.size ? Math.min(...lengths) : 1;
  return { map, bytes: Math.max(1, Math.min(bytes, 4)) };
}

async function makeFont(doc, fontRef) {
  const d = doc.get(fontRef) || {};
  const subtype = d.Subtype instanceof Name ? d.Subtype.name : '';
  const encoding = doc.get(d.Encoding);
  let cmap = null;
  if (d.ToUnicode) {
    const data = await doc.streamData(doc.obj(d.ToUnicode));
    if (data) cmap = parseCMap(data);
  }
  const composite = subtype === 'Type0';
  const differences = new Map();
  if (encoding && typeof encoding === 'object' && Array.isArray(encoding.Differences)) {
    let code = 0;
    for (const item of encoding.Differences) {
      if (typeof item === 'number') code = item;
      else if (item instanceof Name) { differences.set(code, glyphToText(item.name)); code += 1; }
    }
  }
  // Glyph widths in 1/1000 em, to find gaps between words.
  const widths = new Map();
  let defaultWidth = 500;
  if (composite) {
    const desc = doc.get((doc.get(d.DescendantFonts) || [])[0]) || {};
    if (typeof desc.DW === 'number') defaultWidth = desc.DW; else defaultWidth = 1000;
    const w = doc.get(desc.W) || [];
    for (let k = 0; k < w.length;) {
      const first = w[k];
      const next = doc.get(w[k + 1]);
      if (Array.isArray(next)) { next.forEach((v, j) => widths.set(first + j, Number(v) || 0)); k += 2; }
      else { for (let c = first; c <= next && c - first < 65536; c += 1) widths.set(c, Number(w[k + 2]) || 0); k += 3; }
    }
  } else {
    const first = Number(d.FirstChar) || 0;
    (doc.get(d.Widths) || []).forEach((v, j) => widths.set(first + j, Number(doc.get(v)) || 0));
    const missing = Number(doc.get(d.FontDescriptor)?.MissingWidth);
    if (missing > 0) defaultWidth = missing;
  }
  const step = cmap && cmap.map.size ? (composite ? Math.max(cmap.bytes, 2) : cmap.bytes) : (composite ? 2 : 1);
  return {
    readable: Boolean(cmap) || !composite,
    /** Sum of glyph widths of a shown string, in 1/1000 em. */
    advance(bin) {
      let total = 0;
      for (let k = 0; k < bin.length; k += step) total += widths.get(binToInt(bin.slice(k, k + step))) ?? defaultWidth;
      return total;
    },
    decode(bin) {
      if (cmap && cmap.map.size) {
        let out = '';
        for (let k = 0; k < bin.length; k += step) {
          const code = binToInt(bin.slice(k, k + step));
          out += cmap.map.get(code) ?? (step === 1 ? (differences.get(code) ?? winAnsi(code)) : '');
        }
        return out;
      }
      if (composite) return '';
      let out = '';
      for (let k = 0; k < bin.length; k += 1) {
        const code = bin.charCodeAt(k);
        out += differences.get(code) ?? winAnsi(code);
      }
      return out;
    },
  };
}

// ---------- Content streams ----------
async function pageText(doc, content, resources, fontCache, depth = 0) {
  const fonts = doc.get(resources?.Font) || {};
  const xobjects = doc.get(resources?.XObject) || {};
  let out = '';
  let font = null;
  let size = 10;
  let lastY = null;
  let lineX = 0; // start of the current line, in text space
  let x = 0; // where the next glyph goes
  let pendingSpace = false;
  const stack = [];
  const emit = (text) => {
    if (!text) return;
    if (pendingSpace && out && !/\s$/.test(out) && !/^\s/.test(text)) out += ' ';
    pendingSpace = false;
    out += text;
  };
  const newline = () => { if (out && !out.endsWith('\n')) out += '\n'; pendingSpace = false; };
  // A new position on the same line: a space only if there is a visible gap.
  const gapTo = (nx) => { if (Math.abs(nx - x) > Math.abs(size) * 0.18) pendingSpace = true; };
  const moveTo = (nx, y) => {
    if (lastY !== null && Math.abs(y - lastY) > 1) newline();
    else gapTo(nx);
    lastY = y;
    lineX = nx;
    x = nx;
  };
  const show = (v) => {
    if (!(v instanceof PdfString) || !font) return;
    emit(font.decode(v.bytes));
    x += (font.advance(v.bytes) / 1000) * size;
  };

  let i = 0;
  for (;;) {
    const t = parseValue(content, i);
    if (!t) break;
    i = t.i;
    if (!(t.value instanceof Op)) { stack.push(t.value); if (stack.length > 64) stack.shift(); continue; }
    const op = t.value.op;
    const args = stack.splice(0);
    switch (op) {
      case 'Tf': {
        const name = args[0] instanceof Name ? args[0].name : '';
        const key = `${name}:${fonts[name] instanceof Ref ? fonts[name].num : name}`;
        if (!fontCache.has(key)) fontCache.set(key, fonts[name] ? await makeFont(doc, fonts[name]) : null);
        font = fontCache.get(key);
        if (typeof args[1] === 'number' && args[1]) size = args[1];
        break;
      }
      case 'Tj': show(args[0]); break;
      case "'": newline(); show(args[0]); break;
      case '"': newline(); show(args[2]); break;
      case 'TJ':
        for (const item of Array.isArray(args[0]) ? args[0] : []) {
          if (typeof item === 'number') { if (item < -180) pendingSpace = true; x -= (item / 1000) * size; } else show(item);
        }
        break;
      case 'Td': case 'TD': {
        const tx = Number(args[0]) || 0;
        const ty = Number(args[1]) || 0;
        moveTo(lineX + tx, (lastY ?? 0) + ty);
        break;
      }
      case 'Tm': moveTo(Number(args[4]) || 0, Number(args[5]) || 0); break;
      case 'T*': newline(); break;
      case 'ET': pendingSpace = true; break;
      case 'BI': {
        const end = content.indexOf('EI', i);
        i = end < 0 ? content.length : end + 2;
        break;
      }
      case 'Do': {
        const name = args[0] instanceof Name ? args[0].name : '';
        const ref = xobjects[name];
        const xo = doc.obj(ref);
        const d = xo?.value;
        if (depth < 8 && d && d.Subtype instanceof Name && d.Subtype.name === 'Form') {
          const data = await doc.streamData(xo);
          if (data) emit(await pageText(doc, data, doc.get(d.Resources) || resources, fontCache, depth + 1));
        }
        break;
      }
      default:
        break;
    }
  }
  return out;
}

/** The text of a PDF file. Throws PdfTextError with a message for the user. */
export async function pdfToText(data) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const bin = bytesToBinary(bytes);
  if (!bin.startsWith('%PDF-')) throw new PdfTextError('This file isn’t a readable PDF.');
  if (/\/Encrypt\s*(\d+\s+\d+\s+R|<<)/.test(bin)) throw new PdfTextError('This PDF is password-protected or encrypted, so its text can’t be read. Save an unprotected copy, or upload the DOCX version.');
  const doc = new PdfDoc(bin);
  await doc.expandObjectStreams();
  const pages = doc.pages();
  if (!pages.length) throw new PdfTextError('No pages could be found in this PDF. It may be damaged; try exporting it again.');
  const fontCache = new Map();
  const parts = [];
  for (const page of pages) {
    const contents = page.dict.Contents;
    const list = Array.isArray(doc.get(contents)) ? doc.get(contents) : [contents];
    let content = '';
    for (const c of list) {
      const data = await doc.streamData(doc.obj(c));
      if (data) content += `${data}\n`;
    }
    parts.push(await pageText(doc, content, page.resources, fontCache));
  }
  const text = parts.join('\n\n')
    .replace(/ /g, ' ')
    .replace(/[\u0000-\u0008\u000b\u000e-\u001f�]/g, '')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
  const letters = (text.match(/\p{L}/gu) || []).length;
  if (letters < 40) {
    throw new PdfTextError('No readable text was found in this PDF. It may be a scanned image, or use fonts without text information. Upload the DOCX version, or export the PDF again from your editor (not as an image or “print to image”).');
  }
  return text;
}
