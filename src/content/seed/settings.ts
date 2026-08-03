import { testSettingsSchema, type TestSettings } from '@/src/domain/types';

export const settings: TestSettings = testSettingsSchema.parse({
  homeTitle: {
    zhCN: '你如何与保存下来的数字内容相处？',
    enGB: 'How do you relate to the digital things you save?',
  },
  homeDescription: {
    zhCN: '用 24 个轻松的问题，看看你收集、整理、留存和重新使用数字内容时更自然的倾向。',
    enGB: 'Twenty-four gentle questions explore how you naturally collect, organise, retain and revisit digital content.',
  },
  disclaimer: {
    zhCN: '这不是医学或心理诊断。',
    enGB: 'This is not a medical or psychological diagnosis.',
  },
  resultCardSiteName: { zhCN: '数字保存模式测试', enGB: 'Digital Saving Style Test' },
  lowerThreshold: 2.79,
  upperThreshold: 3.21,
  dynamicFollowUpEnabled: true,
  anonymousCollectionEnabled: false,
  maintenanceMode: false,
  defaultLocale: 'zh-CN',
  testVersion: 'v1',
  questionVersion: 'v1',
  scoringVersion: 'v1',
});
