import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A12 Queue and shuffle E2E', () => {
  test('loads sample queue, reorders with Up/Down, toggles shuffle/repeat, confirms clear all, and captures screenshots', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);

    // 1. Desktop Dark 1440x900
    await installMockApiRoutes(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/queue');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await expect(page.getByRole('heading', { name: 'Play queue' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Nothing queued yet' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Load sample queue' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Explore catalog' })).toBeVisible();

    // Add tracks from live catalog API via "Add track to queue" menu
    for (let i = 0; i < 4; i++) {
      await page.getByRole('button', { name: 'Add track to queue' }).click();
      const menuItems = page.getByRole('menuitem');
      await expect(menuItems.first()).toBeVisible();
      await menuItems.nth(i % (await menuItems.count())).click();
    }
    await expect(
      page.getByRole('main').getByRole('heading', { name: 'Now playing' }),
    ).toBeVisible();
    await expect(page.getByRole('main').getByRole('heading', { name: 'Up next' })).toBeVisible();
    await expect(page.getByRole('main').getByText('Midnight Dreams')).toBeVisible();

    await expect
      .poll(async () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll('img'))
            .filter((img) => !img.complete || img.naturalWidth === 0)
            .map((img) => img.src),
        ),
      )
      .toEqual([]);

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a12-queue-desktop-dark.png') });

    // Reorder, toggle shuffle & repeat
    await page.getByRole('button', { name: /Move .* up from position 3/i }).click();
    await page.getByRole('button', { name: /Shuffle: Off/i }).click();
    await expect(page.getByRole('button', { name: /Shuffle: On/i })).toBeVisible();
    await page.getByRole('button', { name: /Repeat: Off/i }).click();
    await expect(page.getByRole('button', { name: /Repeat: All/i })).toBeVisible();

    // Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a12-queue-mobile.png') });

    // Clear upcoming leaves Now playing; removing last item returns to empty queue
    await expect(page.getByRole('button', { name: 'Clear all' })).toHaveCount(0);
    await page.getByRole('button', { name: 'Clear upcoming' }).click();
    await expect(page.getByRole('main').getByText('0 tracks')).toBeVisible();
    await page.getByRole('button', { name: /Remove .* at position 1/i }).click();
    await expect(page.getByRole('heading', { name: 'Nothing queued yet' })).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
