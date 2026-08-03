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
});
