import { describe, expect, it } from 'vitest';

import { seedContent } from '@/src/content/seed';
import {
  InvalidQuestionSetError,
  InvalidRandomValueError,
  generateQuestionOrder,
} from '@/src/domain/question-order';
import type { Dimension, Question } from '@/src/domain/types';

const DIMENSIONS = [
  'collection',
  'organization',
  'retention',
  'revisiting',
] as const satisfies readonly Dimension[];

function mulberry32(seed: number): () => number {
  return () => {
    let value = seed += 0x6d2b79f5;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

describe('question order generation', () => {
  it('preserves all active ids and prevents three consecutive dimensions', () => {
    const activeQuestions = seedContent.questions.filter((question) => question.active);
    const byId = Object.fromEntries(activeQuestions.map((question) => [question.id, question]));

    const order = generateQuestionOrder(seedContent.questions, mulberry32(42));

    expect(order).toHaveLength(24);
    expect(new Set(order).size).toBe(24);
    expect(new Set(order)).toEqual(new Set(activeQuestions.map((question) => question.id)));
    for (let index = 2; index < order.length; index += 1) {
      const dimensions = order
        .slice(index - 2, index + 1)
        .map((id) => byId[id].dimension);
      expect(new Set(dimensions).size).toBeGreaterThan(1);
    }
  });

  it('is deterministic for equivalent injected random sources', () => {
    expect(generateQuestionOrder(seedContent.questions, mulberry32(42))).toEqual(
      generateQuestionOrder(seedContent.questions, mulberry32(42)),
    );
  });

  it.each([
    { name: 'one', value: 1 },
    { name: 'NaN', value: Number.NaN },
    { name: 'a negative number', value: -0.01 },
    { name: 'positive infinity', value: Number.POSITIVE_INFINITY },
  ])('rejects $name from an injected random source', ({ value }) => {
    expect(() => generateQuestionOrder(seedContent.questions, () => value))
      .toThrow(InvalidRandomValueError);
  });

  it('rejects duplicate active ids even when dimension counts are valid', () => {
    const duplicateActiveIds = seedContent.questions.map((question) =>
      question.id === 'q5' ? { ...question, id: 'q1' as const } : question,
    );

    expect(() => generateQuestionOrder(duplicateActiveIds, mulberry32(42)))
      .toThrow(InvalidQuestionSetError);
  });

  it('uses a deterministic round-robin fallback when random attempts fail', () => {
    const dimensionGroupedQuestions = DIMENSIONS.flatMap((dimension) =>
      seedContent.questions.filter((question) => question.dimension === dimension),
    );
    const expectedFallback = [
      'q1', 'q3', 'q4', 'q2',
      'q5', 'q7', 'q8', 'q6',
      'q9', 'q11', 'q12', 'q10',
      'q13', 'q15', 'q16', 'q14',
      'q17', 'q19', 'q20', 'q18',
      'q21', 'q23', 'q24', 'q22',
    ];

    const order = generateQuestionOrder(dimensionGroupedQuestions, () => 0);

    expect(order).toEqual(expectedFallback);
    expect(order).toEqual(generateQuestionOrder(dimensionGroupedQuestions, () => 0));
  });

  it.each([
    {
      name: 'fewer than six active questions in a dimension',
      questions: seedContent.questions.map((question) =>
        question.id === 'q1' ? { ...question, active: false } : question,
      ),
    },
    {
      name: 'more than six active questions in a dimension',
      questions: [
        ...seedContent.questions,
        { ...seedContent.questions[0], id: 'q25', order: 25 },
      ] satisfies Question[],
    },
  ])('rejects $name', ({ questions }) => {
    expect(() => generateQuestionOrder(questions, mulberry32(42)))
      .toThrow(InvalidQuestionSetError);
  });
});
