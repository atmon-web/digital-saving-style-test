import { describe, expect, it } from 'vitest';

import { questions } from '@/src/content/seed/questions';
import { RESULT_CODES } from '@/src/domain/profile-mapping';
import {
  IncompleteAssessmentError,
  calculateDimensionAverages,
  calculateTestResult,
  classifyAverage,
  convertScore,
  generateResultCode,
  getNeighbourCode,
  resolveDimension,
  toPercentage,
  type AssessmentAnswers,
} from '@/src/domain/scoring';
import type { AnswerValue, Dimension, Side } from '@/src/domain/types';

const completeAnswers = {
  q1: 5, q2: 5, q3: 5, q4: 4,
  q5: 2, q6: 2, q7: 1, q8: 2,
  q9: 3, q10: 3, q11: 4, q12: 4,
  q13: 4, q14: 4, q15: 2, q16: 2,
  q17: 1, q18: 1, q19: 3, q20: 4,
  q21: 5, q22: 5, q23: 3, q24: 2,
} satisfies AssessmentAnswers;

describe('score conversion and dimension averages', () => {
  it('converts forward and reverse-scored answers', () => {
    expect(convertScore(5, 'reverse')).toBe(1);
    expect(convertScore(2, 'forward')).toBe(2);
  });

  it('averages exactly the six active questions in each dimension', () => {
    const averages = calculateDimensionAverages(questions, completeAnswers);

    expect(averages.collection).toBeCloseTo(10 / 3);
    expect(averages.organization).toBe(2);
    expect(averages.retention).toBe(4);
    expect(averages.revisiting).toBeCloseTo(8 / 3);
  });

  it('rejects a question set without six active questions per dimension', () => {
    const fiveCollectionQuestions = questions.map((question) =>
      question.id === 'q1' ? { ...question, active: false } : question,
    );

    expect(() => calculateDimensionAverages(fiveCollectionQuestions, completeAnswers))
      .toThrow(IncompleteAssessmentError);
  });

  it('throws a typed error when an active core answer is absent', () => {
    const incompleteAnswers: AssessmentAnswers = { ...completeAnswers };
    delete incompleteAnswers.q24;

    expect(() => calculateDimensionAverages(questions, incompleteAnswers))
      .toThrow(IncompleteAssessmentError);
  });
});

describe('classification and follow-up resolution', () => {
  it('uses the specified inclusive threshold boundaries', () => {
    expect(classifyAverage(2.79)).toEqual({ side: 'A', needsFollowUp: false });
    expect(classifyAverage(2.80)).toEqual({ side: null, needsFollowUp: true });
    expect(classifyAverage(3.20)).toEqual({ side: null, needsFollowUp: true });
    expect(classifyAverage(3.21)).toEqual({ side: 'B', needsFollowUp: false });
  });

  it('uses injected published thresholds instead of the v1 defaults', () => {
    const publishedThresholds = { lowerThreshold: 2.5, upperThreshold: 2.9 };

    expect(classifyAverage(3, publishedThresholds)).toEqual({
      side: 'B',
      needsFollowUp: false,
    });
    expect(resolveDimension(3, undefined, publishedThresholds)).toMatchObject({
      side: 'B',
      usedFollowUp: false,
    });
  });

  it('maps the five-point average to a rounded percentage', () => {
    expect(toPercentage(1)).toBe(0);
    expect(toPercentage(3)).toBe(50);
    expect(toPercentage(5)).toBe(100);
  });

  it('caps ambiguous percentages on the side chosen by the follow-up', () => {
    expect(resolveDimension(3, 'A')).toEqual({
      average: 3,
      side: 'A',
      percentage: 49,
      usedFollowUp: true,
    });
    expect(resolveDimension(3, 'B')).toEqual({
      average: 3,
      side: 'B',
      percentage: 51,
      usedFollowUp: true,
    });
  });

  it('does not use a follow-up outside the ambiguous range', () => {
    expect(resolveDimension(2.79, 'B')).toEqual({
      average: 2.79,
      side: 'A',
      percentage: 45,
      usedFollowUp: false,
    });
  });

  it('requires a follow-up answer for an ambiguous average', () => {
    expect(() => resolveDimension(3)).toThrow('Follow-up answer required');
  });
});

describe('result and neighbour codes', () => {
  it('generates codes in fixed dimension order', () => {
    expect(generateResultCode({
      collection: 'A',
      organization: 'B',
      retention: 'A',
      revisiting: 'B',
    })).toBe('ABAB');
  });

  it('generates every valid result code from all side combinations', () => {
    const sides: Side[] = ['A', 'B'];
    const generated = new Set(
      sides.flatMap((collection) =>
        sides.flatMap((organization) =>
          sides.flatMap((retention) =>
            sides.map((revisiting) => generateResultCode({
              collection,
              organization,
              retention,
              revisiting,
            })),
          ),
        ),
      ),
    );

    expect(generated).toEqual(new Set(RESULT_CODES));
    for (const code of generated) expect(RESULT_CODES).toContain(code);
  });

  it('flips only the side nearest 50 percent', () => {
    expect(getNeighbourCode('ABAB', {
      collection: 49,
      organization: 80,
      retention: 20,
      revisiting: 90,
    })).toBe('BBAB');
  });

  it('breaks equal-distance ties by fixed dimension order', () => {
    expect(getNeighbourCode('BABA', {
      collection: 58,
      organization: 25,
      retention: 75,
      revisiting: 42,
    })).toBe('AABA');
  });
});

describe('complete assessment scoring', () => {
  it('calculates dimension details and both result codes', () => {
    const result = calculateTestResult(questions, completeAnswers);

    expect(result.code).toBe('BABA');
    expect(result.neighbourCode).toBe('AABA');
    expect(result.dimensions).toMatchObject({
      collection: { side: 'B', percentage: 58, usedFollowUp: false },
      organization: { side: 'A', percentage: 25, usedFollowUp: false },
      retention: { side: 'B', percentage: 75, usedFollowUp: false },
      revisiting: { side: 'A', percentage: 42, usedFollowUp: false },
    });
  });

  it('uses follow-up sides and percentage caps for ambiguous dimensions', () => {
    const neutralAnswers = Object.fromEntries(
      questions.map((question) => [question.id, 3 as AnswerValue]),
    ) as AssessmentAnswers;
    const followUps: Record<Dimension, Side> = {
      collection: 'A',
      organization: 'B',
      retention: 'A',
      revisiting: 'B',
    };

    const result = calculateTestResult(questions, neutralAnswers, followUps);

    expect(result.code).toBe('ABAB');
    expect(result.neighbourCode).toBe('BBAB');
    expect(result.dimensions.collection.percentage).toBe(49);
    expect(result.dimensions.organization.percentage).toBe(51);
    expect(result.dimensions.retention.percentage).toBe(49);
    expect(result.dimensions.revisiting.percentage).toBe(51);
  });

  it('calculates a complete result with injected published thresholds', () => {
    const neutralAnswers = Object.fromEntries(
      questions.map((question) => [question.id, 3 as AnswerValue]),
    ) as AssessmentAnswers;

    const result = calculateTestResult(
      questions,
      neutralAnswers,
      {},
      { lowerThreshold: 2.5, upperThreshold: 2.9 },
    );

    expect(result.code).toBe('BBBB');
    expect(Object.values(result.dimensions).every((dimension) => !dimension.usedFollowUp))
      .toBe(true);
  });
});
