import { useEffect, useState } from 'react';
import Modal from '../Modal.jsx';
import Button from '../ui/Button.jsx';
import { AlertIcon, CloseIcon, DownloadIcon } from '../Icons.jsx';
import { docxToText, formatBytes } from '../../services/resumeFiles.js';
import { resumeLabel } from '../../services/resumeModel.js';
import { loadResumeBlob } from './resumeFile.js';

/**
 * Preview a stored resume. PDFs open in the browser's own PDF viewer; DOCX
 * files show their text (formatting is not reproduced). Nothing leaves the
 * browser: the file is read from IndexedDB into a temporary local URL.
 */
export default function ResumePreviewDialog({ resume, onDownload, onClose }) {
  return resume ? <Preview key={resume.id} resume={resume} onDownload={onDownload} onClose={onClose} /> : null;
}

function Preview({ resume, onDownload, onClose }) {
  const [state, setState] = useState({ status: 'loading' }); // loading | pdf | text | error

  useEffect(() => {
    let cancelled = false;
    let url = '';
    (async () => {
      try {
        const blob = await loadResumeBlob(resume);
        if (cancelled) return;
        if (resume.fileType === 'pdf') {
          url = URL.createObjectURL(blob);
          setState({ status: 'pdf', url });
        } else {
          const text = await docxToText(await blob.arrayBuffer());
          if (!cancelled) setState(text ? { status: 'text', text } : { status: 'error', message: 'This Word file has no text to preview (it may contain only images). Download it to open it in Word.' });
        }
      } catch (e) {
        if (!cancelled) {
          setState({
            status: 'error',
            message: e?.name === 'MissingFileError'
              ? e.message
              : 'A preview isn’t available for this file in this browser. Download it to open it in Word or a PDF reader.',
          });
        }
      }
    })();
    return () => {
      cancelled = true;
      if (url) URL.revokeObjectURL(url);
    };
    // Re-open only for a different file, not when the list is re-read from the database.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resume.id]);

  return (
    <Modal open onClose={onClose} labelledBy="resume-preview-title" size="max-w-4xl">
      <div className="flex shrink-0 items-center gap-3 border-b border-slate-200 px-5 py-3 dark:border-slate-800">
        <div className="min-w-0 flex-1">
          <h2 id="resume-preview-title" className="truncate text-base font-semibold">{resumeLabel(resume)}</h2>
          <p className="truncate text-xs text-slate-500 dark:text-slate-400">{resume.fileName} · {formatBytes(resume.fileSize)}</p>
        </div>
        <Button size="sm" icon={<DownloadIcon width={14} height={14} />} onClick={() => onDownload(resume)}>Download</Button>
        <button type="button" onClick={onClose} className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:hover:bg-slate-800" aria-label="Close preview">
          <CloseIcon />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-hidden bg-slate-100 dark:bg-slate-950">
        {state.status === 'loading' && <p className="p-6 text-sm text-slate-500 dark:text-slate-400">Opening the file…</p>}
        {state.status === 'pdf' && (
          <iframe title={`Preview of ${resume.fileName}`} src={state.url} className="h-[75vh] w-full border-0 bg-white" />
        )}
        {state.status === 'text' && (
          <div className="thin-scroll h-[75vh] overflow-y-auto p-4 sm:p-6">
            <p className="mb-3 text-xs text-slate-500 dark:text-slate-400">Text preview: fonts, layout and images are not shown. Download the file to see it as formatted.</p>
            <article className="mx-auto max-w-3xl rounded-lg bg-white p-6 text-sm leading-relaxed whitespace-pre-wrap text-slate-800 shadow-sm dark:bg-slate-900 dark:text-slate-200">{state.text}</article>
          </div>
        )}
        {state.status === 'error' && (
          <div role="alert" className="m-6 flex items-start gap-2 rounded-lg border border-amber-300 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-200">
            <AlertIcon className="mt-0.5 shrink-0" />
            <p>{state.message}</p>
          </div>
        )}
      </div>
    </Modal>
  );
}
