import { expect, test } from '@playwright/test';

import {
  answerAllFollowUps,
  answerCoreQuestions,
  expectCompletedShareCardPng,
  installDeterministicRandom,
  readSession,
  startAssessment,
} from './helpers';

test('retains the first answer when switching to English and completes BBBB', async ({ page }) => {
  await installDeterministicRandom(page);
  const firstSession = await startAssessment(page);

  await page.getByRole('radio').nth(4).check();
  await page.getByRole('button', { name: 'English' }).click();
  await expect(page.locator('html')).toHaveAttribute('lang', 'en-GB');
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  await expect(page.getByRole('radio', { name: 'Very much like me' })).toBeChecked();
  await page.getByRole('button', { name: 'Next', exact: true }).click();

  await answerCoreQuestions(page, 5, 1);
  await answerAllFollowUps(page, 'B');
  await page.getByRole('button', { name: 'Skip the wait' }).click();

  await expect(page).toHaveURL(/\/result\/BBBB$/);
  await expect(page.getByRole('heading', { name: 'Digital Curator' })).toBeVisible();
  await expect(page.getByRole('meter')).toHaveCount(4);
  for (const meter of await page.getByRole('meter').all()) {
    await expect(meter).toHaveAttribute('aria-valuenow', '51');
  }

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Share or download result image' }).click();
  const download = await downloadPromise;
  await expectCompletedShareCardPng(download, 'digital-saving-style-BBBB-en-GB.png');

  await page.getByRole('link', { name: 'Back to the start' }).click();
  await page.getByRole('button', { name: 'Discover My Saving Style' }).click();
  const secondSession = await readSession(page);
  expect(secondSession.id).not.toBe(firstSession.id);
  expect(secondSession.questionOrder).not.toEqual(firstSession.questionOrder);
});
