import { useMemo, useState } from 'react';
import Modal from '../Modal.jsx';
import Button from '../ui/Button.jsx';
import { FormField, errorProps, inputClass } from '../ui/FormField.jsx';
import {
  ANSWER_MAX, CATEGORY_MAX, CONFIDENCE_LEVELS, QUESTION_CATEGORIES, QUESTION_MAX, canonicalCategory, findDuplicateQuestion, validateQuestion,
} from '../../services/questionModel.js';

const NEW_CATEGORY = '__new__';

/** Add or edit a question in the bank. `question` null adds one (optionally in `category`). */
export default function QuestionDialog({ target, ...rest }) {
  return target ? <QuestionForm key={target.question?.id ?? `new-${target.category ?? ''}`} question={target.question} category={target.category} {...rest} /> : null;
}

function QuestionForm({ question, category, questions, onSave, onClose }) {
  const customCategories = useMemo(() => [...new Set(questions.map((q) => q.category))].filter((c) => !QUESTION_CATEGORIES.includes(c)).sort(), [questions]);
  const allCategories = [...QUESTION_CATEGORIES, ...customCategories];
  const start = question
    ? { category: question.category, question: question.question, answer: question.answer, tags: question.tags.join(', '), confidence: question.confidence }
    : { category: category || QUESTION_CATEGORIES[0], question: '', answer: '', tags: '', confidence: 'new' };
  const [form, setForm] = useState(start);
  const [newCategory, setNewCategory] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [busy, setBusy] = useState(false);

  const errors = {};
  if (submitted) {
    Object.assign(errors, validateQuestion(form));
    const dup = findDuplicateQuestion(questions, form, question?.id ?? null);
    if (!errors.question && dup) errors.question = `This question is already in ${dup.category}. Edit that one instead.`;
  }
  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setSubmitted(true);
    const errs = validateQuestion(form);
    if (!errs.question && findDuplicateQuestion(questions, form, question?.id ?? null)) errs.question = true;
    if (Object.keys(errs).length) {
      document.getElementById(errs.category ? (newCategory ? 'qb-newCategory' : 'qb-category') : `qb-${Object.keys(errs)[0]}`)?.focus();
      return;
    }
    setBusy(true);
    const ok = await onSave({ ...form, category: canonicalCategory(form.category) });
    setBusy(false);
    if (ok) onClose();
  };

  return (
    <Modal open onClose={onClose} labelledBy="qb-title" size="max-w-xl">
      <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
        <div className="shrink-0 border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h2 id="qb-title" className="text-base font-semibold">{question ? 'Edit question' : 'Add question'}</h2>
          {question?.source && <p className="text-xs text-slate-500 dark:text-slate-400">From {question.source}</p>}
        </div>
        <div className="thin-scroll grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto px-5 py-5 sm:grid-cols-2">
          <FormField label="Category" htmlFor={newCategory ? 'qb-newCategory' : 'qb-category'} required error={errors.category}>
            {newCategory ? (
              <div className="flex gap-2">
                <input id="qb-newCategory" autoFocus value={form.category} maxLength={CATEGORY_MAX} onChange={set('category')} className={inputClass(errors.category)} placeholder="e.g. Performance Testing" {...errorProps('qb-newCategory', errors.category)} />
                <Button size="sm" variant="ghost" onClick={() => { setNewCategory(false); setForm((f) => ({ ...f, category: QUESTION_CATEGORIES[0] })); }}>List</Button>
              </div>
            ) : (
              <select id="qb-category" value={form.category} onChange={(e) => {
                if (e.target.value === NEW_CATEGORY) { setNewCategory(true); setForm((f) => ({ ...f, category: '' })); } else set('category')(e);
              }} className={inputClass(errors.category)}>
                {allCategories.map((c) => <option key={c} value={c}>{c}</option>)}
                <option value={NEW_CATEGORY}>New category…</option>
              </select>
            )}
          </FormField>
          <FormField label="Confidence" htmlFor="qb-confidence">
            <select id="qb-confidence" value={form.confidence} onChange={set('confidence')} className={inputClass()}>
              {CONFIDENCE_LEVELS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </FormField>
          <FormField label="Question" htmlFor="qb-question" required error={errors.question} className="sm:col-span-2">
            <textarea id="qb-question" autoFocus={!newCategory} rows={2} value={form.question} maxLength={QUESTION_MAX} onChange={set('question')} className={`${inputClass(errors.question)} resize-y`} placeholder="e.g. What is the difference between page.locator and page.$?" {...errorProps('qb-question', errors.question)} />
          </FormField>
          <FormField label="Answer" htmlFor="qb-answer" error={errors.answer} className="sm:col-span-2" hint="Your model answer, in your own words.">
            <textarea id="qb-answer" rows={6} value={form.answer} maxLength={ANSWER_MAX} onChange={set('answer')} className={`${inputClass(errors.answer)} resize-y`} {...errorProps('qb-answer', errors.answer)} />
          </FormField>
          <FormField label="Tags" htmlFor="qb-tags" error={errors.tags} className="sm:col-span-2" hint="Separate with commas, e.g. locators, waits.">
            <input id="qb-tags" value={form.tags} onChange={set('tags')} className={inputClass(errors.tags)} {...errorProps('qb-tags', errors.tags)} />
          </FormField>
        </div>
        <div className="flex shrink-0 justify-end gap-2 border-t border-slate-200 px-5 py-3 dark:border-slate-800">
          <Button onClick={onClose}>Cancel</Button>
          <Button type="submit" variant="primary" disabled={busy}>{question ? 'Save question' : 'Add question'}</Button>
        </div>
      </form>
    </Modal>
  );
}
