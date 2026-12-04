import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A07 Search page E2E', () => {
  test('supports debounced search, tabs, per-group pagination, Back/Forward, clear, and responsive screenshots', async ({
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

    // 1. Desktop Dark 1440x900 — switch to explicit Dark mode first so screenshot is consistent
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/search');
    await page.getByRole('button', { name: /Theme preference:/ }).click();
    await page.getByRole('menuitem', { name: /Dark/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await expect(page.getByRole('heading', { name: 'Search' })).toBeVisible();
    await expect(page.getByText('Discover demo music')).toBeVisible();

    const searchInput = page.getByRole('searchbox', { name: 'Search catalog query' });

    // Single char shows minimum length hint
    await searchInput.fill('v');
    await expect(page.getByText('Enter at least 2 characters to search.')).toBeVisible();

    // Debounced multi-group search ("ve" returns tracks + related albums + artists + Load more tracks)
    await searchInput.fill('ve');
    await expect(page).toHaveURL(/\/search\?q=ve$/);
    await expect(page.getByRole('heading', { name: 'Tracks' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Related albums' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Artists' })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Velvet Nights' })).toBeVisible();

    // Verify all rendered images load cleanly
    await expect
      .poll(async () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll('img'))
            .filter((img) => !img.complete || img.naturalWidth === 0)
            .map((img) => img.src),
        ),
      )
      .toEqual([]);

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a07-search-desktop-dark.png') });

    // 2. Per-group pagination ("Load more tracks") appends tracks cleanly
    const loadMoreTracks = page.getByRole('button', { name: 'Load more tracks' });
    await expect(loadMoreTracks).toBeVisible();
    await loadMoreTracks.click();
    await expect(page.getByText('Glass Harbor')).toBeVisible();
    await expect(loadMoreTracks).toBeHidden();

    // 3. Entity tab switching & Browser Back/Forward
    await page.getByRole('tab', { name: 'Albums' }).click();
    await expect(page).toHaveURL(/\/search\?q=ve&type=album$/);
    await expect(page.getByRole('heading', { name: 'Albums' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Tracks' })).toBeHidden();

    await page.goBack();
    await expect(page).toHaveURL(/\/search\?q=ve$/);
    await expect(page.getByRole('heading', { name: 'Tracks' })).toBeVisible();

    await page.goForward();
    await expect(page).toHaveURL(/\/search\?q=ve&type=album$/);
    await expect(page.getByRole('heading', { name: 'Albums' })).toBeVisible();

    // 4. Clear via Escape clears query
    await searchInput.focus();
    await page.keyboard.press('Escape');
    await expect(page).toHaveURL(/\/search\?type=album$/);
    await expect(page.getByText('Discover demo music')).toBeVisible();

    // 5. Mobile 390x844 check + screenshot
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/search?q=luna');
    await expect(page.getByText('Midnight Dreams')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Related albums' })).toBeVisible();

    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a07-search-mobile.png') });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
