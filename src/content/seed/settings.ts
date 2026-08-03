import { testSettingsSchema, type TestSettings } from '@/src/domain/types';

export const settings: TestSettings = testSettingsSchema.parse({
  homeTitle: {
    zhCN: '你如何与自己保存的数字内容相处？',
    enGB: 'How Do You Live with the Digital Things You Save?',
  },
  homeDescription: {
    zhCN: '用 24 个轻松的问题，了解你在收集、整理、留存和重新使用数字内容时最自然的倾向，并帮助你建立更有意识、更负责任的数字保存习惯。',
    enGB: 'Answer 24 light-touch questions to discover your natural tendencies when collecting, organising, keeping and revisiting digital content, and learn how to develop more mindful and responsible digital saving habits.',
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
