import { expect, test } from '@playwright/test';

import {
  answerAllFollowUps,
  answerCoreQuestions,
  expectCompletedShareCardPng,
  installDeterministicRandom,
  readSession,
  startAssessment,
} from './helpers';

test('completes the Chinese assessment, downloads AAAA, and starts a new order', async ({ page }) => {
  await installDeterministicRandom(page);
  const firstSession = await startAssessment(page);

  await answerCoreQuestions(page, 1);
  await answerAllFollowUps(page, 'A');
  await page.getByRole('button', { name: '跳过等待' }).click();

  await expect(page).toHaveURL(/\/result\/AAAA$/);
  await expect(page.getByRole('heading', { name: '数字仓鼠' })).toBeVisible();
  await expect(page.getByRole('meter')).toHaveCount(4);
  for (const meter of await page.getByRole('meter').all()) {
    await expect(meter).toHaveAttribute('aria-valuenow', '49');
  }

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: '分享或下载结果图' }).click();
  const download = await downloadPromise;
  await expectCompletedShareCardPng(download, 'digital-saving-style-AAAA-zh-CN.png');

  await page.getByRole('link', { name: '返回首页' }).click();
  await page.getByRole('button', { name: '开始探索我的保存模式' }).click();
  const secondSession = await readSession(page);
  expect(secondSession.id).not.toBe(firstSession.id);
  expect(secondSession.questionOrder).not.toEqual(firstSession.questionOrder);
});
