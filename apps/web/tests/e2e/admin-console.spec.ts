import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { DEMO_TRACKS } from '@melofy/shared';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A23 Admin Moderation & RBAC UI (/admin) E2E', () => {
  test('denies CREATOR role from /admin with 403 Access denied', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);
    await installMockApiRoutes(page, {
      devDemoDefaultRole: 'CREATOR',
    });

    await page.goto('/admin');
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fadmin/);
    await page.getByRole('button', { name: /Continue demo account/i }).click();

    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
    await expect(page.getByText(/Your account role \(CREATOR\)/i)).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('ADMIN moderates tracks, reviews Creator requests, governs user roles, and captures screenshots', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page, [401, 409]);
    await installMockApiRoutes(page, {
      devDemoDefaultRole: 'ADMIN',
      initialTheme: 'DARK',
    });

    const firstTrack = DEMO_TRACKS[0]!;
    const secondTrack = DEMO_TRACKS[1]!;

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/admin');
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/admin$/);
    await expect(page.getByRole('heading', { name: 'Admin Console' })).toBeVisible();

    // 1. Track Moderation: Play, Hide -> filter Hidden -> Restore -> Delete permanently
    await expect(page.getByText(firstTrack.title)).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'a23-admin-desktop.png'),
      fullPage: true,
      animations: 'disabled',
    });

    await page.getByRole('button', { name: `Hide ${firstTrack.title}` }).click();
    await page.getByRole('tab', { name: 'Hidden' }).click();
    await expect(page.getByText(firstTrack.title, { exact: true })).toBeVisible();

    await page.getByRole('button', { name: `Restore ${firstTrack.title}` }).click();
    await page.getByRole('tab', { name: 'All' }).click();
    await expect(page.getByText(secondTrack.title)).toBeVisible();

    await page.getByRole('button', { name: `Delete permanently ${secondTrack.title}` }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete permanently' }).click();
    await expect(page.getByRole('button', { name: `Hide ${secondTrack.title}` })).not.toBeVisible();

    // 2. Creator Requests & Users Tab -> Approve, Reject, Role change, Self-demotion 409
    await page.getByRole('tab', { name: 'Creator Requests & Users' }).click();
    await expect(page.getByText('Amber Echoes')).toBeVisible();

    await page.getByRole('button', { name: 'Approve Amber Echoes' }).click();
    await expect(page.getByRole('heading', { name: 'Amber Echoes' })).not.toBeVisible();

    await page.getByRole('button', { name: 'Reject LoFi Harbor' }).click();
    await page.getByLabel(/Review note/i).fill('Need verified original stems.');
    await page.getByRole('button', { name: 'Confirm rejection' }).click();
    await expect(page.getByRole('heading', { name: 'LoFi Harbor' })).not.toBeVisible();

    await page.getByLabel('Role for Harbor Beats').selectOption('CREATOR');
    await expect(page.getByLabel('Role for Harbor Beats')).toHaveValue('CREATOR');

    await page.getByLabel('Role for Melofy Admin').selectOption('USER');
    await expect(page.getByText('Admins cannot demote their own account').first()).toBeVisible();
    await expect(page.getByLabel('Role for Melofy Admin')).toHaveValue('ADMIN');

    // Mobile screenshot
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'a23-admin-mobile.png'),
      fullPage: true,
      animations: 'disabled',
    });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
