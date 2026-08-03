import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

import { followUps, profiles, questions } from '@/src/content/seed';
import {
  saveQuestionDraft,
  type QuestionActionDependencies,
} from '@/src/features/admin/questions/actions';
import {
  validateQuestionDraft,
  validateQuestionPublication,
} from '@/src/features/admin/questions/validation';
import {
  publishAssessmentVersion,
  saveSettingsDraft,
  type SettingsActionDependencies,
} from '@/src/features/admin/settings/actions';
import {
  validateSettingsDraft,
  validateThresholds,
} from '@/src/features/admin/settings/validation';

function validSettings() {
  return {
    homeTitle: { zhCN: '数字保存风格', enGB: 'Digital Saving Style' },
    homeDescription: { zhCN: '中文介绍', enGB: 'English introduction' },
    disclaimer: { zhCN: '不是诊断。', enGB: 'This is not a diagnosis.' },
    resultCardSiteName: { zhCN: '保存风格', enGB: 'Saving Style' },
    lowerThreshold: 2.79,
    upperThreshold: 3.21,
    dynamicFollowUpEnabled: true,
    anonymousCollectionEnabled: false,
    maintenanceMode: false,
    defaultLocale: 'zh-CN' as const,
    testVersion: 'test-v2',
    questionVersion: 'questions-v2',
    scoringVersion: 'scoring-v1',
    acknowledgeScoringChange: false,
  };
}

function questionForm() {
  const form = new FormData();
  form.set('questionVersion', 'questions-v2');
  form.set('questions', JSON.stringify(questions.map((question) => ({
    ...question,
    version: 'questions-v2',
  }))));
  form.set('followUps', JSON.stringify(followUps.map((followUp) => ({
    ...followUp,
    version: 'questions-v2',
  }))));
  return form;
}

function settingsForm(overrides: Record<string, string> = {}) {
  const settings = validSettings();
  const form = new FormData();
  for (const [name, value] of Object.entries({
    homeTitleZhCN: settings.homeTitle.zhCN,
    homeTitleEnGB: settings.homeTitle.enGB,
    homeDescriptionZhCN: settings.homeDescription.zhCN,
    homeDescriptionEnGB: settings.homeDescription.enGB,
    disclaimerZhCN: settings.disclaimer.zhCN,
    disclaimerEnGB: settings.disclaimer.enGB,
    resultCardSiteNameZhCN: settings.resultCardSiteName.zhCN,
    resultCardSiteNameEnGB: settings.resultCardSiteName.enGB,
    lowerThreshold: String(settings.lowerThreshold),
    upperThreshold: String(settings.upperThreshold),
    currentLowerThreshold: String(settings.lowerThreshold),
    currentUpperThreshold: String(settings.upperThreshold),
    dynamicFollowUpEnabled: 'true',
    anonymousCollectionEnabled: 'false',
    maintenanceMode: 'false',
    defaultLocale: settings.defaultLocale,
    testVersion: settings.testVersion,
    questionVersion: settings.questionVersion,
    scoringVersion: settings.scoringVersion,
    currentScoringVersion: settings.scoringVersion,
    acknowledgeScoringChange: 'false',
    ...overrides,
  })) form.set(name, value);
  return form;
}

function dependencies() {
  const rpc = vi.fn().mockResolvedValue({ data: null, error: null });
  const tables: Record<string, Record<string, unknown>[]> = {
    test_settings: [
      { id: 'settings-v1', status: 'published', test_version: 'test-v1', question_version: 'questions-v1', scoring_version: 'scoring-v1' },
      { id: 'settings-v2', status: 'draft', test_version: 'test-v2', question_version: 'questions-v2', scoring_version: 'scoring-v1' },
    ],
    questions: questions.map((question) => ({
      id: `question-${question.id}`,
      stable_key: question.id,
      display_order: question.order,
      text_zh_cn: question.text.zhCN,
      text_en_gb: question.text.enGB,
      dimension: question.dimension,
      scoring_direction: question.scoringDirection,
      active: true,
      question_version: 'questions-v2',
      status: 'draft',
    })),
    follow_up_questions: followUps.map((followUp) => ({
      id: `follow-up-${followUp.dimension}`,
      stable_key: `follow-up-${followUp.dimension}`,
      dimension: followUp.dimension,
      prompt_zh_cn: followUp.prompt.zhCN,
      prompt_en_gb: followUp.prompt.enGB,
      option_a_zh_cn: followUp.optionA.zhCN,
      option_a_en_gb: followUp.optionA.enGB,
      option_b_zh_cn: followUp.optionB.zhCN,
      option_b_en_gb: followUp.optionB.enGB,
      active: true,
      question_version: 'questions-v2',
      status: 'draft',
    })),
    saving_profiles: profiles.map((profile) => ({
      id: `profile-${profile.code}`,
      code: profile.code,
      sort_order: profile.sortOrder,
      content_version: 'test-v2',
      status: 'draft',
    })),
  };
  const client = {
    rpc,
    from: (table: string) => ({
      select: vi.fn().mockImplementation(async () => ({ data: tables[table], error: null })),
    }),
  };
  const authorize = vi.fn().mockResolvedValue({ userId: 'admin-1', email: 'admin@example.test' });
  const revalidate = vi.fn();
  return {
    rpc,
    client,
    tables,
    authorize,
    revalidate,
    question: {
      createClient: vi.fn().mockResolvedValue(client),
      authorize,
      revalidate,
    } satisfies QuestionActionDependencies,
    settings: {
      createClient: vi.fn().mockResolvedValue(client),
      authorize,
      revalidate,
    } satisfies SettingsActionDependencies,
  };
}

describe('assessment administration validation', () => {
  it('accepts bounded ordered thresholds and rejects reversed or out-of-range thresholds', () => {
    expect(validateThresholds({ lowerThreshold: 2.79, upperThreshold: 3.21 }).success).toBe(true);
    expect(validateThresholds({ lowerThreshold: 3.5, upperThreshold: 3.2 }).success).toBe(false);
    expect(validateThresholds({ lowerThreshold: 0.9, upperThreshold: 3.21 }).success).toBe(false);
  });

  it('accepts a unique display-order permutation while preserving q1..q24 scoring identities', () => {
    const valid = validateQuestionDraft({
      questionVersion: 'questions-v2',
      questions: questions.map((question) => ({
        ...question,
        order: question.order === 1 ? 2 : question.order === 2 ? 1 : question.order,
        active: question.id !== 'q1',
        version: 'questions-v2',
      })),
      followUps: followUps.map((followUp) => ({
        ...followUp,
        active: followUp.dimension !== 'collection',
        version: 'questions-v2',
      })),
    });
    expect(valid.success).toBe(true);

    const duplicate = questions.map((question) => ({ ...question, version: 'questions-v2' }));
    duplicate[23] = { ...duplicate[23], id: 'q1' };
    expect(validateQuestionDraft({
      questionVersion: 'questions-v2', questions: duplicate, followUps,
    }).success).toBe(false);

    const wrongRule = questions.map((question) => ({ ...question, version: 'questions-v2' }));
    wrongRule[0] = { ...wrongRule[0], scoringDirection: 'forward' };
    expect(validateQuestionDraft({
      questionVersion: 'questions-v2', questions: wrongRule, followUps,
    }).success).toBe(false);

    const duplicateOrder = questions.map((question) => ({ ...question, version: 'questions-v2' }));
    duplicateOrder[1] = { ...duplicateOrder[1], order: 1 };
    expect(validateQuestionDraft({
      questionVersion: 'questions-v2', questions: duplicateOrder, followUps,
    }).success).toBe(false);
  });

  it('still requires one stable follow-up row per dimension in a draft', () => {
    expect(validateQuestionDraft({
      questionVersion: 'questions-v2',
      questions: questions.map((question) => ({ ...question, version: 'questions-v2' })),
      followUps: followUps.slice(0, 3),
    }).success).toBe(false);
    expect(validateQuestionDraft({
      questionVersion: 'questions-v2',
      questions: questions.map((question) => ({ ...question, version: 'questions-v2' })),
      followUps: [
        ...followUps.map((followUp) => ({ ...followUp, version: 'questions-v2' })),
        { ...followUps[0], active: false, version: 'questions-v2' },
      ],
    }).success).toBe(false);
  });

  it('allows reordered publication but requires result-safe active question and follow-up sets', () => {
    const reordered = questions.map((question) => ({
      ...question,
      order: question.order === 1 ? 2 : question.order === 2 ? 1 : question.order,
      version: 'questions-v2',
    }));
    const versionedFollowUps = followUps.map((followUp) => ({
      ...followUp,
      version: 'questions-v2',
    }));
    expect(validateQuestionPublication({
      questionVersion: 'questions-v2',
      questions: reordered,
      followUps: versionedFollowUps,
    }).success).toBe(true);
    expect(validateQuestionPublication({
      questionVersion: 'questions-v2',
      questions: reordered.map((question) => question.id === 'q1'
        ? { ...question, active: false }
        : question),
      followUps: versionedFollowUps,
    }).success).toBe(false);
    expect(validateQuestionPublication({
      questionVersion: 'questions-v2',
      questions: reordered,
      followUps: versionedFollowUps.map((followUp) => followUp.dimension === 'collection'
        ? { ...followUp, active: false }
        : followUp),
    }).success).toBe(false);
  });

  it('matches database copy bounds before invoking an RPC', () => {
    expect(validateQuestionDraft({
      questionVersion: 'questions-v2',
      questions: questions.map((question, index) => ({
        ...question,
        version: 'questions-v2',
        text: index === 0 ? { ...question.text, enGB: 'x'.repeat(1_001) } : question.text,
      })),
      followUps: followUps.map((followUp) => ({ ...followUp, version: 'questions-v2' })),
    }).success).toBe(false);
    expect(validateSettingsDraft({
      ...validSettings(),
      homeTitle: { zhCN: '标题', enGB: 'x'.repeat(501) },
    }).success).toBe(false);
  });

  it('fails safe when dynamic follow-ups are disabled but an attainable average is ambiguous', () => {
    expect(validateSettingsDraft({
      ...validSettings(), dynamicFollowUpEnabled: false,
    }).success).toBe(false);
    expect(validateSettingsDraft({
      ...validSettings(),
      lowerThreshold: 3.01,
      upperThreshold: 3.15,
      dynamicFollowUpEnabled: false,
    }).success).toBe(true);
  });

  it('requires coherent distinct versions when questions or scoring rules change', () => {
    expect(validateSettingsDraft({
      ...validSettings(),
      lowerThreshold: 2.7,
      acknowledgeScoringChange: true,
      currentLowerThreshold: 2.79,
      currentUpperThreshold: 3.21,
      currentScoringVersion: 'scoring-v1',
    }).success).toBe(false);
    expect(validateSettingsDraft({
      ...validSettings(),
      lowerThreshold: 2.7,
      scoringVersion: 'scoring-v2',
      acknowledgeScoringChange: true,
      currentLowerThreshold: 2.79,
      currentUpperThreshold: 3.21,
      currentScoringVersion: 'scoring-v1',
    }).success).toBe(true);
  });

  it('treats a dynamic follow-up toggle as a scoring-version change', () => {
    expect(validateSettingsDraft({
      ...validSettings(),
      lowerThreshold: 3.01,
      upperThreshold: 3.15,
      dynamicFollowUpEnabled: false,
      currentLowerThreshold: 3.01,
      currentUpperThreshold: 3.15,
      currentDynamicFollowUpEnabled: true,
      currentScoringVersion: 'scoring-v1',
    }).success).toBe(false);
    expect(validateSettingsDraft({
      ...validSettings(),
      lowerThreshold: 3.01,
      upperThreshold: 3.15,
      dynamicFollowUpEnabled: false,
      scoringVersion: 'scoring-v2',
      acknowledgeScoringChange: true,
      currentLowerThreshold: 3.01,
      currentUpperThreshold: 3.15,
      currentDynamicFollowUpEnabled: true,
      currentScoringVersion: 'scoring-v1',
    }).success).toBe(true);
  });
});

describe('assessment administration actions', () => {
  it('re-authorizes and applies Zod validation before every question draft write', async () => {
    const deps = dependencies();
    const invalid = questionForm();
    invalid.set('questions', '{bad json');

    await expect(saveQuestionDraft(null, invalid, deps.question)).resolves.toMatchObject({
      status: 'invalid',
    });
    expect(deps.authorize).toHaveBeenCalledOnce();
    expect(deps.rpc).not.toHaveBeenCalled();
  });

  it('saves all questions and follow-ups as one validated draft payload', async () => {
    const deps = dependencies();

    await expect(saveQuestionDraft(null, questionForm(), deps.question)).resolves.toMatchObject({
      status: 'success',
    });
    expect(deps.rpc).toHaveBeenCalledWith('save_assessment_question_draft', {
      p_question_version: 'questions-v2',
      p_questions: expect.any(Array),
      p_follow_ups: expect.any(Array),
    });
  });

  it('preserves reordered display positions and inactive rows in the draft RPC payload', async () => {
    const deps = dependencies();
    const form = questionForm();
    const reordered = questions.map((question) => ({
      ...question,
      order: question.order === 1 ? 2 : question.order === 2 ? 1 : question.order,
      active: question.id !== 'q1',
      version: 'questions-v2',
    }));
    const inactiveFollowUps = followUps.map((followUp) => ({
      ...followUp,
      active: followUp.dimension !== 'collection',
      version: 'questions-v2',
    }));
    form.set('questions', JSON.stringify(reordered));
    form.set('followUps', JSON.stringify(inactiveFollowUps));

    await expect(saveQuestionDraft(null, form, deps.question)).resolves.toMatchObject({
      status: 'success',
    });
    expect(deps.rpc).toHaveBeenCalledWith('save_assessment_question_draft', expect.objectContaining({
      p_questions: expect.arrayContaining([
        expect.objectContaining({ stable_key: 'q1', display_order: 2, active: false }),
        expect.objectContaining({ stable_key: 'q2', display_order: 1, active: true }),
      ]),
      p_follow_ups: expect.arrayContaining([
        expect.objectContaining({ stable_key: 'follow-up-collection', active: false }),
      ]),
    }));
  });

  it('requires scoring acknowledgement and a new scoring version before saving changed thresholds', async () => {
    const deps = dependencies();
    const form = settingsForm({ lowerThreshold: '2.7' });

    await expect(saveSettingsDraft(null, form, deps.settings)).resolves.toMatchObject({
      status: 'invalid',
      message: expect.stringMatching(/评分规则变化可能影响/),
    });
    expect(deps.authorize).toHaveBeenCalledOnce();
    expect(deps.rpc).not.toHaveBeenCalled();
  });

  it('publishes question, follow-up, settings, scoring and compatible profile versions atomically', async () => {
    const deps = dependencies();
    const form = settingsForm({
      acknowledgeCompletePublication: 'true',
    });

    await expect(publishAssessmentVersion(null, form, deps.settings)).resolves.toMatchObject({
      status: 'success',
    });
    expect(deps.authorize).toHaveBeenCalledOnce();
    expect(deps.rpc).toHaveBeenCalledTimes(1);
    expect(deps.rpc).toHaveBeenCalledWith('publish_assessment_version', {
      p_test_version: 'test-v2',
      p_question_version: 'questions-v2',
      p_scoring_version: 'scoring-v1',
      p_acknowledge_scoring_change: false,
    });
    expect(deps.revalidate).toHaveBeenCalledWith('/test');
    expect(deps.revalidate).toHaveBeenCalledWith('/result/[resultCode]', 'page');
  });

  it('allows a result-safe reordered question version through publication preflight', async () => {
    const deps = dependencies();
    deps.tables.questions[0].display_order = 2;
    deps.tables.questions[1].display_order = 1;

    await expect(publishAssessmentVersion(null, settingsForm({
      acknowledgeCompletePublication: 'true',
    }), deps.settings)).resolves.toMatchObject({ status: 'success' });
    expect(deps.rpc).toHaveBeenCalledWith('publish_assessment_version', expect.any(Object));
  });

  it('blocks a saved but result-unsafe inactive draft at publication preflight', async () => {
    const deps = dependencies();
    deps.tables.questions[0].active = false;

    await expect(publishAssessmentVersion(null, settingsForm({
      acknowledgeCompletePublication: 'true',
    }), deps.settings)).resolves.toMatchObject({ status: 'invalid' });
    expect(deps.rpc).not.toHaveBeenCalled();
  });

  it('does not call publication when the complete-version acknowledgement is absent', async () => {
    const deps = dependencies();

    await expect(publishAssessmentVersion(null, settingsForm(), deps.settings)).resolves.toMatchObject({
      status: 'invalid',
    });
    expect(deps.authorize).toHaveBeenCalledOnce();
    expect(deps.rpc).not.toHaveBeenCalled();
  });

  it('denies publication when the exact profile draft is incomplete', async () => {
    const deps = dependencies();
    deps.tables.saving_profiles.pop();

    await expect(publishAssessmentVersion(null, settingsForm({
      acknowledgeCompletePublication: 'true',
    }), deps.settings)).resolves.toMatchObject({ status: 'invalid' });
    expect(deps.rpc).not.toHaveBeenCalled();
  });

  it('reconciles a thrown RPC only when the exact captured draft ids are now published', async () => {
    const deps = dependencies();
    deps.rpc.mockImplementation(async () => {
      for (const rows of Object.values(deps.tables)) {
        for (const row of rows) row.status = row.status === 'draft' ? 'published' : 'archived';
      }
      throw new Error('connection lost after commit');
    });

    await expect(publishAssessmentVersion(null, settingsForm({
      acknowledgeCompletePublication: 'true',
    }), deps.settings)).resolves.toMatchObject({ status: 'success' });
  });

  it('keeps a thrown RPC outcome unknown when a different row was published', async () => {
    const deps = dependencies();
    deps.rpc.mockImplementation(async () => {
      for (const rows of Object.values(deps.tables)) {
        for (const row of rows) row.status = row.status === 'draft' ? 'published' : 'archived';
      }
      deps.tables.saving_profiles[0].id = 'replacement-profile-id';
      throw new Error('connection lost after commit');
    });

    await expect(publishAssessmentVersion(null, settingsForm({
      acknowledgeCompletePublication: 'true',
    }), deps.settings)).resolves.toMatchObject({
      status: 'error', message: expect.stringMatching(/unknown/i),
    });
  });
});
