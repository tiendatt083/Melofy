import { expect, test } from '@playwright/test';

test.describe('A01 frontend scaffold E2E', () => {
  test('renders home shell, supports deep-link reload, 404 recovery, and static cover assets', async ({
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
    await expect(page.getByText('SIMULATION · NO AUDIO')).toBeVisible();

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

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
