import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

const QA_VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
  { name: 'narrow-mobile', width: 320, height: 640 },
] as const;

const QA_ROUTES = [
  { path: '/', heading: /Discover albums/i },
  { path: '/search', heading: 'Search' },
  { path: '/top', heading: 'Top Music' },
  { path: '/album/demo-album-001', heading: 'Velvet Nights' },
  { path: '/artist/demo-artist-001', heading: 'Luna Collective' },
  { path: '/queue', heading: 'Play queue' },
  { path: '/settings', heading: 'Settings' },
  { path: '/studio', heading: /Artists Directory|Creator Studio/i },
  { path: '/admin/tracks', heading: 'Track Moderation' },
  { path: '/admin/albums', heading: 'Album Moderation' },
  { path: '/admin/creator-requests', heading: 'Creator Requests' },
  { path: '/admin/users', heading: 'Users' },
] as const;

test.describe('A25 Frontend Final QA, Responsive & Accessibility Audit E2E', () => {
  test('verifies zero horizontal overflow, broken images, console/network errors, and dark/light screenshots across routes & viewports', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);
    await installMockApiRoutes(page, {
      devDemoDefaultRole: 'ADMIN',
      initialTheme: 'DARK',
    });

    const serverErrors: string[] = [];
    page.on('response', (resp) => {
      if (resp.status() >= 500) {
        serverErrors.push(`${resp.status()} ${resp.url()}`);
      }
    });

    // Sign in as ADMIN once so every protected + role route is reachable cleanly
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/$/);

    // Capture release screenshots on Desktop Dark & Desktop Light
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(page.getByRole('heading', { name: 'Discover albums' })).toBeVisible();
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'a25-release-home-desktop-dark.png'),
      animations: 'disabled',
    });

    await page.goto('/settings');
    await page.getByRole('tab', { name: 'Light' }).click();
    await page.goto('/');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    await expect
      .poll(async () => page.evaluate(() => getComputedStyle(document.body).backgroundColor))
      .toBe('rgb(248, 250, 252)');
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'a25-release-home-desktop-light.png'),
      animations: 'disabled',
    });

    // Check every route across Desktop, Tablet, Mobile, Narrow Mobile
    for (const route of QA_ROUTES) {
      await page.goto(route.path);
      await expect(page.getByRole('heading', { name: route.heading }).first()).toBeVisible();
      await expect(page.getByRole('main')).toBeVisible();

      for (const vp of QA_VIEWPORTS) {
        await page.setViewportSize({ width: vp.width, height: vp.height });
        await expect
          .poll(async () =>
            page.evaluate(() =>
              Array.from(document.querySelectorAll('img'))
                .filter(
                  (img) => img.offsetParent !== null && (!img.complete || img.naturalWidth === 0),
                )
                .map((img) => img.src),
            ),
          )
          .toEqual([]);
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth > window.innerWidth,
        );
        expect(overflow, `${route.path} overflow at ${vp.name}`).toBe(false);
      }
    }

    // Capture Tablet Studio & Mobile Admin screenshots
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/studio');
    await expect(
      page.getByRole('heading', { name: /Artists Directory|Creator Studio/i }),
    ).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a25-release-studio-tablet.png') });

    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Track Moderation' })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a25-release-admin-mobile.png') });

    expect(serverErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('verifies keyboard focus traps on Modal, ConfirmDialog, Tablet drawer, and Mobile expanded player sheet', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);
    await installMockApiRoutes(page, {
      devDemoDefaultRole: 'ADMIN',
      initialTheme: 'DARK',
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/login');
    await page.getByRole('button', { name: 'Demo Creator' }).click();
    await expect(page).toHaveURL(/\/studio$/);

    // 1. Modal focus trap (/library CreatePlaylistModal as CREATOR)
    await page.goto('/library');
    const newPlaylistBtn = page.getByRole('button', { name: /New playlist|Create playlist/i });
    await expect(newPlaylistBtn).toBeVisible();
    await newPlaylistBtn.click();
    const createDialog = page.getByRole('dialog', { name: 'Create playlist' });
    await expect(createDialog).toBeVisible();
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      const focusedInsideDialog = await page.evaluate(() =>
        Boolean(document.activeElement?.closest('[role="dialog"]')),
      );
      expect(focusedInsideDialog).toBe(true);
    }
    await page.keyboard.press('Escape');
    await expect(createDialog).toHaveCount(0);
    await expect(newPlaylistBtn).toBeFocused();

    // Switch to ADMIN for /admin ConfirmDialog test
    await page.goto('/settings');
    await page
      .getByLabel('Account security and session controls')
      .getByRole('button', { name: 'Sign out' })
      .click();
    await expect(page).toHaveURL(/\/login$/);
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/$/);

    // 2. ConfirmDialog focus & Escape restore (/admin Delete permanently)
    await page.goto('/admin');
    const firstDeleteBtn = page.getByRole('button', { name: /^Delete permanently / }).first();
    await expect(firstDeleteBtn).toBeVisible();
    await firstDeleteBtn.click();
    const confirmDialog = page.getByRole('alertdialog');
    await expect(confirmDialog).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(confirmDialog).toHaveCount(0);
    await expect(firstDeleteBtn).toBeFocused();

    // 3. Tablet drawer & Mobile expanded player sheet focus restore
    await page.goto('/album/demo-album-001');
    await page.getByRole('button', { name: 'Play album' }).click();

    await page.setViewportSize({ width: 768, height: 1024 });
    const drawerToggle = page.getByRole('button', { name: 'Toggle Now Playing drawer' });
    await drawerToggle.click();
    await expect(page.getByRole('dialog', { name: 'Now Playing drawer' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Now Playing drawer' })).toHaveCount(0);
    await expect(drawerToggle).toBeFocused();

    await page.setViewportSize({ width: 390, height: 844 });
    const miniPlayer = page.getByTestId('mini-player-slot');
    const expandBtn = miniPlayer.getByRole('button', { name: /Expand player/i });
    await expandBtn.click();
    await expect(page.getByRole('dialog', { name: 'Expanded audio player' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Expanded audio player' })).toHaveCount(0);
    await expect(expandBtn).toBeFocused();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
