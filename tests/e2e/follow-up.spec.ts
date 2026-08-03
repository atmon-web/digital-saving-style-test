import { expect, test } from '@playwright/test';

import {
  installDeterministicRandom,
  seedCompletedCoreSession,
  startAssessment,
} from './helpers';

test('presents multiple ambiguous dimensions in the fixed dimension order', async ({ page }) => {
  await installDeterministicRandom(page);
  await startAssessment(page);
  await seedCompletedCoreSession(page);
  await page.goto('/follow-up');

  const prompts = [
    '你在网上看到一份很长的灵感合集',
    '你刚刚为一个新项目下载了很多图片和文件',
    '你发现一个已经一年没有打开的旧项目文件夹',
    '你突然有了一段空闲时间',
  ];
  for (let index = 0; index < prompts.length; index += 1) {
    await expect(page.getByText(new RegExp(prompts[index]))).toBeVisible();
    await expect(page.getByText(`${index + 1} / 4`, { exact: true })).toBeVisible();
    await page.locator('section').getByRole('button').nth(index % 2 === 0 ? 0 : 1).click();
  }
  await expect(page).toHaveURL(/\/calculating$/);
});
