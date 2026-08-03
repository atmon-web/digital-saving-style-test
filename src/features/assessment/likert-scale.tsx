'use client';

import { useRef } from 'react';

import type { AnswerValue, Locale } from '@/src/domain/types';

const LABELS = {
  'zh-CN': ['完全不像我', '不太像我', '有点像也有点不像', '比较像我', '非常像我'],
  'en-GB': ['Not at all like me', 'Not much like me', 'Somewhere in between', 'Quite like me', 'Very much like me'],
} as const;

const VALUES = [1, 2, 3, 4, 5] as const satisfies readonly AnswerValue[];

export interface LikertScaleProps {
  questionId: string;
  question: string;
  locale: Locale;
  value?: AnswerValue;
  onChange: (value: AnswerValue) => void;
}

export function LikertScale({ questionId, question, locale, value, onChange }: LikertScaleProps) {
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  function moveValue(event: React.KeyboardEvent<HTMLInputElement>, current: AnswerValue): void {
    const direction = event.key === 'ArrowRight' || event.key === 'ArrowDown'
      ? 1
      : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
        ? -1
        : 0;
    if (direction === 0) return;

    event.preventDefault();
    const next = Math.max(1, Math.min(5, current + direction)) as AnswerValue;
    onChange(next);
    inputRefs.current[next - 1]?.focus();
  }

  return (
    <fieldset className="space-y-5">
      <legend className="text-balance text-2xl font-bold leading-snug sm:text-3xl">{question}</legend>
      <div className="grid gap-3 sm:grid-cols-5">
        {VALUES.map((answerValue, index) => (
          <label
            key={answerValue}
            htmlFor={`answer-${questionId}-${answerValue}`}
            className="group flex min-h-16 cursor-pointer items-center gap-3 rounded-[var(--radius-sm)] border-2 border-[var(--ink)] bg-[var(--surface)] px-4 py-3 transition-[transform,background-color] has-[:checked]:-translate-y-1 has-[:checked]:bg-[var(--soft-yellow)] sm:min-h-28 sm:flex-col sm:justify-center sm:text-center"
          >
            <input
              ref={(node) => { inputRefs.current[index] = node; }}
              id={`answer-${questionId}-${answerValue}`}
              type="radio"
              name={`answer-${questionId}`}
              value={answerValue}
              checked={value === answerValue}
              onChange={() => onChange(answerValue)}
              onKeyDown={(event) => moveValue(event, answerValue)}
              className="h-5 min-h-0 w-5 shrink-0 accent-[var(--ink)]"
            />
            <span className="text-sm font-semibold leading-tight">{LABELS[locale][index]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
