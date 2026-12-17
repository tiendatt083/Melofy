import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

test.describe('A01/A02 frontend scaffold & design tokens E2E', () => {
  test('renders home shell, theme variables, deep-link reload, 404 recovery, and static assets', async ({
    page,
    request,
  }) => {
    await installMockApiRoutes(page);
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Music for every mood.' })).toBeVisible();
    await expect(page.getByRole('contentinfo', { name: 'Player bar' })).toBeVisible();

    const tokens = await page.evaluate(() => {
      const style = getComputedStyle(document.documentElement);
      return {
        theme: document.documentElement.getAttribute('data-theme'),
        bg: style.getPropertyValue('--melofy-bg').trim().toLowerCase(),
        primary: style.getPropertyValue('--melofy-primary').trim().toLowerCase(),
      };
    });
    expect(['dark', 'light']).toContain(tokens.theme);
    expect(tokens.primary).toBe('#7c3aed');
    expect(['#0f0f14', '#f8fafc']).toContain(tokens.bg);

    await page
      .getByRole('searchbox', { name: 'Quick search tracks, albums, and artists' })
      .press('Enter');
    await expect(page.getByRole('heading', { name: 'Search' })).toBeVisible();

    await page.reload();
    await expect(page.getByRole('heading', { name: 'Search' })).toBeVisible();

    await page.goto('/non-existent-path');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
    await page.getByRole('link', { name: 'Back home' }).click();
    await expect(page.getByRole('heading', { name: 'Music for every mood.' })).toBeVisible();

    const coverResponse = await request.get('/assets/covers/melofy-01.svg');
    expect(coverResponse.status()).toBe(200);

    const placeholderResponse = await request.get('/assets/covers/melofy-placeholder.svg');
    expect(placeholderResponse.status()).toBe(200);

    const faviconResponse = await request.get('/favicon.svg');
    expect(faviconResponse.status()).toBe(200);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
