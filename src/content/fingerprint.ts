import type { SeedContent } from '@/src/domain/types';

function canonicalContent(content: SeedContent) {
  return {
    settings: {
      testVersion: content.settings.testVersion,
      questionVersion: content.settings.questionVersion,
      scoringVersion: content.settings.scoringVersion,
      lowerThreshold: content.settings.lowerThreshold,
      upperThreshold: content.settings.upperThreshold,
      dynamicFollowUpEnabled: content.settings.dynamicFollowUpEnabled,
    },
    questions: [...content.questions]
      .sort((left, right) => left.id.localeCompare(right.id, 'en', { numeric: true })),
    followUps: [...content.followUps]
      .sort((left, right) => left.dimension.localeCompare(right.dimension)),
    profiles: [...content.profiles]
      .sort((left, right) => left.code.localeCompare(right.code))
      .map((profile) => {
        const { published, ...resultDefiningProfile } = profile;
        void published;
        return resultDefiningProfile;
      }),
  };
}

function hashText(value: string): string {
  let first = 0x811c9dc5;
  let second = 0x9e3779b9;

  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    first = Math.imul(first ^ code, 0x01000193);
    second = Math.imul(second ^ code, 0x85ebca6b);
  }

  return `${(first >>> 0).toString(16).padStart(8, '0')}${(second >>> 0)
    .toString(16)
    .padStart(8, '0')}`;
}

export function createContentFingerprint(content: SeedContent): string {
  const canonical = JSON.stringify(canonicalContent(content));
  return `content-v1-${canonical.length}-${hashText(canonical)}`;
}
