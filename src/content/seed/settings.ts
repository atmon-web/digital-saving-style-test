import { testSettingsSchema, type TestSettings } from '@/src/domain/types';

export const settings: TestSettings = testSettingsSchema.parse({
  lowerThreshold: 2.79,
  upperThreshold: 3.21,
  dynamicFollowUpEnabled: true,
  anonymousCollectionEnabled: false,
  defaultLocale: 'zh-CN',
  testVersion: 'v1',
  questionVersion: 'v1',
  scoringVersion: 'v1',
});
