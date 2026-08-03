import { describe, expect, it } from 'vitest';

import { seedContent } from '@/src/content/seed';
import { PROFILE_IMAGE_BY_CODE, RESULT_CODES } from '@/src/domain/profile-mapping';
import {
  followUpQuestionSchema,
  questionSchema,
  savingProfileSchema,
  seedContentSchema,
  testSettingsSchema,
} from '@/src/domain/types';

const expectedQuestionRules = [
  ['q1', 'collection', 'reverse'], ['q2', 'revisiting', 'forward'],
  ['q3', 'organization', 'reverse'], ['q4', 'retention', 'forward'],
  ['q5', 'collection', 'forward'], ['q6', 'revisiting', 'reverse'],
  ['q7', 'organization', 'forward'], ['q8', 'retention', 'reverse'],
  ['q9', 'collection', 'reverse'], ['q10', 'revisiting', 'forward'],
  ['q11', 'organization', 'reverse'], ['q12', 'retention', 'forward'],
  ['q13', 'collection', 'forward'], ['q14', 'revisiting', 'reverse'],
  ['q15', 'organization', 'forward'], ['q16', 'retention', 'reverse'],
  ['q17', 'collection', 'reverse'], ['q18', 'revisiting', 'forward'],
  ['q19', 'organization', 'reverse'], ['q20', 'retention', 'forward'],
  ['q21', 'collection', 'forward'], ['q22', 'revisiting', 'reverse'],
  ['q23', 'organization', 'forward'], ['q24', 'retention', 'reverse'],
] as const;

describe('versioned seed content', () => {
  it('contains 24 core questions with six per dimension', () => {
    expect(seedContent.questions).toHaveLength(24);
    for (const dimension of ['collection', 'organization', 'retention', 'revisiting'] as const) {
      expect(seedContent.questions.filter((question) => question.dimension === dimension)).toHaveLength(6);
    }
  });

  it('preserves the confirmed order and scoring direction for every core question', () => {
    expect(seedContent.questions.map(({ id, dimension, scoringDirection }) => [
      id,
      dimension,
      scoringDirection,
    ])).toEqual(expectedQuestionRules);
  });

  it('contains four follow-up prompts and 16 profiles', () => {
    expect(seedContent.followUps).toHaveLength(4);
    expect(seedContent.profiles.map((profile) => profile.code)).toEqual(RESULT_CODES);
  });

  it('uses the confirmed names and numbered image mapping', () => {
    expect(seedContent.profiles.find((profile) => profile.code === 'AABA')?.name.zhCN).toBe('临时捕手');
    expect(seedContent.profiles.find((profile) => profile.code === 'BABB')?.name.zhCN).toBe('灵感侦察员');
    expect(PROFILE_IMAGE_BY_CODE.AAAA.original).toBe('/images/profiles/original/1.png');
    expect(PROFILE_IMAGE_BY_CODE.BBBB.original).toBe('/images/profiles/original/16.png');
  });

  it('keeps exact Chinese source text at the question and follow-up boundaries', () => {
    expect(seedContent.questions[0]?.text.zhCN).toBe(
      '看到一张图片、一个链接或一段文字，觉得“以后也许有用”，我通常会先保存下来。',
    );
    expect(seedContent.questions[23]?.text.zhCN).toBe(
      '面对可能有纪念意义或未来价值的内容，我宁愿保留，也不想承担删错的风险。',
    );
    expect(seedContent.followUps[0]).toMatchObject({
      dimension: 'collection',
      prompt: { zhCN: '你在网上看到一份很长的灵感合集，其中只有一部分可能会用到。你更可能：' },
      optionA: { zhCN: '先把整份内容保存下来，以后再慢慢筛选。' },
      optionB: { zhCN: '现在就选出真正喜欢或需要的部分，只保存这些。' },
    });
    expect(seedContent.followUps[3]).toMatchObject({
      dimension: 'revisiting',
      prompt: { zhCN: '你突然有了一段空闲时间。面对自己过去保存的照片、笔记和收藏，你更可能：' },
      optionA: { zhCN: '很少主动打开，通常继续浏览新的内容。' },
      optionB: { zhCN: '偶尔翻一翻，并从中重新发现、使用或分享一些东西。' },
    });
  });

  it('uses one coherent v1 and the confirmed scoring settings', () => {
    expect(seedContent.settings).toMatchObject({
      lowerThreshold: 2.79,
      upperThreshold: 3.21,
      dynamicFollowUpEnabled: true,
      anonymousCollectionEnabled: false,
      defaultLocale: 'zh-CN',
      testVersion: 'v1',
      questionVersion: 'v1',
      scoringVersion: 'v1',
    });
    expect(seedContent.questions.every((question) => question.version === 'v1')).toBe(true);
    expect(seedContent.followUps.every((followUp) => followUp.version === 'v1')).toBe(true);
    expect(seedContent.profiles.every((profile) => profile.version === 'v1')).toBe(true);
  });

  it('validates the assembled seed and rejects malformed domain records', () => {
    expect(seedContentSchema.parse(seedContent)).toEqual(seedContent);
    expect(questionSchema.safeParse({ ...seedContent.questions[0], id: 'question-1' }).success).toBe(false);
    expect(followUpQuestionSchema.safeParse({ ...seedContent.followUps[0], dimension: 'sharing' }).success).toBe(false);
    expect(savingProfileSchema.safeParse({ ...seedContent.profiles[0], code: 'ABCD' }).success).toBe(false);
    expect(testSettingsSchema.safeParse({ ...seedContent.settings, lowerThreshold: 3.5 }).success).toBe(false);
  });
});
