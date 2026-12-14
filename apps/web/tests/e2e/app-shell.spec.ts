import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'tablet', width: 768, height: 1024 },
  { name: 'mobile', width: 390, height: 844 },
  { name: 'narrow-mobile', width: 320, height: 640 },
] as const;

test.describe('A03 App shell & responsive navigation E2E', () => {
  for (const vp of VIEWPORTS) {
    test(`renders without horizontal overflow on ${vp.name} (${vp.width}x${vp.height})`, async ({
      page,
    }) => {
      const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);

      await installMockApiRoutes(page);
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/');

      await expect(page.getByRole('heading', { name: 'Music for every mood.' })).toBeVisible();

      const metrics = await page.evaluate(() => {
        const sidebar = document.querySelector('aside[aria-label="Primary sidebar"]');
        const rightPanel = document.querySelector('[data-testid="now-playing-panel"]');
        const playerBar = document.querySelector('[data-testid="player-bar-slot"]');
        const miniPlayer = document.querySelector('[data-testid="mini-player-slot"]');
        const bottomNav = document.querySelector('nav[aria-label="Mobile bottom navigation"]');
        return {
          scrollWidth: document.documentElement.scrollWidth,
          innerWidth: window.innerWidth,
          sidebarWidth: sidebar ? Math.round(sidebar.getBoundingClientRect().width) : 0,
          rightPanelWidth: rightPanel ? Math.round(rightPanel.getBoundingClientRect().width) : 0,
          playerBarHeight: playerBar ? Math.round(playerBar.getBoundingClientRect().height) : 0,
          miniPlayerVisible: miniPlayer ? miniPlayer.getBoundingClientRect().height > 0 : false,
          bottomNavVisible: bottomNav ? bottomNav.getBoundingClientRect().height > 0 : false,
        };
      });

      expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.innerWidth);

      if (vp.width >= 1280) {
        expect(metrics.sidebarWidth).toBe(240);
        expect(metrics.rightPanelWidth).toBe(300);
        expect(metrics.playerBarHeight).toBe(88);
      } else if (vp.width >= 768) {
        expect(metrics.sidebarWidth).toBe(72);
        expect(metrics.rightPanelWidth).toBe(0);
        expect(metrics.playerBarHeight).toBe(88);

        await page.getByRole('button', { name: 'Toggle Now Playing drawer' }).click();
        await expect(page.getByRole('dialog', { name: 'Now Playing drawer' })).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(page.getByRole('dialog', { name: 'Now Playing drawer' })).toHaveCount(0);
      } else {
        expect(metrics.miniPlayerVisible).toBe(true);
        expect(metrics.bottomNavVisible).toBe(true);
      }

      expect(consoleErrors).toEqual([]);
      expect(pageErrors).toEqual([]);
    });
  }

  test('supports sidebar/bottom-nav navigation, browser back/forward, and auth redirect', async ({
    page,
  }) => {
    await installMockApiRoutes(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');

    await expect(
      page
        .getByRole('complementary', { name: 'Primary sidebar' })
        .getByRole('link', { name: 'Search' }),
    ).toHaveCount(0);
    const quickSearch = page.getByRole('searchbox', {
      name: 'Quick search tracks, albums, and artists',
    });
    await quickSearch.click();
    const suggestionsPanel = page.locator('#quick-search-suggestions-panel');
    await expect(suggestionsPanel).toBeVisible();
    const isPanelOnTop = await page.evaluate(() => {
      const panel = document.getElementById('quick-search-suggestions-panel');
      if (!panel) return false;
      const rect = panel.getBoundingClientRect();
      const topEl = document.elementFromPoint(rect.left + rect.width / 2, rect.top + 32);
      return Boolean(topEl && panel.contains(topEl));
    });
    expect(isPanelOnTop).toBe(true);
    await quickSearch.press('Enter');
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.getByRole('heading', { name: 'Search' })).toBeVisible();
    await expect(
      page.getByRole('searchbox', { name: 'Quick search tracks, albums, and artists' }),
    ).toHaveCount(0);

    await page.getByRole('link', { name: 'Queue' }).first().click();
    await expect(page).toHaveURL(/\/queue$/);
    await expect(page.getByRole('heading', { name: 'Play Queue' })).toBeVisible();

    await page.goBack();
    await expect(page).toHaveURL(/\/search$/);
    await expect(page.getByRole('heading', { name: 'Search' })).toBeVisible();

    await page.goForward();
    await expect(page).toHaveURL(/\/queue$/);
    await expect(page.getByRole('heading', { name: 'Play Queue' })).toBeVisible();

    await page.goto('/library');
    await expect(page).toHaveURL(/\/login\?returnTo=%2Flibrary/);
    await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();
  });
});
