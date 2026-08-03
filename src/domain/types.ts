import { z } from 'zod';

export type Locale = 'zh-CN' | 'en-GB';
export type Dimension = 'collection' | 'organization' | 'retention' | 'revisiting';
export type AnswerValue = 1 | 2 | 3 | 4 | 5;
export type Side = 'A' | 'B';
export type ScoringDirection = 'forward' | 'reverse';
export type ResultCode =
  | 'AAAA' | 'AAAB' | 'AABA' | 'AABB'
  | 'ABAA' | 'ABAB' | 'ABBA' | 'ABBB'
  | 'BAAA' | 'BAAB' | 'BABA' | 'BABB'
  | 'BBAA' | 'BBAB' | 'BBBA' | 'BBBB';

export interface LocalizedText {
  zhCN: string;
  enGB: string;
}

export interface Question {
  id: `q${number}`;
  order: number;
  text: LocalizedText;
  dimension: Dimension;
  scoringDirection: ScoringDirection;
  active: boolean;
  version: string;
}

export interface FollowUpQuestion {
  dimension: Dimension;
  prompt: LocalizedText;
  optionA: LocalizedText;
  optionB: LocalizedText;
  active: boolean;
  version: string;
}

export interface SavingProfile {
  code: ResultCode;
  name: LocalizedText;
  tagline: LocalizedText;
  description: LocalizedText;
  strengths: { zhCN: string[]; enGB: string[] };
  challenges: { zhCN: string[]; enGB: string[] };
  advice: LocalizedText;
  image: { original: string; optimized: string; alt: LocalizedText };
  published: boolean;
  sortOrder: number;
  version: string;
}

export interface TestSettings {
  homeTitle: LocalizedText;
  homeDescription: LocalizedText;
  disclaimer: LocalizedText;
  resultCardSiteName: LocalizedText;
  lowerThreshold: number;
  upperThreshold: number;
  dynamicFollowUpEnabled: boolean;
  anonymousCollectionEnabled: boolean;
  maintenanceMode: boolean;
  defaultLocale: Locale;
  testVersion: string;
  questionVersion: string;
  scoringVersion: string;
}

export interface SeedContent {
  questions: Question[];
  followUps: FollowUpQuestion[];
  profiles: SavingProfile[];
  settings: TestSettings;
}

const nonEmptyTextSchema = z.string().trim().min(1);
const versionSchema = z.string().trim().min(1);

export const localeSchema = z.enum(['zh-CN', 'en-GB']);
export const dimensionSchema = z.enum(['collection', 'organization', 'retention', 'revisiting']);
export const answerValueSchema = z.union([
  z.literal(1), z.literal(2), z.literal(3), z.literal(4), z.literal(5),
]);
export const sideSchema = z.enum(['A', 'B']);
export const scoringDirectionSchema = z.enum(['forward', 'reverse']);
export const resultCodeSchema = z.enum([
  'AAAA', 'AAAB', 'AABA', 'AABB', 'ABAA', 'ABAB', 'ABBA', 'ABBB',
  'BAAA', 'BAAB', 'BABA', 'BABB', 'BBAA', 'BBAB', 'BBBA', 'BBBB',
]);

export const localizedTextSchema: z.ZodType<LocalizedText> = z.object({
  zhCN: nonEmptyTextSchema,
  enGB: nonEmptyTextSchema,
});

export const questionSchema: z.ZodType<Question> = z.object({
  id: z.custom<`q${number}`>((value) => typeof value === 'string' && /^q\d+$/.test(value)),
  order: z.number().int().positive(),
  text: localizedTextSchema,
  dimension: dimensionSchema,
  scoringDirection: scoringDirectionSchema,
  active: z.boolean(),
  version: versionSchema,
});

export const followUpQuestionSchema: z.ZodType<FollowUpQuestion> = z.object({
  dimension: dimensionSchema,
  prompt: localizedTextSchema,
  optionA: localizedTextSchema,
  optionB: localizedTextSchema,
  active: z.boolean(),
  version: versionSchema,
});

const localizedListSchema = z.object({
  zhCN: z.array(nonEmptyTextSchema).min(1),
  enGB: z.array(nonEmptyTextSchema).min(1),
});

export const savingProfileSchema: z.ZodType<SavingProfile> = z.object({
  code: resultCodeSchema,
  name: localizedTextSchema,
  tagline: localizedTextSchema,
  description: localizedTextSchema,
  strengths: localizedListSchema,
  challenges: localizedListSchema,
  advice: localizedTextSchema,
  image: z.object({
    original: z.string().regex(/^\/(?:images\/profiles|profile-images)\/original\//),
    optimized: z.string().regex(/^\/(?:images\/profiles|profile-images)\/optimized\//),
    alt: localizedTextSchema,
  }),
  published: z.boolean(),
  sortOrder: z.number().int().positive(),
  version: versionSchema,
});

export const testSettingsSchema: z.ZodType<TestSettings> = z.object({
  homeTitle: localizedTextSchema,
  homeDescription: localizedTextSchema,
  disclaimer: localizedTextSchema,
  resultCardSiteName: localizedTextSchema,
  lowerThreshold: z.number().min(1).max(5),
  upperThreshold: z.number().min(1).max(5),
  dynamicFollowUpEnabled: z.boolean(),
  anonymousCollectionEnabled: z.boolean(),
  maintenanceMode: z.boolean(),
  defaultLocale: localeSchema,
  testVersion: versionSchema,
  questionVersion: versionSchema,
  scoringVersion: versionSchema,
}).refine(
  ({ lowerThreshold, upperThreshold }) => lowerThreshold < upperThreshold,
  { message: 'lowerThreshold must be less than upperThreshold', path: ['lowerThreshold'] },
);

export const seedContentSchema: z.ZodType<SeedContent> = z.object({
  questions: z.array(questionSchema),
  followUps: z.array(followUpQuestionSchema),
  profiles: z.array(savingProfileSchema),
  settings: testSettingsSchema,
});
