import { useMemo, useState } from 'react';
import PageHeader from '../components/ui/PageHeader.jsx';
import Button from '../components/ui/Button.jsx';
import EmptyState from '../components/ui/EmptyState.jsx';
import SearchInput from '../components/ui/SearchInput.jsx';
import Tag from '../components/ui/Tag.jsx';
import { inputClass } from '../components/ui/FormField.jsx';
import { BookIcon, EditIcon, PlusIcon, SearchIcon, TrashIcon } from '../components/Icons.jsx';
import QuestionDialog from '../components/interviews/QuestionDialog.jsx';
import { CONFIDENCE_BY_ID, CONFIDENCE_LEVELS, QUESTION_SORTS, categoryCounts, createQuestion, filterQuestions, updateQuestion } from '../services/questionModel.js';
import { roundTitle } from '../services/interviewModel.js';
import { formatDay } from '../utils.js';

const selectClass = `${inputClass()} !h-9 !py-1.5 sm:w-auto`;

function QuestionCard({ q, onEdit, onDelete, onConfidence }) {
  const c = CONFIDENCE_BY_ID[q.confidence];
  return (
    <li className="px-4 py-3">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-start">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <Tag>{q.category}</Tag>
            <Tag tone={c.tone}>{c.label}</Tag>
            {q.tags.map((t) => <Tag key={t} tone="accent">{t}</Tag>)}
          </div>
          <p className="mt-1.5 text-sm font-semibold whitespace-pre-line text-slate-900 dark:text-slate-100">{q.question}</p>
          {q.answer ? (
            <details className="mt-1">
              <summary className="cursor-pointer text-xs font-medium text-brand-700 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 dark:text-brand-300">Show answer</summary>
              <p className="mt-1 rounded-md bg-slate-50 px-3 py-2 text-sm whitespace-pre-line text-slate-700 dark:bg-slate-800/60 dark:text-slate-300">{q.answer}</p>
            </details>
          ) : <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">No answer written yet.</p>}
          {q.source && <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">Asked at {q.source}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <label htmlFor={`conf-${q.id}`} className="sr-only">Confidence for this question</label>
          <select id={`conf-${q.id}`} value={q.confidence} onChange={(e) => onConfidence(q, e.target.value)} className={`${inputClass()} !h-8 !w-auto !py-0.5 text-xs`}>
            {CONFIDENCE_LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
          <Button size="sm" variant="ghost" onClick={() => onEdit(q)} aria-label={`Edit question: ${q.question.slice(0, 60)}`} title="Edit"><EditIcon /></Button>
          <Button size="sm" variant="ghost" onClick={() => onDelete(q)} aria-label={`Delete question: ${q.question.slice(0, 60)}`} title="Delete" className="hover:!text-rose-600"><TrashIcon /></Button>
        </div>
      </div>
    </li>
  );
}

/** "Topics to improve" written on interview rounds, newest first. */
function TopicsToImprove({ jobs, onOpenRound }) {
  const items = useMemo(() => {
    const out = [];
    for (const job of jobs) for (const r of job.interviews || []) if (r.prep?.topics) out.push({ job, r });
    return out.sort((a, b) => (b.r.date || '').localeCompare(a.r.date || ''));
  }, [jobs]);
  if (!items.length) return null;
  return (
    <details open className="rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <summary className="cursor-pointer px-4 py-2.5 text-sm font-semibold text-slate-800 dark:text-slate-100">Topics to improve from your interviews ({items.length})</summary>
      <ul className="divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
        {items.map(({ job, r }) => (
          <li key={r.id} className="flex flex-col gap-1 px-4 py-2.5 sm:flex-row sm:items-start sm:gap-4">
            <div className="min-w-0 flex-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">{job.company} – {roundTitle(r)}{r.date ? `, ${formatDay(r.date)}` : ''}</p>
              <p className="text-sm whitespace-pre-line text-slate-800 dark:text-slate-200">{r.prep.topics}</p>
            </div>
            <Button size="sm" variant="ghost" onClick={() => onOpenRound({ jobId: job.id, roundId: r.id, tab: 'prep' })}>Open notes</Button>
          </li>
        ))}
      </ul>
    </details>
  );
}

/** Interview Preparation: the personal question bank, by category. */
export default function PrepPage({ questions, status, jobs, onSave, onRemove, requestConfirm, notify, onOpenRound }) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('');
  const [confidence, setConfidence] = useState('');
  const [sort, setSort] = useState('recent');
  const [editing, setEditing] = useState(null); // { question?, category? }
  const counts = useMemo(() => categoryCounts(questions), [questions]);
  const visible = useMemo(() => filterQuestions(questions, { query, category, confidence, sort }), [questions, query, category, confidence, sort]);
  const filtered = Boolean(query.trim() || category || confidence);
  const practise = questions.filter((q) => q.confidence === 'new').length;

  const save = async (form) => {
    const q = editing.question ? updateQuestion(editing.question, form) : createQuestion(form);
    const ok = await onSave(q);
    if (ok) notify(editing.question ? 'Question saved' : `Question added to ${q.category}`);
    return ok;
  };
  const setLevel = async (q, level) => {
    if (await onSave(updateQuestion(q, { confidence: level }))) notify(`Marked ${CONFIDENCE_BY_ID[level].label}`);
  };
  const askDelete = (q) => requestConfirm({
    title: 'Delete this question?',
    message: `“${q.question.length > 120 ? `${q.question.slice(0, 120)}…` : q.question}” and its answer will be removed from your question bank. Questions recorded on an interview round are not affected.`,
    confirmLabel: 'Delete',
    tone: 'danger',
    onConfirm: async () => {
      requestConfirm(null);
      if (await onRemove(q.id)) notify('Question deleted');
    },
  });

  const chip = (value, label, n) => (
    <button key={value || 'all'} type="button" onClick={() => setCategory(value)} aria-pressed={category === value}
      className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500
        ${category === value ? 'border-brand-500 bg-brand-50 text-brand-700 dark:bg-brand-500/15 dark:text-brand-200' : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'}`}>
      {label}<span className="tabular-nums opacity-70">{n}</span>
    </button>
  );

  return (
    <>
      <PageHeader
        title="Interview Preparation"
        description={questions.length ? `${questions.length} question${questions.length === 1 ? '' : 's'} in your bank${practise ? `, ${practise} to practise` : ''}.` : 'Build your own bank of interview questions and answers.'}
        actions={<Button variant="primary" icon={<PlusIcon />} onClick={() => setEditing({ category: category || undefined })}>Add question</Button>}
      >
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5" role="group" aria-label="Category">
            {chip('', 'All', questions.length)}
            {counts.map((c) => chip(c.name, c.name, c.count))}
          </div>
          {questions.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <SearchInput value={query} onChange={setQuery} placeholder="Search questions, answers, tags…" label="Search questions" className="w-full sm:w-72" />
              <select aria-label="Confidence" value={confidence} onChange={(e) => setConfidence(e.target.value)} className={selectClass}>
                <option value="">Any confidence</option>
                {CONFIDENCE_LEVELS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
              <select aria-label="Sort questions" value={sort} onChange={(e) => setSort(e.target.value)} className={selectClass}>
                {QUESTION_SORTS.map((s) => <option key={s.id} value={s.id}>Sort: {s.label}</option>)}
              </select>
              {filtered && <Button size="sm" variant="ghost" onClick={() => { setQuery(''); setCategory(''); setConfidence(''); }}>Clear filters</Button>}
            </div>
          )}
        </div>
      </PageHeader>
      <div className="thin-scroll min-h-0 flex-1 overflow-y-auto p-4 sm:p-6">
        <div className="mx-auto max-w-4xl space-y-5">
          <TopicsToImprove jobs={jobs} onOpenRound={onOpenRound} />
          {status === 'loading' && <p className="text-sm text-slate-500 dark:text-slate-400">Loading your questions…</p>}
          {status === 'error' && <p role="alert" className="rounded-lg border border-rose-300 bg-rose-50 p-4 text-sm text-rose-900 dark:border-rose-500/40 dark:bg-rose-500/10 dark:text-rose-200">Your questions couldn’t be loaded. Reload the page to try again; nothing has been changed.</p>}
          {status === 'ready' && questions.length === 0 && (
            <EmptyState icon={<BookIcon width={20} height={20} />} title="Your question bank is empty" action={<Button variant="primary" icon={<PlusIcon />} onClick={() => setEditing({})}>Add question</Button>}>
              Add questions by topic (Manual Testing, Selenium, Playwright, API Testing, Java, JavaScript / TypeScript, SQL, AI Testing or your own), or save the ones you were asked from an interview round’s notes.
            </EmptyState>
          )}
          {status === 'ready' && questions.length > 0 && (visible.length === 0 ? (
            <EmptyState icon={<SearchIcon width={20} height={20} />} title={filtered && !query.trim() && category && !confidence ? `No ${category} questions yet` : 'No matching questions'}
              action={category && !query.trim() && !confidence ? <Button icon={<PlusIcon />} onClick={() => setEditing({ category })}>Add a {category} question</Button> : undefined}>
              {query.trim() ? 'Try another search or clear the filters.' : ''}
            </EmptyState>
          ) : (
            <ul aria-label="Questions" className="divide-y divide-slate-100 overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-900">
              {visible.map((q) => <QuestionCard key={q.id} q={q} onEdit={(x) => setEditing({ question: x })} onDelete={askDelete} onConfidence={setLevel} />)}
            </ul>
          ))}
        </div>
      </div>
      <QuestionDialog target={editing} questions={questions} onSave={save} onClose={() => setEditing(null)} />
    </>
  );
}
