/**
 * The plain text of a stored resume version, for the Job Match Analyzer.
 * Read from this browser's IndexedDB and parsed here; nothing is uploaded.
 * A version's file never changes, so its text is kept in memory for the
 * session (not stored).
 */
import { getResumeFile } from '../db.js';
import { docxToText } from './resumeFiles.js';
import { PdfTextError, pdfToText } from './pdfText.js';

export class ResumeTextError extends Error {
  constructor(message) {
    super(message);
    this.name = 'ResumeTextError';
  }
}

const MIN_LETTERS = 40;
const cache = new Map(); // resume id -> text

export async function resumeText(resume) {
  if (cache.has(resume.id)) return cache.get(resume.id);
  const file = await getResumeFile(resume.id);
  if (!file?.data) throw new ResumeTextError(`The file of ${resume.fileName} is missing from this browser. Upload it again in My Resumes.`);
  let text;
  try {
    text = resume.fileType === 'docx' ? await docxToText(file.data) : await pdfToText(file.data);
  } catch (e) {
    if (e instanceof PdfTextError) throw new ResumeTextError(e.message);
    throw new ResumeTextError(resume.fileType === 'docx'
      ? `The text of ${resume.fileName} couldn’t be read. The file may be damaged; open it in Word, save it again as .docx, and upload the new copy.`
      : `The text of ${resume.fileName} couldn’t be read. Export the PDF again from your editor, or upload the DOCX version.`);
  }
  if ((text.match(/\p{L}/gu) || []).length < MIN_LETTERS) {
    throw new ResumeTextError(`${resume.fileName} has almost no readable text, so it can’t be compared. If it’s a scanned image, upload the DOCX version or a text-based PDF.`);
  }
  cache.set(resume.id, text);
  return text;
}
