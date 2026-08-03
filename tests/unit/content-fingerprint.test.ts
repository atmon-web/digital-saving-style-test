import { describe, expect, it } from 'vitest';

import { createContentFingerprint } from '@/src/content/fingerprint';
import { seedContent } from '@/src/content/seed';

describe('content fingerprint', () => {
  it('is deterministic across equivalent collection ordering', () => {
    const reordered = {
      ...seedContent,
      questions: [...seedContent.questions].reverse(),
      followUps: [...seedContent.followUps].reverse(),
      profiles: [...seedContent.profiles].reverse(),
    };

    expect(createContentFingerprint(reordered)).toBe(createContentFingerprint(seedContent));
  });

  it('changes when same-version assessment content or scoring inputs drift', () => {
    const changedQuestion = {
      ...seedContent,
      questions: seedContent.questions.map((question) => question.id === 'q1'
        ? { ...question, text: { ...question.text, enGB: 'Changed same-version wording' } }
        : question),
    };
    const changedThresholds = {
      ...seedContent,
      settings: { ...seedContent.settings, lowerThreshold: 2.5 },
    };

    expect(createContentFingerprint(changedQuestion)).not.toBe(createContentFingerprint(seedContent));
    expect(createContentFingerprint(changedThresholds)).not.toBe(createContentFingerprint(seedContent));
  });

  it('changes when the published display order changes', () => {
    const reorderedDisplay = {
      ...seedContent,
      questions: seedContent.questions.map((question) => ({
        ...question,
        order: question.order === 1 ? 2 : question.order === 2 ? 1 : question.order,
      })),
    };

    expect(createContentFingerprint(reorderedDisplay)).not.toBe(createContentFingerprint(seedContent));
  });

  it('ignores operational and display-only settings that do not change assessment compatibility', () => {
    const operationalChange = {
      ...seedContent,
      settings: {
        ...seedContent.settings,
        homeTitle: { zhCN: '新标题', enGB: 'New title' },
        homeDescription: { zhCN: '新说明', enGB: 'New description' },
        disclaimer: { zhCN: '新声明', enGB: 'New disclaimer' },
        resultCardSiteName: { zhCN: '新站名', enGB: 'New site name' },
        maintenanceMode: !seedContent.settings.maintenanceMode,
        anonymousCollectionEnabled: !seedContent.settings.anonymousCollectionEnabled,
        defaultLocale: seedContent.settings.defaultLocale === 'zh-CN' ? 'en-GB' as const : 'zh-CN' as const,
      },
    };

    expect(createContentFingerprint(operationalChange)).toBe(createContentFingerprint(seedContent));
  });
});
