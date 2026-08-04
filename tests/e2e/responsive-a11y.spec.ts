import { expect, test, type Locator } from '@playwright/test';

import {
  expectNoSeriousAxeViolations,
  installDeterministicRandom,
  SESSION_STORAGE_KEY,
  seedCompletedCoreSession,
  startAssessment,
} from './helpers';

async function renderedLineCount(locator: Locator): Promise<number> {
  return locator.evaluate((element) => {
    const range = document.createRange();
    range.selectNodeContents(element);
    return new Set(Array.from(range.getClientRects()).map((rect) => Math.round(rect.y))).size;
  });
}

test('keeps the assessment usable at 360px and constrained at 1440px', async ({ page }, testInfo) => {
  await installDeterministicRandom(page);
  await startAssessment(page);
  const viewport = page.viewportSize()!;

  const main = page.locator('main');
  const mainBox = await main.boundingBox();
  expect(mainBox).not.toBeNull();

  if (testInfo.project.name === 'chromium-mobile') {
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(0);
    await expect(page.locator('fieldset')).toHaveCount(1);
    await page.getByRole('radio').nth(2).check();
    const actions = page.getByRole('navigation', { name: '题目导航' });
    await actions.scrollIntoViewIfNeeded();
    const actionBox = await actions.boundingBox();
    expect(actionBox).not.toBeNull();
    expect(actionBox!.x).toBeGreaterThanOrEqual(0);
    expect(actionBox!.x + actionBox!.width).toBeLessThanOrEqual(viewport.width);
    expect(actionBox!.y).toBeGreaterThanOrEqual(0);
    expect(actionBox!.y + actionBox!.height).toBeLessThanOrEqual(viewport.height);
    const next = actions.getByRole('button').last();
    const isHitTarget = await next.evaluate((button) => {
      const box = button.getBoundingClientRect();
      const hit = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
      return hit !== null && button.contains(hit);
    });
    expect(isHitTarget).toBe(true);
    await next.click();
    await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
  } else {
    expect(mainBox!.width).toBeLessThanOrEqual(760);
  }
});

test('keeps the completed result inside the mobile viewport', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium-mobile');

  await installDeterministicRandom(page);
  await startAssessment(page);
  await seedCompletedCoreSession(page, {
    collection: 'A', organization: 'A', retention: 'A', revisiting: 'A',
  });
  await page.goto('/calculating');
  await page.getByRole('button', { name: '跳过等待' }).click();
  await expect(page).toHaveURL(/\/result\/AAAA$/);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  const layout = await page.evaluate(() => ({
    viewportWidth: window.innerWidth,
    documentWidth: document.documentElement.scrollWidth,
    bodyWidth: document.body.scrollWidth,
    scrollX: window.scrollX,
  }));
  const captureSurface = await page.locator('[data-result-code="AAAA"]').evaluate((card) => {
    const surface = card.parentElement!;
    const box = surface.getBoundingClientRect();
    const style = getComputedStyle(surface);
    return {
      left: box.left,
      right: box.right,
      width: box.width,
      height: box.height,
      overflowX: style.overflowX,
      overflowY: style.overflowY,
    };
  });

  expect(layout.documentWidth).toBeLessThanOrEqual(layout.viewportWidth);
  expect(layout.bodyWidth).toBeLessThanOrEqual(layout.viewportWidth);
  expect(layout.scrollX).toBe(0);
  expect(captureSurface.left).toBeGreaterThanOrEqual(0);
  expect(captureSurface.right).toBeLessThanOrEqual(layout.viewportWidth);
  expect(captureSurface.width).toBeLessThanOrEqual(1);
  expect(captureSurface.height).toBeLessThanOrEqual(1);
  expect(captureSurface.overflowX).toBe('hidden');
  expect(captureSurface.overflowY).toBe('hidden');
});

test('keeps short Chinese and English questions on one line at desktop width', async ({ page }, testInfo) => {
  test.skip(testInfo.project.name === 'chromium-mobile');

  await installDeterministicRandom(page);
  const session = await startAssessment(page);

  const legend = page.locator('legend');
  const showQuestion = async (questionId: string) => {
    await page.evaluate(({ key, index }) => {
      const current = JSON.parse(localStorage.getItem(key)!);
      current.currentIndex = index;
      localStorage.setItem(key, JSON.stringify(current));
    }, { key: SESSION_STORAGE_KEY, index: session.questionOrder.indexOf(questionId) });
    await page.reload();
  };

  await showQuestion('q3');
  await expect(legend).toHaveText('文件最后放在哪里，通常取决于当时哪里最顺手。');
  const chineseLines = await renderedLineCount(legend);

  await showQuestion('q6');
  await page.getByRole('button', { name: 'English' }).click();
  await expect(legend).toHaveText('Once I save something, I rarely open it again.');
  const englishLines = await renderedLineCount(legend);

  expect({ chineseLines, englishLines }).toEqual({ chineseLines: 1, englishLines: 1 });
});

test('answers and advances with keyboard controls only', async ({ page }) => {
  await installDeterministicRandom(page);
  await startAssessment(page);
  await page.keyboard.press('3');
  await expect(page.getByRole('radio').nth(2)).toBeChecked();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('radio').nth(3)).toBeChecked();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '2');
});

test('has no serious or critical axe violations on public and login routes', async ({ page }) => {
  await installDeterministicRandom(page);
  await page.goto('/');
  await expectNoSeriousAxeViolations(page);

  await page.getByRole('button', { name: '开始探索我的保存模式' }).click();
  await expect(page.getByRole('progressbar')).toBeVisible();
  await expectNoSeriousAxeViolations(page);

  await seedCompletedCoreSession(page);
  await page.goto('/follow-up');
  await expect(page.getByRole('heading', { name: '还差一点点' })).toBeVisible();
  await expectNoSeriousAxeViolations(page);

  await seedCompletedCoreSession(page, {
    collection: 'A', organization: 'A', retention: 'A', revisiting: 'A',
  });
  await page.goto('/calculating');
  await page.getByRole('button', { name: '跳过等待' }).click();
  await expect(page).toHaveURL(/\/result\/AAAA$/);
  await expectNoSeriousAxeViolations(page);

  await page.goto('/admin/login');
  await expect(page.getByRole('heading', { name: 'Secure sign in' })).toBeVisible();
  await expectNoSeriousAxeViolations(page);
});

test('honours reduced-motion preference during the calculation transition', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await installDeterministicRandom(page);
  await startAssessment(page);
  await seedCompletedCoreSession(page, {
    collection: 'A', organization: 'A', retention: 'A', revisiting: 'A',
  });
  await page.goto('/calculating');
  const duration = await page.locator('.calm-loader').evaluate(
    (element) => getComputedStyle(element).animationDuration,
  );
  expect(Number.parseFloat(duration)).toBeLessThanOrEqual(0.01);
});

test('returns a localized 404 with home and retest recovery for an invalid result code', async ({ page }) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'English' }).click();

  const response = await page.goto('/result/ZZZZ');

  expect(response?.status()).toBe(404);
  await expect(page.getByRole('heading', { name: 'We could not find that result' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'Back to the start' })).toHaveAttribute('href', '/');
  await expect(page.getByRole('link', { name: 'Retake the assessment' })).toHaveAttribute('href', '/test');
});
