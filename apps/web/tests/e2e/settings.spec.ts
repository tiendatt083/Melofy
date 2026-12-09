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

    // 1. AuthGuard -> sign in -> /settings
    await page.goto('/settings');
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

    // 2. Theme sync PATCH /preferences
    await page.getByRole('tab', { name: 'Light' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(controller.getTheme()).toBe('LIGHT');

    // Switch back to Dark for dark mobile capture
    await page.getByRole('tab', { name: 'Dark' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    expect(controller.getTheme()).toBe('DARK');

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

    // 4. Delete account modal -> requires DELETE -> 204 redirects to /login
    await page.getByRole('button', { name: 'Delete account' }).click();
    const confirmDeleteBtn = page.getByRole('button', { name: 'Permanently delete account' });
    await expect(confirmDeleteBtn).toBeDisabled();

    await page.getByLabel(/Type DELETE to confirm/i).fill('DELETE');
    await expect(confirmDeleteBtn).toBeEnabled();
    await confirmDeleteBtn.click();

    await expect(page).toHaveURL(/\/login$/);
    expect(controller.getDeleteUserCalls()).toEqual([{ confirmText: 'DELETE' }]);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('shows 403 REAUTH_REQUIRED prompt and /login link during account deletion', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page, [401, 403]);
    await installMockApiRoutes(page, {
      reauthRequiredForDelete: true,
    });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/settings');
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/settings$/);

    await page.getByRole('button', { name: 'Delete account' }).click();
    await page.getByLabel(/Type DELETE to confirm/i).fill('DELETE');
    await page.getByRole('button', { name: 'Permanently delete account' }).click();

    await expect(page.getByText('Please sign in again to confirm account deletion')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Sign in again' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2Fsettings',
    );

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
