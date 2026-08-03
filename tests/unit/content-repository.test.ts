import { describe, expect, it } from 'vitest';

import { seedContent } from '@/src/content/seed';
import { createContentFingerprint } from '@/src/content/fingerprint';
import {
  createContentRepository,
  type PublishedContentClient,
} from '@/src/content/repository';

const VIEW_NAMES = {
  settings: 'published_test_settings',
  questions: 'published_questions',
  followUps: 'published_follow_up_questions',
  profiles: 'published_saving_profiles',
} as const;

function publishedRows(): Record<string, unknown[]> {
  return {
    [VIEW_NAMES.settings]: [{
      stable_key: 'default',
      home_title_zh_cn: seedContent.settings.homeTitle.zhCN,
      home_title_en_gb: seedContent.settings.homeTitle.enGB,
      home_description_zh_cn: seedContent.settings.homeDescription.zhCN,
      home_description_en_gb: seedContent.settings.homeDescription.enGB,
      disclaimer_zh_cn: seedContent.settings.disclaimer.zhCN,
      disclaimer_en_gb: seedContent.settings.disclaimer.enGB,
      result_card_site_name_zh_cn: seedContent.settings.resultCardSiteName.zhCN,
      result_card_site_name_en_gb: seedContent.settings.resultCardSiteName.enGB,
      a_threshold: seedContent.settings.lowerThreshold,
      b_threshold: seedContent.settings.upperThreshold,
      dynamic_follow_up_enabled: seedContent.settings.dynamicFollowUpEnabled,
      allow_anonymous_results: seedContent.settings.anonymousCollectionEnabled,
      maintenance_mode: seedContent.settings.maintenanceMode,
      default_language: seedContent.settings.defaultLocale,
      test_version: seedContent.settings.testVersion,
      question_version: seedContent.settings.questionVersion,
      scoring_version: seedContent.settings.scoringVersion,
    }],
    [VIEW_NAMES.questions]: seedContent.questions.map((question) => ({
      stable_key: question.id,
      display_order: question.order,
      text_zh_cn: question.text.zhCN,
      text_en_gb: question.text.enGB,
      dimension: question.dimension,
      scoring_direction: question.scoringDirection,
      active: question.active,
      question_version: question.version,
    })),
    [VIEW_NAMES.followUps]: seedContent.followUps.map((followUp) => ({
      stable_key: `follow-up-${followUp.dimension}`,
      dimension: followUp.dimension,
      prompt_zh_cn: followUp.prompt.zhCN,
      prompt_en_gb: followUp.prompt.enGB,
      option_a_zh_cn: followUp.optionA.zhCN,
      option_a_en_gb: followUp.optionA.enGB,
      option_b_zh_cn: followUp.optionB.zhCN,
      option_b_en_gb: followUp.optionB.enGB,
      active: followUp.active,
      question_version: followUp.version,
    })),
    [VIEW_NAMES.profiles]: seedContent.profiles.map((profile) => ({
      code: profile.code,
      content_version: profile.version,
      sort_order: profile.sortOrder,
      name_zh_cn: profile.name.zhCN,
      name_en_gb: profile.name.enGB,
      tagline_zh_cn: profile.tagline.zhCN,
      tagline_en_gb: profile.tagline.enGB,
      description_zh_cn: profile.description.zhCN,
      description_en_gb: profile.description.enGB,
      strengths_zh_cn: profile.strengths.zhCN,
      strengths_en_gb: profile.strengths.enGB,
      challenges_zh_cn: profile.challenges.zhCN,
      challenges_en_gb: profile.challenges.enGB,
      advice_zh_cn: profile.advice.zhCN,
      advice_en_gb: profile.advice.enGB,
      image_alt_zh_cn: profile.image.alt.zhCN,
      image_alt_en_gb: profile.image.alt.enGB,
      original_image_path: profile.image.original,
      optimized_image_path: profile.image.optimized,
    })),
  };
}

function fakeClient(
  rows: Record<string, unknown[]> = publishedRows(),
  errors: Partial<Record<string, unknown>> = {},
): PublishedContentClient {
  return {
    from(view) {
      return {
        select: async () => ({ data: rows[view] ?? null, error: errors[view] ?? null }),
      };
    },
  };
}

describe('public content repository', () => {
  it('uses complete published Supabase content and exposes its version', async () => {
    const rows = publishedRows();
    (rows[VIEW_NAMES.questions][0] as Record<string, unknown>).text_en_gb = 'Remote question';

    const result = await createContentRepository(fakeClient(rows)).getBundle('en-GB');

    expect(result.source).toBe('supabase');
    expect(result.degraded).toBe(false);
    expect(result.version).toEqual({ test: 'v1', question: 'v1', scoring: 'v1' });
    expect(result.fingerprint).toBe(createContentFingerprint(result));
    expect(result.fingerprint).not.toBe(createContentFingerprint(seedContent));
    expect(result.questions[0]?.text.enGB).toBe('Remote question');
  });

  it('exposes published bilingual homepage, disclaimer and site-name settings', async () => {
    const rows = publishedRows();
    const settings = rows[VIEW_NAMES.settings][0] as Record<string, unknown>;
    settings.home_title_en_gb = 'Remote homepage title';
    settings.disclaimer_zh_cn = '远程免责声明';

    const result = await createContentRepository(fakeClient(rows)).getBundle('en-GB');

    expect(result.settings.homeTitle.enGB).toBe('Remote homepage title');
    expect(result.settings.disclaimer.zhCN).toBe('远程免责声明');
    expect(result.settings.maintenanceMode).toBe(false);
  });

  it('routes published private-bucket image paths through the stable public image endpoint', async () => {
    const rows = publishedRows();
    const profile = rows[VIEW_NAMES.profiles][0] as Record<string, unknown>;
    profile.original_image_path = 'original/AAAA/release.png';
    profile.optimized_image_path = 'optimized/AAAA/release.webp';

    const result = await createContentRepository(fakeClient(rows)).getBundle('en-GB');

    expect(result.profiles[0].image).toMatchObject({
      original: '/profile-images/original/AAAA/release.png',
      optimized: '/profile-images/optimized/AAAA/release.webp',
    });
  });

  it('accepts an atomically compatible public profile and settings version', async () => {
    const rows = publishedRows();
    (rows[VIEW_NAMES.settings][0] as Record<string, unknown>).test_version = 'release-2026-08';
    for (const profile of rows[VIEW_NAMES.profiles] as Record<string, unknown>[]) {
      profile.content_version = 'release-2026-08';
    }

    const result = await createContentRepository(fakeClient(rows)).getBundle('en-GB');

    expect(result.source).toBe('supabase');
    expect(result.version.test).toBe('release-2026-08');
    expect(new Set(result.profiles.map((profile) => profile.version))).toEqual(new Set(['release-2026-08']));
  });

  it('accepts a published question display-order permutation without changing stable scoring identities', async () => {
    const rows = publishedRows();
    const first = rows[VIEW_NAMES.questions][0] as Record<string, unknown>;
    const second = rows[VIEW_NAMES.questions][1] as Record<string, unknown>;
    first.display_order = 2;
    second.display_order = 1;

    const result = await createContentRepository(fakeClient(rows)).getBundle('en-GB');

    expect(result.source).toBe('supabase');
    expect(result.questions.slice(0, 2).map((question) => question.id)).toEqual(['q2', 'q1']);
    expect(result.questions.find((question) => question.id === 'q1')).toMatchObject({
      dimension: seedContent.questions[0].dimension,
      scoringDirection: seedContent.questions[0].scoringDirection,
    });
  });

  it('falls back to the complete matching v1 seed when Supabase is absent', async () => {
    const result = await createContentRepository(null).getBundle('zh-CN');

    expect(result.source).toBe('seed');
    expect(result.degraded).toBe(true);
    expect(result.version).toEqual({ test: 'v1', question: 'v1', scoring: 'v1' });
    expect(result.questions).toHaveLength(24);
    expect(result.followUps).toHaveLength(4);
    expect(result.profiles).toHaveLength(16);
  });

  it('rejects an incomplete remote bundle rather than mixing remote and seed rows', async () => {
    const rows = publishedRows();
    rows[VIEW_NAMES.questions] = rows[VIEW_NAMES.questions].slice(0, 23);
    (rows[VIEW_NAMES.questions][0] as Record<string, unknown>).text_en_gb = 'Partial remote';

    const result = await createContentRepository(fakeClient(rows)).getBundle('en-GB');

    expect(result.source).toBe('seed');
    expect(result.degraded).toBe(true);
    expect(result.version.test).toBe('v1');
    expect(result.questions).toHaveLength(24);
    expect(result.questions[0]?.text.enGB).toBe(seedContent.questions[0]?.text.enGB);
  });

  it.each([
    ['request error', () => fakeClient(publishedRows(), { [VIEW_NAMES.followUps]: new Error('offline') })],
    ['missing translation', () => {
      const rows = publishedRows();
      (rows[VIEW_NAMES.profiles][0] as Record<string, unknown>).description_zh_cn = '';
      return fakeClient(rows);
    }],
    ['mismatched question version', () => {
      const rows = publishedRows();
      (rows[VIEW_NAMES.questions][0] as Record<string, unknown>).question_version = 'v2';
      return fakeClient(rows);
    }],
    ['mismatched profile version', () => {
      const rows = publishedRows();
      (rows[VIEW_NAMES.profiles][0] as Record<string, unknown>).content_version = 'v2';
      return fakeClient(rows);
    }],
    ['invalid question dimension distribution', () => {
      const rows = publishedRows();
      (rows[VIEW_NAMES.questions][1] as Record<string, unknown>).dimension = 'collection';
      return fakeClient(rows);
    }],
    ['canonical question rules swapped while dimension counts remain valid', () => {
      const rows = publishedRows();
      const first = rows[VIEW_NAMES.questions][0] as Record<string, unknown>;
      const second = rows[VIEW_NAMES.questions][1] as Record<string, unknown>;
      [first.dimension, second.dimension] = [second.dimension, first.dimension];
      [first.scoring_direction, second.scoring_direction] = [second.scoring_direction, first.scoring_direction];
      return fakeClient(rows);
    }],
  ])('falls back atomically on %s', async (_label, client) => {
    const result = await createContentRepository(client()).getBundle('zh-CN');

    expect(result.source).toBe('seed');
    expect(result.degraded).toBe(true);
    expect(result.questions).toEqual(seedContent.questions);
    expect(result.followUps).toEqual(seedContent.followUps);
    expect(result.profiles).toEqual(seedContent.profiles);
    expect(result.settings).toEqual(seedContent.settings);
  });

  it('returns dataset selections and profile lookup with the same bundle metadata', async () => {
    const repository = createContentRepository(fakeClient());

    const [settings, questions, followUps, profiles, profile] = await Promise.all([
      repository.getSettings('en-GB'),
      repository.getQuestions('en-GB'),
      repository.getFollowUps('en-GB'),
      repository.getProfiles('en-GB'),
      repository.getProfile('ABAB', 'en-GB'),
    ]);

    expect(settings.data.testVersion).toBe('v1');
    expect(questions.data).toHaveLength(24);
    expect(followUps.data).toHaveLength(4);
    expect(profiles.data).toHaveLength(16);
    expect(profile.data?.name.enGB).toBe('Cloud Librarian');
    expect([settings, questions, followUps, profiles, profile].every(
      (selection) => selection.source === 'supabase' && !selection.degraded,
    )).toBe(true);
  });
});
