import { z } from 'zod';

import { localeSchema } from '@/src/domain/types';

const localizedText = (max: number) => z.object({
  zhCN: z.string().trim().min(1).max(max),
  enGB: z.string().trim().min(1).max(max),
});

const versionSchema = z.string().trim().regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}$/);
const optionalThreshold = z.number().min(1).max(5).optional();
const thresholdsSchema = z.object({
  lowerThreshold: z.number().min(1).max(5),
  upperThreshold: z.number().min(1).max(5),
}).refine(
  ({ lowerThreshold, upperThreshold }) => lowerThreshold < upperThreshold,
  { message: 'Lower threshold must be less than upper threshold.', path: ['lowerThreshold'] },
);

const settingsDraftSchema = z.object({
  homeTitle: localizedText(500),
  homeDescription: localizedText(2000),
  disclaimer: localizedText(1000),
  resultCardSiteName: localizedText(200),
  lowerThreshold: z.number().min(1).max(5),
  upperThreshold: z.number().min(1).max(5),
  dynamicFollowUpEnabled: z.boolean(),
  anonymousCollectionEnabled: z.boolean(),
  maintenanceMode: z.boolean(),
  defaultLocale: localeSchema,
  testVersion: versionSchema,
  questionVersion: versionSchema,
  scoringVersion: versionSchema,
  acknowledgeScoringChange: z.boolean(),
  currentLowerThreshold: optionalThreshold,
  currentUpperThreshold: optionalThreshold,
  currentDynamicFollowUpEnabled: z.boolean().optional(),
  currentScoringVersion: versionSchema.optional(),
  currentQuestionVersion: versionSchema.optional(),
  currentTestVersion: versionSchema.optional(),
}).superRefine((settings, context) => {
  if (settings.lowerThreshold >= settings.upperThreshold) context.addIssue({
    code: 'custom', path: ['lowerThreshold'],
    message: 'Lower threshold must be less than upper threshold.',
  });
  if (!settings.dynamicFollowUpEnabled && Array.from(
    { length: 25 }, (_, index) => (index + 6) / 6,
  ).some((average) => average > settings.lowerThreshold && average < settings.upperThreshold)) {
    context.addIssue({
      code: 'custom', path: ['dynamicFollowUpEnabled'],
      message: 'Dynamic follow-ups cannot be disabled while an attainable average would need a tie-break.',
    });
  }
  const hasCurrentThresholds = settings.currentLowerThreshold !== undefined
    && settings.currentUpperThreshold !== undefined;
  const scoringChanged = (hasCurrentThresholds && (
    settings.lowerThreshold !== settings.currentLowerThreshold
    || settings.upperThreshold !== settings.currentUpperThreshold
  )) || (
    settings.currentDynamicFollowUpEnabled !== undefined
    && settings.dynamicFollowUpEnabled !== settings.currentDynamicFollowUpEnabled
  );
  if (scoringChanged && !settings.acknowledgeScoringChange) context.addIssue({
    code: 'custom', path: ['acknowledgeScoringChange'],
    message: '评分规则变化可能影响不同版本结果的可比较性。',
  });
  if (scoringChanged && settings.scoringVersion === settings.currentScoringVersion) {
    context.addIssue({
      code: 'custom', path: ['scoringVersion'],
      message: 'Changed thresholds require a new scoring version.',
    });
  }
  const questionChanged = settings.currentQuestionVersion !== undefined
    && settings.questionVersion !== settings.currentQuestionVersion;
  if ((scoringChanged || questionChanged) && settings.testVersion === settings.currentTestVersion) {
    context.addIssue({
      code: 'custom', path: ['testVersion'],
      message: 'Question or scoring changes require a new test version.',
    });
  }
});

export type SettingsDraft = z.infer<typeof settingsDraftSchema>;
export function validateThresholds(value: unknown) {
  return thresholdsSchema.safeParse(value);
}
export function validateSettingsDraft(value: unknown) {
  return settingsDraftSchema.safeParse(value);
}
