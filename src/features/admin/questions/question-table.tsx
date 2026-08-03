'use client';

import { useMemo, useState } from 'react';

import { resolveText } from '@/src/lib/i18n';
import type { FollowUpQuestion, Locale, Question } from '@/src/domain/types';

import { saveQuestionDraft, type QuestionActionState } from './actions';
import { FollowUpEditor } from './follow-up-editor';
import { validateQuestionDraft, validateQuestionPublication } from './validation';

export type QuestionAction = (
  previous: QuestionActionState | null,
  formData: FormData,
) => Promise<QuestionActionState>;

export function AssessmentQuestionPreview({ locale, question }: { locale: Locale; question: Question }) {
  return (
    <section aria-label="Question preview" className="space-y-4 rounded-[var(--radius-md)] border-2 border-[var(--ink)] bg-white/50 p-5">
      <p className="text-lg font-semibold">{resolveText(question.text, locale)}</p>
      <fieldset className="flex flex-wrap justify-between gap-2">
        <legend className="sr-only">Response</legend>
        {[1, 2, 3, 4, 5].map((value) => (
          <label className="grid min-h-11 min-w-11 place-items-center rounded-full border-2 border-[var(--ink)]" key={value}>
            <input className="sr-only" name="preview-answer" type="radio" value={value} />
            {value}
          </label>
        ))}
      </fieldset>
    </section>
  );
}

function validationMessage(result: ReturnType<typeof validateQuestionDraft>): string | null {
  return result.success ? null : result.error.issues[0]?.message ?? 'Review the question draft.';
}

export function QuestionTable({
  draftVersion,
  followUps: initialFollowUps,
  questions: initialQuestions,
  saveAction = saveQuestionDraft,
}: {
  draftVersion: string;
  followUps: FollowUpQuestion[];
  questions: Question[];
  saveAction?: QuestionAction;
}) {
  const [version, setVersion] = useState(draftVersion);
  const [questions, setQuestions] = useState(() => initialQuestions.map((question) => ({
    ...question,
    version: draftVersion,
  })));
  const [followUps, setFollowUps] = useState(() => initialFollowUps.map((followUp) => ({
    ...followUp,
    version: draftVersion,
  })));
  const [previewLocale, setPreviewLocale] = useState<Locale>('zh-CN');
  const [previewId, setPreviewId] = useState(questions[0]?.id);
  const [pending, setPending] = useState(false);
  const [state, setState] = useState<QuestionActionState | null>(null);
  const candidate = useMemo(() => ({
    questionVersion: version,
    questions: questions.map((question) => ({ ...question, version })),
    followUps: followUps.map((followUp) => ({ ...followUp, version })),
  }), [followUps, questions, version]);
  const problem = validationMessage(validateQuestionDraft(candidate));
  const publication = validateQuestionPublication(candidate);
  const publicationMessage = publication.success
    ? 'Ready to publish: all result-safe question and follow-up requirements are met.'
    : `Not ready to publish: ${publication.error.issues[0]?.message ?? 'Review this draft.'}`;
  const preview = questions.find((question) => question.id === previewId) ?? questions[0];

  function updateQuestion(index: number, update: Partial<Question>) {
    setQuestions((current) => current.map((question, candidate) => (
      candidate === index ? { ...question, ...update } : question
    )));
  }

  function move(index: number, offset: -1 | 1) {
    const target = index + offset;
    if (target < 0 || target >= questions.length) return;
    setQuestions((current) => {
      const reordered = [...current];
      [reordered[index], reordered[target]] = [reordered[target], reordered[index]];
      return reordered.map((question, order) => ({ ...question, order: order + 1 }));
    });
  }

  async function submit() {
    if (problem || pending) return;
    const formData = new FormData();
    formData.set('questionVersion', version);
    formData.set('questions', JSON.stringify(questions.map((question) => ({ ...question, version }))));
    formData.set('followUps', JSON.stringify(followUps.map((followUp) => ({ ...followUp, version }))));
    setPending(true);
    try {
      setState(await saveAction(state, formData));
    } catch {
      setState({ status: 'error', message: 'An unexpected error occurred. Your draft remains in the editor.' });
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-8">
      <header>
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-[var(--ink-muted)]">Question draft</p>
        <h1 className="mt-2 text-3xl font-bold">Core assessment content</h1>
        <label className="mt-3 grid max-w-sm gap-2 text-sm font-semibold">
          Draft version
          <input aria-label="Question draft version" onChange={(event) => setVersion(event.target.value)} value={version} />
        </label>
      </header>

      {problem ? <p className="rounded-[var(--radius-sm)] bg-[var(--soft-yellow)] p-4 font-semibold" role="alert">{problem}</p> : null}
      <p
        aria-label="Publication readiness"
        className="rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-white/50 p-4 font-semibold"
        role="status"
      >
        {publicationMessage}
      </p>
      {state ? <p role={state.status === 'success' ? 'status' : 'alert'}>{state.message}</p> : null}

      <section className="space-y-4" aria-labelledby="questions-title">
        <h2 className="text-2xl font-bold" id="questions-title">Questions</h2>
        {questions.map((question, index) => (
          <fieldset
            aria-label={`Question ${question.id}`}
            className="grid gap-4 rounded-[var(--radius-md)] border-2 border-[var(--ink)] bg-[var(--surface)] p-5 lg:grid-cols-[7rem_1fr_1fr]"
            key={question.id}
          >
            <legend className="px-2 font-bold">{question.id}</legend>
            <div className="space-y-3 text-sm">
              <p><span className="font-semibold">Dimension:</span> {question.dimension}</p>
              <p><span className="font-semibold">Scoring:</span> {question.scoringDirection}</p>
              <label className="flex items-center gap-2 font-semibold">
                <input
                  aria-label={`Enable ${question.id}`}
                  checked={question.active}
                  onChange={(event) => updateQuestion(index, { active: event.target.checked })}
                  type="checkbox"
                />
                Enabled
              </label>
              <div className="flex gap-2">
                <button aria-label={`Move ${question.id} up`} disabled={index === 0} onClick={() => move(index, -1)} type="button">↑</button>
                <button aria-label={`Move ${question.id} down`} disabled={index === questions.length - 1} onClick={() => move(index, 1)} type="button">↓</button>
                <button onClick={() => setPreviewId(question.id)} type="button">Preview</button>
              </div>
            </div>
            {([['zhCN', 'Chinese'], ['enGB', 'English']] as const).map(([locale, language]) => (
              <label className="grid gap-2 text-sm font-semibold" key={locale}>
                {language} text
                <textarea
                  aria-label={`${question.id} ${language} text`}
                  className="min-h-28 rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-white p-3"
                  maxLength={1_000}
                  onChange={(event) => updateQuestion(index, {
                    text: { ...question.text, [locale]: event.target.value },
                  })}
                  required
                  value={question.text[locale]}
                />
              </label>
            ))}
          </fieldset>
        ))}
      </section>

      <FollowUpEditor followUps={followUps} onChange={setFollowUps} />

      {preview ? (
        <section className="space-y-3" aria-labelledby="preview-title">
          <div className="flex items-center justify-between">
            <h2 className="text-2xl font-bold" id="preview-title">Public-style preview</h2>
            <select aria-label="Preview language" onChange={(event) => setPreviewLocale(event.target.value as Locale)} value={previewLocale}>
              <option value="zh-CN">Chinese</option><option value="en-GB">English</option>
            </select>
          </div>
          <AssessmentQuestionPreview locale={previewLocale} question={preview} />
        </section>
      ) : null}

      <button
        className="rounded-full border-2 border-[var(--ink)] bg-[var(--ink)] px-6 py-3 font-bold text-white disabled:opacity-50"
        disabled={Boolean(problem) || pending}
        onClick={() => void submit()}
        type="button"
      >
        {pending ? 'Saving…' : 'Save question draft'}
      </button>
    </div>
  );
}
