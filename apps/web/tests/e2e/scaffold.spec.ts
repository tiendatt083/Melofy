import { expect, test } from '@playwright/test';

test.describe('A01/A02 frontend scaffold & design tokens E2E', () => {
  test('renders home shell, theme variables, deep-link reload, 404 recovery, and static assets', async ({
    page,
    request,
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

    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Music for every mood.' })).toBeVisible();
    await expect(page.getByText('SIMULATION · NO AUDIO').first()).toBeVisible();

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

    await page.getByRole('link', { name: 'Search' }).click();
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
