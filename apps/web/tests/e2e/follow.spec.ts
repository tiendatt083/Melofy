import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const SCRATCH_SCREENSHOTS_DIR =
  'C:/Users/nguye/.gemini/antigravity/brain/3dff0f52-fc8a-4290-9aa9-0f51e6a40338/scratch';

test.describe('Follow / Unfollow Creator & Artist E2E', () => {
  test('supports Guest redirect, User follow/unfollow on Artist & Library, Creator follower count, and responsive layout', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page, [401]);

    // 1. Guest clicking Follow redirects to /login with returnTo
    await installMockApiRoutes(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: 'dark' });

    await page.goto('/artist/demo-artist-001');
    await expect(page.getByRole('heading', { name: 'Luna Collective' })).toBeVisible();
    await page.getByRole('button', { name: 'Follow Luna Collective' }).click();
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fartist%2Fdemo-artist-001/);

    // 2. Sign in as Demo User -> returned to /artist/demo-artist-001 -> Follow -> Library -> Unfollow
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/artist\/demo-artist-001$/);
    await expect(page.getByText(/0 followers/i)).toBeVisible();

    await page.getByRole('button', { name: 'Follow Luna Collective' }).click();
    await expect(page.getByRole('button', { name: 'Unfollow Luna Collective' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await expect(page.getByText(/1 follower\b/i)).toBeVisible();

    await page.screenshot({
      path: path.join(SCRATCH_SCREENSHOTS_DIR, 'follow-artist-desktop.png'),
    });

    // Navigate to Library and verify Following section
    const sidebar = page.getByRole('complementary', { name: 'Primary sidebar' });
    await sidebar.getByRole('link', { name: 'Library' }).click();
    await expect(page).toHaveURL(/\/library$/);

    const followingRegion = page.getByRole('region', { name: 'Following' });
    await expect(followingRegion).toBeVisible();
    await expect(followingRegion.getByRole('link', { name: 'Luna Collective' })).toBeVisible();

    await page.screenshot({
      path: path.join(SCRATCH_SCREENSHOTS_DIR, 'follow-library-desktop.png'),
    });

    // Mobile layout check on Library & Artist detail
    await page.setViewportSize({ width: 390, height: 844 });
    const libraryMobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(libraryMobileOverflow).toBe(false);
    await page.screenshot({
      path: path.join(SCRATCH_SCREENSHOTS_DIR, 'follow-library-mobile.png'),
    });

    await page.goto('/artist/demo-artist-001');
    await expect(page.getByRole('button', { name: 'Unfollow Luna Collective' })).toBeVisible();
    const artistMobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(artistMobileOverflow).toBe(false);
    await page.screenshot({
      path: path.join(SCRATCH_SCREENSHOTS_DIR, 'follow-artist-mobile.png'),
    });

    // Unfollow from Library
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/library');
    await page
      .getByRole('region', { name: 'Following' })
      .getByRole('button', { name: 'Unfollow Luna Collective' })
      .click();
    await expect(page.getByRole('region', { name: 'Following' })).toHaveCount(0);

    // 3. Creator account sees Followers stat on Creator Studio & no Follow button on own artist page
    await page.unrouteAll({ behavior: 'ignoreErrors' });
    await installMockApiRoutes(page, {
      devDemoDefaultRole: 'CREATOR',
      initialCreatorArtists: [
        {
          id: 'e2e-creator-artist-1',
          name: 'Studio Creator Sound',
          bio: 'Creator E2E artist profile',
          coverUrl: '/assets/covers/melofy-02.svg',
          status: 'PUBLISHED',
          ownerUserId: '550e8400-e29b-41d4-a716-446655440000',
          followerCount: 18,
        },
      ],
    });

    await page.goto('/studio');
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fstudio/);
    await page.getByRole('button', { name: 'Demo Creator' }).click();
    await expect(page).toHaveURL(/\/studio$/);
    await expect(page.getByText('Followers')).toBeVisible();
    await expect(page.getByText('18')).toBeVisible();
    await page.screenshot({
      path: path.join(SCRATCH_SCREENSHOTS_DIR, 'follow-studio-desktop.png'),
    });

    await page.getByRole('button', { name: 'Edit artist profile' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.screenshot({
      path: path.join(SCRATCH_SCREENSHOTS_DIR, 'studio-artist-edit-modal.png'),
    });
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    await page.goto('/artist/e2e-creator-artist-1');
    await expect(page.getByRole('heading', { name: 'Studio Creator Sound' })).toBeVisible();
    await expect(page.getByText(/18 followers/i)).toBeVisible();
    await expect(page.getByRole('button', { name: /Follow Studio Creator Sound/i })).toHaveCount(0);

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
