import { z } from 'zod';

import {
  answerValueSchema,
  dimensionSchema,
  localeSchema,
  sideSchema,
  type AnswerValue,
  type Dimension,
  type Locale,
  type Side,
} from '@/src/domain/types';

export interface AssessmentSession {
  id: string;
  testVersion: string;
  questionVersion: string;
  scoringVersion: string;
  contentFingerprint?: string;
  questionOrder: string[];
  answers: Record<string, AnswerValue>;
  followUpAnswers: Partial<Record<Dimension, Side>>;
  currentIndex: number;
  locale: Locale;
  revision: number;
  updatedAt: string;
}

export const assessmentSessionSchema: z.ZodType<AssessmentSession> = z.object({
  id: z.string().trim().min(1),
  testVersion: z.string().trim().min(1),
  questionVersion: z.string().trim().min(1),
  scoringVersion: z.string().trim().min(1),
  contentFingerprint: z.string().trim().min(1).optional(),
  questionOrder: z.array(z.string().trim().min(1)),
  answers: z.record(z.string(), answerValueSchema),
  followUpAnswers: z.partialRecord(dimensionSchema, sideSchema),
  currentIndex: z.number().int().nonnegative(),
  locale: localeSchema,
  revision: z.number().int().nonnegative(),
  updatedAt: z.string().datetime(),
}).strict();
