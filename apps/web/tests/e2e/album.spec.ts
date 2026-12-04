import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A09 Album detail page E2E', () => {
  test('renders deep-linked album metadata, tracks, reload persistence, artist link, 404, and captures screenshots', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        consoleErrors.push(msg.text());
      }
    });
    page.on('pageerror', (err) => {
      pageErrors.push(err.message);
    });

    // 1. Desktop Dark 1440x900
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/album/demo-album-001?source=demo');
    await page.getByRole('button', { name: /Theme preference:/ }).click();
    await page.getByRole('menuitem', { name: /Dark/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await expect(page.getByRole('heading', { name: 'Velvet Nights' })).toBeVisible();
    await expect(page.getByText(/Demo Album · 2026/)).toBeVisible();
    await expect(page.getByText('22 min')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Track list' })).toBeVisible();
    await expect(page.getByText('Midnight Dreams')).toBeVisible();
    await expect(page.getByText('Velvet Outro')).toBeVisible();

    // Reload persistence
    await page.reload();
    await expect(page.getByRole('heading', { name: 'Velvet Nights' })).toBeVisible();

    await expect
      .poll(async () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll('img'))
            .filter((img) => !img.complete || img.naturalWidth === 0)
            .map((img) => img.src),
        ),
      )
      .toEqual([]);

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a09-album-desktop-dark.png') });

    // 2. Navigate to Artist page & Back
    await page.getByRole('link', { name: 'Luna Collective' }).click();
    await expect(page).toHaveURL(/\/artist\/demo-artist-001\?source=demo/);
    await expect(page.getByRole('heading', { name: 'Luna Collective' })).toBeVisible();
    await page.goBack();
    await expect(page).toHaveURL(/\/album\/demo-album-001\?source=demo/);
    await expect(page.getByRole('heading', { name: 'Velvet Nights' })).toBeVisible();

    // 3. Missing album 404
    await page.goto('/album/nonexistent-album-404?source=demo');
    await expect(page.getByRole('heading', { name: 'Album not found' })).toBeVisible();

    // 4. Mobile 390x844
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/album/demo-album-001?source=demo');
    await expect(page.getByRole('heading', { name: 'Velvet Nights' })).toBeVisible();
    await expect(page.getByText('Midnight Dreams')).toBeVisible();

    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a09-album-mobile.png') });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
