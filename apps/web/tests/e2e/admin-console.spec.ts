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
    await expect(page).toHaveURL(/\/admin\/tracks$/);
    await expect(page.getByRole('heading', { name: 'Track Moderation', level: 1 })).toBeVisible();

    // 1. Track Moderation: Play, Hide -> filter Hidden -> Restore -> Delete permanently
    await expect(page.getByText(firstTrack.title)).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'a23-admin-desktop.png'),
      fullPage: true,
      animations: 'disabled',
    });

    await page.getByRole('button', { name: `Hide ${firstTrack.title}` }).click();
    await page.getByRole('button', { name: /Filter moderation tracks by status/i }).click();
    await page.getByRole('menuitem', { name: 'Hidden' }).click();
    await expect(page.getByText(firstTrack.title, { exact: true })).toBeVisible();

    await page.getByRole('button', { name: `Restore ${firstTrack.title}` }).click();
    await page.getByRole('button', { name: /Filter moderation tracks by status/i }).click();
    await page.getByRole('menuitem', { name: 'All' }).click();
    await expect(page.getByText(secondTrack.title)).toBeVisible();

    await page.getByRole('button', { name: `Delete permanently ${secondTrack.title}` }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete permanently' }).click();
    await expect(page.getByRole('button', { name: `Hide ${secondTrack.title}` })).not.toBeVisible();

    // 2. Creator Requests page via sidebar -> Approve, Reject
    const sidebar = page.getByRole('complementary', { name: 'Primary sidebar' });
    await sidebar.getByRole('link', { name: 'Creator Requests' }).click();
    await expect(page).toHaveURL(/\/admin\/creator-requests$/);
    await expect(page.getByText('Amber Echoes')).toBeVisible();

    await page.getByRole('button', { name: 'Approve Amber Echoes' }).click();
    await expect(page.getByRole('heading', { name: 'Amber Echoes' })).not.toBeVisible();

    await page.getByRole('button', { name: 'Reject LoFi Harbor' }).click();
    await page.getByLabel(/Review note/i).fill('Need verified original stems.');
    await page.getByRole('button', { name: 'Confirm rejection' }).click();
    await expect(page.getByRole('heading', { name: 'LoFi Harbor' })).not.toBeVisible();

    // 3. Users page via sidebar -> Role change & locked ADMIN guard
    await sidebar.getByRole('link', { name: 'Users' }).click();
    await expect(page).toHaveURL(/\/admin\/users$/);

    await expect(
      page.getByLabel('Role for Harbor Beats').locator('option', { hasText: 'ADMIN' }),
    ).toHaveCount(0);
    await page.getByLabel('Role for Harbor Beats').selectOption('CREATOR');
    await expect(page.getByLabel('Role for Harbor Beats')).toHaveValue('CREATOR');

    await expect(page.getByRole('combobox', { name: 'Role for Melofy Admin' })).toHaveCount(0);
    await expect(page.getByLabel('Locked ADMIN role for Melofy Admin')).toBeVisible();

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

  test('ADMIN opens /studio artists directory, inspects artist profile, hides/shows, and deletes artist', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);
    await installMockApiRoutes(page, { devDemoDefaultRole: 'ADMIN' });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/login');
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto('/studio');
    await expect(
      page.getByRole('heading', { name: /Artists Directory|Danh sách nghệ sĩ/i }),
    ).toBeVisible();
    await expect(page.getByRole('tab', { name: /Upload Track|Tải nhạc lên/i })).not.toBeVisible();
    await expect(page.getByRole('tab', { name: /My Tracks|Bài hát của tôi/i })).not.toBeVisible();

    const firstRow = page.locator('[data-testid^="admin-artist-row-"]').first();
    const artistName = (await firstRow.locator('p').first().textContent())?.trim() ?? '';
    await firstRow.getByRole('link', { name: /View|Xem/i }).click();

    await expect(page).toHaveURL(/\/studio\/artists\//);
    await expect(page.getByRole('heading', { name: artistName })).toBeVisible();
    await expect(page.getByRole('heading', { name: /Albums|Danh sách album/i })).toBeVisible();
    await expect(page.getByRole('heading', { name: /All tracks|Tất cả bài nhạc/i })).toBeVisible();

    await page.getByRole('button', { name: /Edit artist|Chỉnh sửa nghệ sĩ/i }).click();
    await page.getByLabel(/Artist name|Tên nghệ sĩ/i).fill(`${artistName} Updated`);
    await page.getByRole('button', { name: /Save artist|Lưu nghệ sĩ/i }).click();
    await expect(page.getByRole('heading', { name: `${artistName} Updated` })).toBeVisible();

    await page.getByRole('button', { name: /Hide artist|Ẩn nghệ sĩ/i }).click();
    await expect(page.getByRole('button', { name: /Show artist|Hiện nghệ sĩ/i })).toBeVisible();

    await page.getByRole('button', { name: /Show artist|Hiện nghệ sĩ/i }).click();
    await expect(page.getByRole('button', { name: /Hide artist|Ẩn nghệ sĩ/i })).toBeVisible();

    await page.getByRole('button', { name: /Delete artist|Xóa nghệ sĩ/i }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: /Delete permanently|Xóa vĩnh viễn/i })
      .click();
    await expect(page).toHaveURL(/\/studio$/);
    await expect(page.getByText(`${artistName} Updated`, { exact: true })).not.toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('ADMIN opens Album Moderation tab in /admin, inspects album detail & tracks, hides/shows, and deletes album', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);
    await installMockApiRoutes(page, { devDemoDefaultRole: 'ADMIN' });

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/login');
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto('/admin');
    await page
      .getByRole('complementary', { name: 'Primary sidebar' })
      .getByRole('link', { name: /Album Moderation|Kiểm duyệt album/i })
      .click();
    await expect(page).toHaveURL(/\/admin\/albums$/);

    const firstRow = page.locator('[data-testid^="admin-album-row-"]').first();
    const albumTitle = (await firstRow.locator('p').first().textContent())?.trim() ?? '';
    await firstRow.getByRole('button', { name: /View details|Xem chi tiết/i }).click();

    await expect(page.getByRole('heading', { name: albumTitle })).toBeVisible();
    await expect(
      page.getByRole('heading', { name: /Album tracks|Danh sách các bài nhạc/i }),
    ).toBeVisible();
    await expect(page.locator('[data-testid^="admin-album-track-"]').first()).toBeVisible();

    await page.getByRole('button', { name: `Hide album ${albumTitle}` }).click();
    await expect(page.getByRole('button', { name: `Restore album ${albumTitle}` })).toBeVisible();

    await page.getByRole('button', { name: `Restore album ${albumTitle}` }).click();
    await expect(page.getByRole('button', { name: `Hide album ${albumTitle}` })).toBeVisible();

    await page.getByRole('button', { name: `Delete album permanently ${albumTitle}` }).click();
    await page
      .getByRole('alertdialog')
      .getByRole('button', { name: /Delete permanently/i })
      .click();

    await expect(
      page.getByRole('heading', { name: /Album Moderation|Kiểm duyệt album/i }),
    ).toBeVisible();
    await expect(page.getByText(albumTitle, { exact: true })).not.toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
