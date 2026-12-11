import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A14 Login, OAuth result & AuthGuard E2E', () => {
  test('redirects protected route, renders Login matching mockup, signs in dev-demo, logs out cleanly, and handles OAuth error result', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);

    // 1. Desktop Dark 1440x900: Protected route redirects unauthenticated user to /login?returnTo=%2Flibrary
    await installMockApiRoutes(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await page.emulateMedia({ colorScheme: 'dark' });
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await page.goto('/library');
    await expect(page).toHaveURL(/\/login\?returnTo=%2Flibrary/);
    await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();

    // Google stays disabled when providers are off in default mock flags; Spotify login is omitted
    await expect(page.getByRole('button', { name: /Continue with Google/i })).toBeDisabled();
    await expect(page.getByText(/Continue with Spotify/i)).toHaveCount(0);
    await expect(page.getByRole('link', { name: /Continue as Guest/i })).toBeVisible();

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a14-login-desktop-dark.png') });

    // Mobile 390x844 screenshot & overflow check
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a14-login-mobile.png') });

    // 2. Sign in via dev-demo -> redirects cleanly to /library and keeps tokens out of web storage/URL
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/library$/);
    await expect(page.getByRole('heading', { name: 'Your Library' })).toBeVisible();

    const storageKeys = await page.evaluate(() => ({
      local: Object.keys(window.localStorage),
      session: Object.keys(window.sessionStorage),
      href: window.location.href,
    }));
    expect(storageKeys.local).not.toContain('csrfToken');
    expect(storageKeys.session).toEqual([]);
    expect(storageKeys.href).not.toContain('token');

    // 3. RoleGuard checks: USER gets 403 Access denied on /studio
    await page.goto('/studio');
    await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();

    // 4. Sign out from Settings -> clears session and AuthGuard sends back to /login
    await page.goto('/settings');
    await page
      .getByLabel('Account security and session controls')
      .getByRole('button', { name: 'Sign out' })
      .click();
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole('heading', { name: 'Welcome back.' })).toBeVisible();

    // 4. Open redirect guard on /login directly
    await page.goto('/login?returnTo=//evil.example/phish');
    await expect(
      page.getByText(
        'External redirect target was blocked for safety. Returning home after sign-in.',
      ),
    ).toBeVisible();

    // 5. OAuth result error page sanitizes code & strips unexpected token query param
    await page.goto(
      '/auth/result?status=error&code=OAUTH_DENIED&token=should_be_stripped&returnTo=%2F',
    );
    await expect(page.getByRole('alert')).toContainText('Sign-in was canceled');
    await expect(page.getByRole('alert')).toContainText('Code: OAUTH_DENIED');
    await expect(page).not.toHaveURL(/token=/);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
