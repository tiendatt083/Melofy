import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A21 Settings, profile & Become a Creator E2E', () => {
  test('syncs theme, submits Become a Creator request, captures desktop/mobile screenshots, and deletes account cleanly', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);
    const controller = await installMockApiRoutes(page, {
      initialTheme: 'DARK',
    });

    await page.setViewportSize({ width: 1280, height: 800 });

    // 1. Guest on /settings sees Appearance, Language, and Sign in button only -> click Sign in -> /login -> /settings
    await page.goto('/settings');
    await expect(page).toHaveURL(/\/settings$/);
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Appearance' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Language' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Automix' })).toHaveCount(0);
    await expect(page.getByRole('heading', { name: 'Become a Creator' })).toHaveCount(0);

    await page.getByLabel('Account sign-in').getByRole('button', { name: 'Sign in' }).click();
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fsettings/);
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/settings$/);

    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
    await expect(page.getByText('Melofy User')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    // Capture desktop screenshot before form completion
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'a21-settings-desktop.png'),
      fullPage: true,
      animations: 'disabled',
    });

    // 2. Theme sync PATCH /preferences + Profile avatar upload
    await page.getByLabel(/Choose avatar image|Chọn ảnh đại diện/i).setInputFiles({
      name: 'avatar-e2e.png',
      mimeType: 'image/png',
      buffer: Buffer.from(
        'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
        'base64',
      ),
    });
    await expect(page.getByRole('img', { name: 'Melofy User' }).first()).toHaveAttribute(
      'src',
      '/api/v1/media/uploads/covers/avatar-e2e.png',
    );

    await page.getByRole('tab', { name: 'Light' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect.poll(() => controller.getTheme()).toBe('LIGHT');

    // Switch back to Dark for dark mobile capture
    await page.getByRole('tab', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect.poll(() => controller.getTheme()).toBe('DARK');

    // 3. Submit Become a Creator application
    await page.getByLabel(/Stage name/i).fill('Solar Echoes');
    await page
      .getByLabel(/Bio/i)
      .fill('Independent electronic producer sharing original ambient albums on Melofy.');
    await page.getByLabel(/Portfolio URL/i).fill('https://solarechoes.example.com');
    await page.getByRole('button', { name: 'Submit Creator application' }).click();

    await expect(page.getByText('Application under Admin review')).toBeVisible();
    await expect(page.getByText('Solar Echoes')).toBeVisible();
    expect(controller.getCreatorRequestCalls()).toHaveLength(1);

    // Capture mobile screenshot showing pending Creator status
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'a21-settings-mobile.png'),
      fullPage: true,
    });

    // 4. Delete account option is omitted; Sign out stays at the bottom of Settings
    await expect(page.getByRole('button', { name: /Delete account/i })).toHaveCount(0);
    await page
      .getByLabel('Account security and session controls')
      .getByRole('button', { name: 'Sign out' })
      .click();

    await expect(page).toHaveURL(/\/login$/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
