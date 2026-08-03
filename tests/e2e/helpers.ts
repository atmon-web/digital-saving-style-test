import AxeBuilder from '@axe-core/playwright';
import { readFile } from 'node:fs/promises';
import { expect, type Download, type Page } from '@playwright/test';
import sharp from 'sharp';

export const SESSION_STORAGE_KEY = 'digital-saving-style/session/v1';

export interface BrowserAssessmentSession {
  id: string;
  questionOrder: string[];
  answers: Record<string, number>;
  followUpAnswers: Record<string, 'A' | 'B'>;
  currentIndex: number;
  revision: number;
  updatedAt: string;
}

export async function installDeterministicRandom(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const storageKey = 'digital-saving-style/e2e-random-state';
    let state = 0x5eed1234;
    try {
      const persisted = Number.parseInt(sessionStorage.getItem(storageKey) ?? '', 10);
      if (Number.isFinite(persisted)) state = persisted >>> 0;
    } catch {
      // about:blank and locked-down documents may not expose sessionStorage.
    }
    Math.random = () => {
      state = (state + 0x6d2b79f5) >>> 0;
      try {
        sessionStorage.setItem(storageKey, String(state));
      } catch {
        // The deterministic in-document sequence remains available.
      }
      let value = state;
      value = Math.imul(value ^ (value >>> 15), value | 1);
      value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
      return ((value ^ (value >>> 14)) >>> 0) / 4_294_967_296;
    };
  });
}

export async function startAssessment(page: Page, locale: 'zh-CN' | 'en-GB' = 'zh-CN') {
  await page.goto('/');
  if (locale === 'en-GB') await page.getByRole('button', { name: 'English' }).click();
  await page.getByRole('button', {
    name: locale === 'zh-CN' ? '开始探索我的保存模式' : 'Discover My Saving Style',
  }).click();
  await expect(page).toHaveURL(/\/test$/);
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '1');
  return readSession(page);
}

export async function readSession(page: Page): Promise<BrowserAssessmentSession> {
  await expect.poll(() => page.evaluate((key) => localStorage.getItem(key), SESSION_STORAGE_KEY)).not.toBeNull();
  return page.evaluate((key) => JSON.parse(localStorage.getItem(key)!) as BrowserAssessmentSession, SESSION_STORAGE_KEY);
}

export async function answerCoreQuestions(
  page: Page,
  answer: 1 | 2 | 3 | 4 | 5,
  startIndex = 0,
): Promise<void> {
  for (let index = startIndex; index < 24; index += 1) {
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', String(index + 1));
    await page.getByRole('radio').nth(answer - 1).check();
    const next = page.getByRole('button', {
      name: index === 23 ? /^(完成题目|Finish questions)$/ : /^(下一题|Next)$/,
    });
    await expect(next).toBeEnabled();
    await next.click();
  }
  await expect(page).toHaveURL(/\/follow-up$/);
}

export async function answerAllFollowUps(page: Page, side: 'A' | 'B'): Promise<void> {
  for (let index = 0; index < 4; index += 1) {
    await expect(page.getByText(`${index + 1} / 4`, { exact: true })).toBeVisible();
    await page.locator('section').getByRole('button').nth(side === 'A' ? 0 : 1).click();
  }
  await expect(page).toHaveURL(/\/calculating$/);
}

export async function seedCompletedCoreSession(
  page: Page,
  followUpAnswers: Record<string, 'A' | 'B'> = {},
): Promise<void> {
  await page.evaluate(({ key, followUps }) => {
    const session = JSON.parse(localStorage.getItem(key)!) as BrowserAssessmentSession;
    session.answers = Object.fromEntries(session.questionOrder.map((id) => [id, 3]));
    session.followUpAnswers = followUps;
    session.currentIndex = 23;
    session.revision += 25 + Object.keys(followUps).length;
    session.updatedAt = new Date().toISOString();
    localStorage.setItem(key, JSON.stringify(session));
  }, { key: SESSION_STORAGE_KEY, followUps: followUpAnswers });
}

export async function expectNoSeriousAxeViolations(page: Page): Promise<void> {
  const results = await new AxeBuilder({ page }).analyze();
  const serious = results.violations.filter(
    (violation) => violation.impact === 'serious' || violation.impact === 'critical',
  );
  expect(serious, serious.map((violation) => (
    `${violation.id}: ${violation.help}\n${violation.nodes.map((node) => node.target.join(' ')).join('\n')}`
  )).join('\n\n')).toEqual([]);
}

export async function expectCompletedShareCardPng(
  download: Download,
  expectedFilename: string,
): Promise<void> {
  expect(await download.failure()).toBeNull();
  expect(download.suggestedFilename()).toBe(expectedFilename);
  const downloadedPath = await download.path();
  expect(downloadedPath).not.toBeNull();
  const bytes = await readFile(downloadedPath!);
  expect([...bytes.subarray(0, 8)]).toEqual([137, 80, 78, 71, 13, 10, 26, 10]);
  const metadata = await sharp(bytes).metadata();
  expect(metadata).toMatchObject({ format: 'png', width: 1080, height: 1350 });
}
