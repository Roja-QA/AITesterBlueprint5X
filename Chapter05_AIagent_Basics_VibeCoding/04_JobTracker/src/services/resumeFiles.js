/**
 * Resume file checks and DOCX text extraction. Everything runs in the
 * browser: files are read locally and never sent anywhere.
 *
 * A file is accepted only when its extension AND its contents agree:
 * - PDF: the "%PDF-" header near the start of the file.
 * - DOCX: a readable ZIP archive that contains word/document.xml.
 * Old .doc files, password-protected Word files, empty, oversized, renamed
 * and damaged files are refused with a message that says what to do.
 */
export const MAX_RESUME_BYTES = 10 * 1024 * 1024; // 10 MB

export const RESUME_FILE_TYPES = {
  pdf: { label: 'PDF', mime: 'application/pdf' },
  docx: { label: 'DOCX', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
};

export const RESUME_ACCEPT = `.pdf,.docx,${RESUME_FILE_TYPES.pdf.mime},${RESUME_FILE_TYPES.docx.mime}`;

export class ResumeFileError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ResumeFileError';
  }
}

/** "245 KB", "1.4 MB". */
export function formatBytes(n) {
  if (!Number.isFinite(n) || n < 0) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${Math.round(n / 1024)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1).replace(/\.0$/, '')} MB`;
}

const extensionOf = (name) => {
  const m = /\.([^./\\]+)$/.exec(String(name || ''));
  return m ? m[1].toLowerCase() : '';
};

const ascii = (bytes, start, end) => String.fromCharCode(...bytes.subarray(Math.max(0, start), Math.min(bytes.length, end)));
const startsWith = (bytes, sig) => sig.every((b, i) => bytes[i] === b);

const OLE_SIGNATURE = [0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]; // old .doc and encrypted Office files
const ZIP_SIGNATURE = [0x50, 0x4b, 0x03, 0x04];

// ---------- ZIP (just enough to read a DOCX) ----------
/** Central-directory entries of a ZIP archive: Map(name → entry), or null when it isn't a readable ZIP. */
export function readZipDirectory(bytes) {
  if (bytes.length < 22) return null;
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let eocd = -1;
  const stop = Math.max(0, bytes.length - 22 - 0xffff);
  for (let i = bytes.length - 22; i >= stop; i -= 1) {
    if (view.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
  }
  if (eocd < 0) return null;
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  const decoder = new TextDecoder();
  const entries = new Map();
  for (let n = 0; n < count; n += 1) {
    if (p + 46 > bytes.length || view.getUint32(p, true) !== 0x02014b50) return null;
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    if (p + 46 + nameLen > bytes.length) return null;
    entries.set(decoder.decode(bytes.subarray(p + 46, p + 46 + nameLen)), {
      method: view.getUint16(p + 10, true),
      compressedSize: view.getUint32(p + 20, true),
      size: view.getUint32(p + 24, true),
      localOffset: view.getUint32(p + 42, true),
    });
    p += 46 + nameLen + extraLen + commentLen;
  }
  return entries;
}

export const canInflate = () => typeof DecompressionStream !== 'undefined';

/** The uncompressed bytes of one ZIP entry. Throws when the entry is damaged. */
export async function readZipEntry(bytes, entry) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const at = entry.localOffset;
  if (at + 30 > bytes.length || view.getUint32(at, true) !== 0x04034b50) throw new Error('Damaged archive entry');
  const start = at + 30 + view.getUint16(at + 26, true) + view.getUint16(at + 28, true);
  const raw = bytes.subarray(start, start + entry.compressedSize);
  if (raw.length < entry.compressedSize) throw new Error('Archive entry is cut short');
  if (entry.method === 0) return raw;
  if (entry.method !== 8) throw new Error('Unsupported compression');
  if (!canInflate()) throw new Error('This browser cannot unpack Word files');
  const stream = new Blob([raw]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decodeEntities = (s) => s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (m, e) => {
  if (e[0] === '#') {
    const code = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
    return Number.isFinite(code) ? String.fromCodePoint(code) : m;
  }
  return ENTITIES[e.toLowerCase()] ?? m;
});

/** Plain text of word/document.xml: one line per paragraph, tabs and line breaks kept. */
export function documentXmlToText(xml) {
  const lines = [];
  for (const paragraph of xml.split(/<\/w:p>/)) {
    let line = '';
    const re = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:(?:br|cr)(?:\s[^>]*)?\/>/g;
    let m;
    while ((m = re.exec(paragraph))) {
      if (m[1] !== undefined) line += decodeEntities(m[1]);
      else line += m[0].startsWith('<w:tab') ? '\t' : '\n';
    }
    lines.push(line);
  }
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

/** The text of a DOCX file (for preview). Throws when it can't be read. */
export async function docxToText(data) {
  const bytes = data instanceof Uint8Array ? data : new Uint8Array(data);
  const entries = readZipDirectory(bytes);
  const entry = entries?.get('word/document.xml');
  if (!entry) throw new Error('No document text found');
  return documentXmlToText(new TextDecoder().decode(await readZipEntry(bytes, entry)));
}

// ---------- Validation ----------
/**
 * Check a chosen file and read it. Resolves to
 * { fileType: 'pdf' | 'docx', data: ArrayBuffer, warnings: string[] }
 * or throws ResumeFileError with a message for the user.
 */
export async function inspectResumeFile(file) {
  if (!file) throw new ResumeFileError('Choose a PDF or DOCX file.');
  const ext = extensionOf(file.name);
  if (ext === 'doc') throw new ResumeFileError('Old Word .doc files aren’t supported. Open it in Word, save it as .docx or PDF, and upload that.');
  if (ext !== 'pdf' && ext !== 'docx') {
    throw new ResumeFileError(`“${file.name}” isn’t a PDF or DOCX file. Only .pdf and .docx resumes can be uploaded.`);
  }
  if (file.size === 0) throw new ResumeFileError('This file is empty (0 bytes). Choose the saved resume file.');
  if (file.size > MAX_RESUME_BYTES) {
    throw new ResumeFileError(`This file is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_RESUME_BYTES)}; try exporting a smaller PDF (fewer or compressed images).`);
  }

  let data;
  try {
    data = await file.arrayBuffer();
  } catch {
    throw new ResumeFileError('The file couldn’t be read. It may have been moved or deleted; choose it again.');
  }
  const bytes = new Uint8Array(data);
  const warnings = [];

  if (ext === 'pdf') {
    if (!ascii(bytes, 0, 1024).includes('%PDF-')) {
      throw new ResumeFileError(startsWith(bytes, ZIP_SIGNATURE)
        ? 'This file is named .pdf but is a Word document. Rename it to .docx, or export it as a PDF.'
        : 'This file doesn’t look like a PDF. It may be damaged or renamed from another format.');
    }
    if (!ascii(bytes, bytes.length - 2048, bytes.length).includes('%%EOF')) {
      warnings.push('The PDF looks incomplete (no end marker). Check that the preview shows every page.');
    }
    return { fileType: 'pdf', data, warnings };
  }

  // DOCX
  if (startsWith(bytes, OLE_SIGNATURE)) {
    throw new ResumeFileError('This Word file is password-protected or saved in the old .doc format. Remove the password or save it as .docx, then upload it again.');
  }
  if (ascii(bytes, 0, 1024).includes('%PDF-')) {
    throw new ResumeFileError('This file is named .docx but is a PDF. Rename it to .pdf and upload it again.');
  }
  const entries = startsWith(bytes, ZIP_SIGNATURE) ? readZipDirectory(bytes) : null;
  if (!entries) throw new ResumeFileError('This DOCX file is damaged or incomplete and can’t be opened. Save it again from Word and retry.');
  const doc = entries.get('word/document.xml');
  if (!doc) throw new ResumeFileError('This file isn’t a Word document (it has no document text). Save your resume as .docx or PDF.');
  if (canInflate()) {
    try {
      await readZipEntry(bytes, doc);
    } catch {
      throw new ResumeFileError('This DOCX file is damaged and its text can’t be read. Save it again from Word and retry.');
    }
  }
  return { fileType: 'docx', data, warnings };
}
