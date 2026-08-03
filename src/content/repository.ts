import { z } from 'zod';

import { createContentFingerprint } from '@/src/content/fingerprint';
import { seedContent } from '@/src/content/seed';
import { QUESTION_RULES } from '@/src/content/seed/questions';
import { RESULT_CODES } from '@/src/domain/profile-mapping';
import {
  localeSchema,
  seedContentSchema,
  type FollowUpQuestion,
  type Locale,
  type Question,
  type ResultCode,
  type SavingProfile,
  type SeedContent,
  type TestSettings,
} from '@/src/domain/types';

const PUBLISHED_VIEWS = {
  settings: 'published_test_settings',
  questions: 'published_questions',
  followUps: 'published_follow_up_questions',
  profiles: 'published_saving_profiles',
} as const;

const nonEmptyText = z.string().trim().min(1);
const version = z.string().trim().min(1);

const settingsRowSchema = z.object({
  stable_key: z.literal('default'),
  home_title_zh_cn: nonEmptyText,
  home_title_en_gb: nonEmptyText,
  home_description_zh_cn: nonEmptyText,
  home_description_en_gb: nonEmptyText,
  disclaimer_zh_cn: nonEmptyText,
  disclaimer_en_gb: nonEmptyText,
  result_card_site_name_zh_cn: nonEmptyText,
  result_card_site_name_en_gb: nonEmptyText,
  a_threshold: z.coerce.number(),
  b_threshold: z.coerce.number(),
  dynamic_follow_up_enabled: z.boolean(),
  allow_anonymous_results: z.boolean(),
  maintenance_mode: z.boolean(),
  default_language: localeSchema,
  test_version: version,
  question_version: version,
  scoring_version: version,
});

const questionRowSchema = z.object({
  stable_key: z.custom<`q${number}`>(
    (value) => typeof value === 'string' && /^q\d+$/.test(value),
  ),
  display_order: z.number().int().positive(),
  text_zh_cn: nonEmptyText,
  text_en_gb: nonEmptyText,
  dimension: z.enum(['collection', 'organization', 'retention', 'revisiting']),
  scoring_direction: z.enum(['forward', 'reverse']),
  active: z.boolean(),
  question_version: version,
});

const followUpRowSchema = z.object({
  stable_key: nonEmptyText,
  dimension: z.enum(['collection', 'organization', 'retention', 'revisiting']),
  prompt_zh_cn: nonEmptyText,
  prompt_en_gb: nonEmptyText,
  option_a_zh_cn: nonEmptyText,
  option_a_en_gb: nonEmptyText,
  option_b_zh_cn: nonEmptyText,
  option_b_en_gb: nonEmptyText,
  active: z.boolean(),
  question_version: version,
});

const profileRowSchema = z.object({
  code: z.enum(RESULT_CODES),
  content_version: version,
  sort_order: z.number().int().positive(),
  name_zh_cn: nonEmptyText,
  name_en_gb: nonEmptyText,
  tagline_zh_cn: nonEmptyText,
  tagline_en_gb: nonEmptyText,
  description_zh_cn: nonEmptyText,
  description_en_gb: nonEmptyText,
  strengths_zh_cn: z.array(nonEmptyText).min(1),
  strengths_en_gb: z.array(nonEmptyText).min(1),
  challenges_zh_cn: z.array(nonEmptyText).min(1),
  challenges_en_gb: z.array(nonEmptyText).min(1),
  advice_zh_cn: nonEmptyText,
  advice_en_gb: nonEmptyText,
  image_alt_zh_cn: nonEmptyText,
  image_alt_en_gb: nonEmptyText,
  original_image_path: nonEmptyText,
  optimized_image_path: nonEmptyText,
});

export interface PublishedQueryResult {
  data: unknown;
  error: unknown;
}

export interface PublishedContentClient {
  from(view: string): {
    select(columns?: string): PromiseLike<PublishedQueryResult>;
  };
}

export interface ContentVersion {
  test: string;
  question: string;
  scoring: string;
}

export interface ContentMetadata {
  source: 'supabase' | 'seed';
  degraded: boolean;
  version: ContentVersion;
  fingerprint: string;
}

export type ContentBundle = SeedContent & ContentMetadata;

export type ContentSelection<T> = ContentMetadata & { data: T };

export interface ContentRepository {
  getBundle(locale: Locale): Promise<ContentBundle>;
  getSettings(locale: Locale): Promise<ContentSelection<TestSettings>>;
  getQuestions(locale: Locale): Promise<ContentSelection<Question[]>>;
  getFollowUps(locale: Locale): Promise<ContentSelection<FollowUpQuestion[]>>;
  getProfiles(locale: Locale): Promise<ContentSelection<SavingProfile[]>>;
  getProfile(code: ResultCode, locale: Locale): Promise<ContentSelection<SavingProfile | null>>;
}

function contentVersion(settings: TestSettings): ContentVersion {
  return {
    test: settings.testVersion,
    question: settings.questionVersion,
    scoring: settings.scoringVersion,
  };
}

function requireCompleteContent(content: SeedContent): SeedContent {
  const parsed = seedContentSchema.parse(content);
  const expectedQuestionIds = Array.from({ length: 24 }, (_, index) => `q${index + 1}`);
  const questionIds = parsed.questions.map((question) => question.id);
  const questionOrders = parsed.questions.map((question) => question.order);
  const followUpDimensions = parsed.followUps.map((followUp) => followUp.dimension);
  const profileCodes = parsed.profiles.map((profile) => profile.code);
  const dimensionCounts = parsed.questions.reduce<Record<string, number>>((counts, question) => ({
    ...counts,
    [question.dimension]: (counts[question.dimension] ?? 0) + 1,
  }), {});

  if (
    parsed.questions.length !== 24
    || parsed.followUps.length !== 4
    || parsed.profiles.length !== 16
    || parsed.questions.some((question) => !question.active)
    || parsed.followUps.some((followUp) => !followUp.active)
    || new Set(questionIds).size !== 24
    || new Set(questionOrders).size !== 24
    || expectedQuestionIds.some((id) => !questionIds.includes(id as `q${number}`))
    || questionOrders.some((order) => order < 1 || order > 24)
    || parsed.questions.some((question) => {
      const rule = QUESTION_RULES[question.id];
      return !rule
        || question.order !== Number(question.id.slice(1))
        || question.dimension !== rule[0]
        || question.scoringDirection !== rule[1];
    })
    || ['collection', 'organization', 'retention', 'revisiting'].some(
      (dimension) => dimensionCounts[dimension] !== 6,
    )
    || new Set(followUpDimensions).size !== 4
    || new Set(profileCodes).size !== 16
    || RESULT_CODES.some((code) => !profileCodes.includes(code))
    || parsed.questions.some((question) => question.version !== parsed.settings.questionVersion)
    || parsed.followUps.some((followUp) => followUp.version !== parsed.settings.questionVersion)
    || parsed.profiles.some((profile) => profile.version !== parsed.settings.testVersion)
  ) {
    throw new Error('Published content is incomplete or has incompatible versions.');
  }

  return parsed;
}

const validatedSeed = requireCompleteContent(seedContent);

function seedBundle(): ContentBundle {
  return {
    ...validatedSeed,
    source: 'seed',
    degraded: true,
    version: contentVersion(validatedSeed.settings),
    fingerprint: createContentFingerprint(validatedSeed),
  };
}

async function readPublishedView(
  client: PublishedContentClient,
  view: string,
): Promise<unknown[]> {
  const response = await client.from(view).select('*');
  if (response.error || !Array.isArray(response.data)) {
    throw new Error(`Could not read ${view}.`);
  }
  return response.data;
}

async function readRemoteBundle(client: PublishedContentClient): Promise<ContentBundle> {
  const [settingsRows, questionRows, followUpRows, profileRows] = await Promise.all([
    readPublishedView(client, PUBLISHED_VIEWS.settings),
    readPublishedView(client, PUBLISHED_VIEWS.questions),
    readPublishedView(client, PUBLISHED_VIEWS.followUps),
    readPublishedView(client, PUBLISHED_VIEWS.profiles),
  ]);

  const parsedSettingsRows = z.array(settingsRowSchema).length(1).parse(settingsRows);
  const settingsRow = parsedSettingsRows[0];
  const settings: TestSettings = {
    homeTitle: { zhCN: settingsRow.home_title_zh_cn, enGB: settingsRow.home_title_en_gb },
    homeDescription: {
      zhCN: settingsRow.home_description_zh_cn,
      enGB: settingsRow.home_description_en_gb,
    },
    disclaimer: { zhCN: settingsRow.disclaimer_zh_cn, enGB: settingsRow.disclaimer_en_gb },
    resultCardSiteName: {
      zhCN: settingsRow.result_card_site_name_zh_cn,
      enGB: settingsRow.result_card_site_name_en_gb,
    },
    lowerThreshold: settingsRow.a_threshold,
    upperThreshold: settingsRow.b_threshold,
    dynamicFollowUpEnabled: settingsRow.dynamic_follow_up_enabled,
    anonymousCollectionEnabled: settingsRow.allow_anonymous_results,
    maintenanceMode: settingsRow.maintenance_mode,
    defaultLocale: settingsRow.default_language,
    testVersion: settingsRow.test_version,
    questionVersion: settingsRow.question_version,
    scoringVersion: settingsRow.scoring_version,
  };

  const questions: Question[] = z.array(questionRowSchema).parse(questionRows)
    .map((row) => ({
      id: row.stable_key,
      order: row.display_order,
      text: { zhCN: row.text_zh_cn, enGB: row.text_en_gb },
      dimension: row.dimension,
      scoringDirection: row.scoring_direction,
      active: row.active,
      version: row.question_version,
    }))
    .sort((left, right) => left.order - right.order);

  const followUps: FollowUpQuestion[] = z.array(followUpRowSchema).parse(followUpRows)
    .map((row) => ({
      dimension: row.dimension,
      prompt: { zhCN: row.prompt_zh_cn, enGB: row.prompt_en_gb },
      optionA: { zhCN: row.option_a_zh_cn, enGB: row.option_a_en_gb },
      optionB: { zhCN: row.option_b_zh_cn, enGB: row.option_b_en_gb },
      active: row.active,
      version: row.question_version,
    }));

  const profiles: SavingProfile[] = z.array(profileRowSchema).parse(profileRows)
    .map((row) => ({
      code: row.code,
      name: { zhCN: row.name_zh_cn, enGB: row.name_en_gb },
      tagline: { zhCN: row.tagline_zh_cn, enGB: row.tagline_en_gb },
      description: { zhCN: row.description_zh_cn, enGB: row.description_en_gb },
      strengths: { zhCN: row.strengths_zh_cn, enGB: row.strengths_en_gb },
      challenges: { zhCN: row.challenges_zh_cn, enGB: row.challenges_en_gb },
      advice: { zhCN: row.advice_zh_cn, enGB: row.advice_en_gb },
      image: {
        original: publishedProfileImagePath(row.original_image_path),
        optimized: publishedProfileImagePath(row.optimized_image_path),
        alt: { zhCN: row.image_alt_zh_cn, enGB: row.image_alt_en_gb },
      },
      published: true,
      sortOrder: row.sort_order,
      version: row.content_version,
    }))
    .sort((left, right) => left.sortOrder - right.sortOrder);

  const content = requireCompleteContent({ settings, questions, followUps, profiles });
  return {
    ...content,
    source: 'supabase',
    degraded: false,
    version: contentVersion(content.settings),
    fingerprint: createContentFingerprint(content),
  };
}

function selection<T>(bundle: ContentBundle, data: T): ContentSelection<T> {
  return {
    data,
    source: bundle.source,
    degraded: bundle.degraded,
    version: bundle.version,
    fingerprint: bundle.fingerprint,
  };
}

function publishedProfileImagePath(path: string): string {
  if (path.startsWith('/')) return path;
  if (!/^(?:original|optimized)\/[AB]{4}\/[a-zA-Z0-9_-]+\.(?:png|jpg|jpeg|webp)$/.test(path)) {
    throw new Error('Published profile image path is invalid.');
  }
  return `/profile-images/${path}`;
}

export function createContentRepository(
  client: PublishedContentClient | null,
): ContentRepository {
  const bundles = new Map<Locale, Promise<ContentBundle>>();

  function getBundle(locale: Locale): Promise<ContentBundle> {
    const validatedLocale = localeSchema.parse(locale);
    const existing = bundles.get(validatedLocale);
    if (existing) return existing;

    const pending = client
      ? readRemoteBundle(client).catch(() => seedBundle())
      : Promise.resolve(seedBundle());
    bundles.set(validatedLocale, pending);
    return pending;
  }

  return {
    getBundle,
    async getSettings(locale) {
      const bundle = await getBundle(locale);
      return selection(bundle, bundle.settings);
    },
    async getQuestions(locale) {
      const bundle = await getBundle(locale);
      return selection(bundle, bundle.questions);
    },
    async getFollowUps(locale) {
      const bundle = await getBundle(locale);
      return selection(bundle, bundle.followUps);
    },
    async getProfiles(locale) {
      const bundle = await getBundle(locale);
      return selection(bundle, bundle.profiles);
    },
    async getProfile(code, locale) {
      const bundle = await getBundle(locale);
      return selection(bundle, bundle.profiles.find((profile) => profile.code === code) ?? null);
    },
  };
}
