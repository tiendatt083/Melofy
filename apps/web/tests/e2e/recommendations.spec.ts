import { DEMO_TRACKS } from '@melofy/shared';
import { expect, test, type Page } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const byPlays = [...DEMO_TRACKS]
  .filter((track) => track.status === 'PUBLISHED')
  .sort((a, b) => b.playCount - a.playCount);

async function addFirstCatalogTrack(page: Page) {
  await page.getByRole('button', { name: 'Add track to queue' }).click();
  await page.getByRole('menuitem').first().click();
}

test.describe('A26 Recommendations E2E', () => {
  test('Guest sees no "Recommended for you"; a signed-in user does, with reason labels', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);
    await installMockApiRoutes(page);
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Fresh picks' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Recommended for you' })).toHaveCount(0);

    await page.goto('/login');
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).not.toHaveURL(/\/login/);
    await page.goto('/');
    const section = page.getByRole('region', { name: 'Recommended for you' });
    await expect(section).toBeVisible();
    await expect(section.getByText('Listeners also played')).toBeVisible();
    await expect(section.getByText('Popular on Melofy').first()).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('Queue shows tracks similar to the current one; playing one changes the current track', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);
    await installMockApiRoutes(page);
    await page.goto('/queue');
    await addFirstCatalogTrack(page);

    const section = page.getByRole('region', { name: 'Similar tracks' });
    await expect(section).toBeVisible();
    const target = byPlays.find((track) => track.id !== DEMO_TRACKS[0]!.id)!;
    await section.getByRole('button', { name: `Play ${target.title}`, exact: true }).click();
    await expect(
      page.getByRole('region', { name: 'Now playing' }).getByText(target.title),
    ).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  for (const width of [320, 768, 1440]) {
    test(`has no horizontal overflow on / and /queue at ${width}px`, async ({ page }) => {
      await installMockApiRoutes(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/login');
      await page.getByRole('button', { name: /Continue demo account/i }).click();
      await expect(page).not.toHaveURL(/\/login/);
      await page.goto('/');
      await expect(page.getByRole('region', { name: 'Recommended for you' })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
      ).toBe(false);

      await page.goto('/queue');
      await addFirstCatalogTrack(page);
      await expect(page.getByRole('region', { name: 'Similar tracks' })).toBeVisible();
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth),
      ).toBe(false);
    });
  }
});
