import { z } from 'zod';

import {
  answerValueSchema,
  dimensionSchema,
  localeSchema,
  resultCodeSchema,
  sideSchema,
  type Dimension,
  type Question,
  type TestSettings,
} from '@/src/domain/types';
import {
  calculateDimensionAverages,
  calculateTestResult,
  classifyAverage,
  type TestResult,
} from '@/src/domain/scoring';

const versionSchema = z.string().trim().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/);
const scoresSchema = z.object({
  collection: z.number().finite().min(1).max(5),
  organization: z.number().finite().min(1).max(5),
  retention: z.number().finite().min(1).max(5),
  revisiting: z.number().finite().min(1).max(5),
}).strict();

export const anonymousResultSubmissionSchema = z.object({
  consent: z.literal(true),
  anonymousSessionId: z.uuid(),
  testVersion: versionSchema,
  questionVersion: versionSchema,
  scoringVersion: versionSchema,
  language: localeSchema,
  answers: z.record(z.string().regex(/^q\d+$/), answerValueSchema),
  followUpAnswers: z.partialRecord(dimensionSchema, sideSchema),
  scores: scoresSchema,
  resultCode: resultCodeSchema,
}).strict();

export const anonymousResultDraftSchema = anonymousResultSubmissionSchema.omit({
  consent: true,
  anonymousSessionId: true,
});

export type AnonymousResultSubmission = z.infer<typeof anonymousResultSubmissionSchema>;
export type AnonymousResultDraft = z.infer<typeof anonymousResultDraftSchema>;

const submissionResponseSchema = z.discriminatedUnion('ok', [
  z.object({
    ok: z.literal(true),
    status: z.enum(['submitted', 'already-submitted']),
  }).strict(),
  z.object({
    ok: z.literal(false),
    retryable: z.boolean(),
    status: z.enum(['disabled', 'invalid', 'unavailable']),
  }).strict(),
]);

export type AnonymousSubmissionResult = z.infer<typeof submissionResponseSchema>;

export async function submitAnonymousResult(
  submission: AnonymousResultSubmission,
  fetcher: typeof fetch = fetch,
): Promise<AnonymousSubmissionResult> {
  const parsed = anonymousResultSubmissionSchema.safeParse(submission);
  if (!parsed.success) return { ok: false, retryable: false, status: 'invalid' };

  try {
    const response = await fetcher('/api/anonymous-results', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(parsed.data),
    });
    const result = submissionResponseSchema.safeParse(await response.json());
    if (result.success) return result.data;
  } catch {
    // Consent submission is optional and never blocks the local result.
  }
  return { ok: false, retryable: true, status: 'unavailable' };
}

const DIMENSIONS = [
  'collection',
  'organization',
  'retention',
  'revisiting',
] as const satisfies readonly Dimension[];

export type CanonicalSubmissionValidation =
  | { ok: true; result: TestResult }
  | { ok: false; reason: 'disabled' | 'version' | 'canonical' };

export function validateCanonicalAnonymousResult(
  submission: AnonymousResultSubmission,
  questions: Question[],
  settings: Pick<
    TestSettings,
    | 'anonymousCollectionEnabled'
    | 'lowerThreshold'
    | 'upperThreshold'
    | 'testVersion'
    | 'questionVersion'
    | 'scoringVersion'
  >,
): CanonicalSubmissionValidation {
  if (!settings.anonymousCollectionEnabled) return { ok: false, reason: 'disabled' };
  if (
    submission.testVersion !== settings.testVersion
    || submission.questionVersion !== settings.questionVersion
    || submission.scoringVersion !== settings.scoringVersion
  ) return { ok: false, reason: 'version' };

  const activeQuestions = questions.filter((question) => question.active);
  const expectedIds = activeQuestions.map((question) => question.id);
  const answerIds = Object.keys(submission.answers);
  if (
    activeQuestions.length !== 24
    || new Set(expectedIds).size !== 24
    || activeQuestions.some((question) => question.version !== settings.questionVersion)
    || answerIds.length !== expectedIds.length
    || answerIds.some((id) => !expectedIds.includes(id as Question['id']))
  ) return { ok: false, reason: 'canonical' };

  try {
    const averages = calculateDimensionAverages(activeQuestions, submission.answers);
    const requiredFollowUps = DIMENSIONS.filter((dimension) => classifyAverage(
      averages[dimension],
      settings,
    ).needsFollowUp);
    const suppliedFollowUps = Object.keys(submission.followUpAnswers) as Dimension[];
    if (
      suppliedFollowUps.length !== requiredFollowUps.length
      || suppliedFollowUps.some((dimension) => !requiredFollowUps.includes(dimension))
      || DIMENSIONS.some((dimension) => submission.scores[dimension] !== averages[dimension])
    ) return { ok: false, reason: 'canonical' };

    const result = calculateTestResult(
      activeQuestions,
      submission.answers,
      submission.followUpAnswers,
      settings,
    );
    return result.code === submission.resultCode
      ? { ok: true, result }
      : { ok: false, reason: 'canonical' };
  } catch {
    return { ok: false, reason: 'canonical' };
  }
}
