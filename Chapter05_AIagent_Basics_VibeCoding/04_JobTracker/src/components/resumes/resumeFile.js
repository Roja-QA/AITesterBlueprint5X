import { getResumeFile } from '../../db.js';
import { RESUME_FILE_TYPES } from '../../services/resumeFiles.js';

export class MissingFileError extends Error {
  constructor() {
    super('The file for this resume is missing from browser storage (it may have been cleared). Delete this version and upload the file again.');
    this.name = 'MissingFileError';
  }
}

/** The stored file as a Blob of the right type. */
export async function loadResumeBlob(resume) {
  const file = await getResumeFile(resume.id);
  if (!file?.data || !file.data.byteLength) throw new MissingFileError();
  return new Blob([file.data], { type: file.type || RESUME_FILE_TYPES[resume.fileType].mime });
}

/** Save the original file to the user's computer under its original name. */
export async function downloadResume(resume) {
  const blob = await loadResumeBlob(resume);
  const url = URL.createObjectURL(blob);
  const fallback = `${resume.name} v${resume.version}.${resume.fileType}`;
  const a = Object.assign(document.createElement('a'), { href: url, download: resume.fileName || fallback });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
