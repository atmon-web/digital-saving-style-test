import path from 'node:path';

import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';

import {
  installDeterministicRandom,
  seedCompletedCoreSession,
  startAssessment,
} from './helpers';

test('keeps protected administrator routes unavailable to an anonymous browser', async ({ page }) => {
  await page.goto('/admin/profiles');
  await expect(page).toHaveURL(/\/admin\/login\?/);
  await expect(page.getByRole('heading', { name: 'Secure sign in' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'All 16 saving styles' })).toHaveCount(0);
});

test('associates invalid login input with a generic form error', async ({ page }) => {
  await page.goto('/admin/login');
  await page.getByLabel('Email address').fill('not-an-email');
  await page.getByRole('button', { name: 'Send secure sign-in link' }).click();
  await expect(page.getByLabel('Email address')).toHaveAttribute('aria-invalid', 'true');
  await expect(page.locator('#admin-login-message')).toContainText('There is a problem with the form.');
});

const liveAdminEnabled = process.env.LIVE_SUPABASE_ADMIN_E2E === '1';
const adminStorageState = process.env.PLAYWRIGHT_ADMIN_STORAGE_STATE;

test.describe('live Supabase administrator publication gate', () => {
  test.describe.configure({ retries: 0, mode: 'serial' });
  test.skip(
    !liveAdminEnabled || !adminStorageState,
    'Requires LIVE_SUPABASE_ADMIN_E2E=1 and an approved admin PLAYWRIGHT_ADMIN_STORAGE_STATE file.',
  );
  test.use({ storageState: adminStorageState ?? { cookies: [], origins: [] } });

  test('edits, previews, uploads and publishes a complete seeded draft', async ({ page }) => {
    const code = process.env.PLAYWRIGHT_ADMIN_PROFILE_CODE ?? 'AAAA';
    const marker = `E2E published ${code} local fixture`;
    await page.goto(`/admin/profiles/${code}`);
    await expect(page.getByRole('heading', { name: new RegExp(code) })).toBeVisible();

    const axe = await new AxeBuilder({ page }).analyze();
    expect(axe.violations.filter((item) => item.impact === 'serious' || item.impact === 'critical')).toEqual([]);

    await page.getByRole('tab', { name: 'English' }).click();
    await page.getByLabel('English name').fill(marker);

    const fileInput = page.getByLabel('Replacement image');
    await fileInput.setInputFiles({ name: 'not-an-image.txt', mimeType: 'text/plain', buffer: Buffer.from('not an image') });
    await page.getByRole('button', { name: 'Upload replacement' }).click();
    await expect(page.getByRole('alert')).toContainText('Use a PNG, JPEG or WebP image.');

    await fileInput.setInputFiles(path.join(process.cwd(), 'public/images/profiles/original/1.png'));
    await page.getByRole('button', { name: 'Upload replacement' }).click();
    await expect(page.getByRole('status')).toContainText('Image uploaded.');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page.getByRole('status')).toContainText(/Draft .* saved\./);

    await page.getByRole('link', { name: 'Preview draft' }).click();
    await expect(page.getByRole('status')).toContainText('Administrator preview only');
    await expect(page.getByRole('heading', { name: marker })).toBeVisible();
    await page.goBack();

    await page.getByRole('checkbox', { name: 'I understand this publishes the complete profile version.' }).check();
    await page.getByRole('button', { name: 'Publish version' }).click();
    await expect(page.getByRole('status')).toContainText(/are now public\./);

    await page.goto(`/result/${code}`);
    await expect(page.getByRole('heading', { name: marker })).toBeVisible();
  });
});

const liveNonAdminEnabled = process.env.LIVE_SUPABASE_NON_ADMIN_E2E === '1';
const nonAdminStorageState = process.env.PLAYWRIGHT_NON_ADMIN_STORAGE_STATE;

test.describe('live Supabase non-administrator boundary', () => {
  test.describe.configure({ retries: 0, mode: 'serial' });
  test.skip(
    !liveNonAdminEnabled || !nonAdminStorageState,
    'Requires the generated non-admin state from the guarded local Supabase fixture.',
  );
  test.use({ storageState: nonAdminStorageState ?? { cookies: [], origins: [] } });

  test('denies an authenticated user who is absent from admin_profiles', async ({ page }) => {
    await page.goto('/admin/profiles');
    await expect(page).toHaveURL(/\/admin\/profiles$/);
    await expect(page.getByRole('alert')).toHaveText('Access denied.');
    await expect(page.getByRole('heading', { name: 'All 16 saving styles' })).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Save draft' })).toHaveCount(0);
  });
});

test.describe('live consented anonymous submission gate', () => {
  test.describe.configure({ retries: 0, mode: 'serial' });
  test.skip(
    process.env.LIVE_SUPABASE_ANONYMOUS_E2E !== '1',
    'Requires LIVE_SUPABASE_ANONYMOUS_E2E=1 and published anonymous collection enabled in the test project.',
  );

  test('does not submit until the separate consent control is checked', async ({ page }) => {
    await installDeterministicRandom(page);
    await startAssessment(page);
    await seedCompletedCoreSession(page, {
      collection: 'A', organization: 'A', retention: 'A', revisiting: 'A',
    });
    await page.goto('/calculating');
    await page.getByRole('button', { name: '跳过等待' }).click();
    await expect(page).toHaveURL(/\/result\/AAAA$/);

    const consent = page.getByRole('checkbox', { name: /我同意匿名分享上述数据/ });
    const submit = page.getByRole('button', { name: '分享匿名结果' });
    await expect(consent).not.toBeChecked();
    await expect(submit).toBeDisabled();

    let submissionRequests = 0;
    page.on('request', (request) => {
      if (request.method() === 'POST' && request.url().endsWith('/api/anonymous-results')) {
        submissionRequests += 1;
      }
    });
    expect(submissionRequests).toBe(0);

    await consent.check();
    const responsePromise = page.waitForResponse((response) => (
      response.request().method() === 'POST'
      && response.url().endsWith('/api/anonymous-results')
    ));
    await submit.click();
    const response = await responsePromise;
    expect(response.ok()).toBe(true);
    expect(submissionRequests).toBe(1);
    await expect(page.getByRole('status')).toContainText('谢谢。你的匿名结果已分享。');
  });
});
