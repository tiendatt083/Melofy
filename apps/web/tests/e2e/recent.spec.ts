import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import { DEMO_TRACKS } from '@melofy/shared';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A19 Recently Played E2E', () => {
  test('renders grouped playback history, streams audio on play, clears history via ConfirmDialog, and captures screenshots', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);

    const now = new Date();
    const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

    await installMockApiRoutes(page, {
      initialHistory: [
        {
          id: '44444444-4444-4444-8444-000000000001',
          trackId: DEMO_TRACKS[0]!.id,
          playbackSessionId: '55555555-5555-4555-8555-000000000001',
          playedAt: now.toISOString(),
          listenedMs: 14_000,
          track: { ...DEMO_TRACKS[0]! },
        },
        {
          id: '44444444-4444-4444-8444-000000000002',
          trackId: DEMO_TRACKS[6]!.id,
          playbackSessionId: '55555555-5555-4555-8555-000000000002',
          playedAt: now.toISOString(),
          listenedMs: 12_000,
          track: { ...DEMO_TRACKS[6]! },
        },
        {
          id: '44444444-4444-4444-8444-000000000003',
          trackId: DEMO_TRACKS[10]!.id,
          playbackSessionId: '55555555-5555-4555-8555-000000000003',
          playedAt: yesterday.toISOString(),
          listenedMs: 18_000,
          track: { ...DEMO_TRACKS[10]! },
        },
      ],
    });
    await page.setViewportSize({ width: 1440, height: 900 });

    // 1. AuthGuard -> sign in -> /recently-played
    await page.goto('/recently-played');
    await expect(page).toHaveURL(/\/login\?returnTo=%2Frecently-played/);
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/recently-played$/);

    await page.getByRole('button', { name: /Theme preference:/ }).click();
    await page.getByRole('menuitem', { name: /Dark/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    await expect(page.getByRole('heading', { name: 'Recently Played' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Today' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Yesterday' })).toBeVisible();
    await expect(page.getByTestId(`track-play-count-${DEMO_TRACKS[0]!.id}`)).toContainText(
      '1,480 plays',
    );

    // Play from history -> starts real <audio> playback
    await page.getByRole('button', { name: `Play ${DEMO_TRACKS[0]!.title}` }).click();
    await expect(page.getByRole('button', { name: 'Pause' })).toBeVisible();

    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a19-recent-desktop-dark.png') });

    // Mobile 390x844 overflow check & screenshot
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a19-recent-mobile.png') });

    // Clear history via ConfirmDialog
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.getByRole('button', { name: 'Clear history' }).click();
    const dialog = page.getByRole('alertdialog', { name: 'Clear listening history' });
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Clear history' }).click();

    await expect(page.getByRole('heading', { name: 'No listening history yet' })).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
