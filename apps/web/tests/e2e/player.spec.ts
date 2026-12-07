import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

test.describe('A14B Real <audio> PlayerBar, Now Playing & MiniPlayer E2E', () => {
  test('renders real <audio>, starts playback, controls PlayerBar, opens Tablet drawer & Mobile expanded sheet, persists across routes, and captures screenshots', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);

    await installMockApiRoutes(page);

    // 1. Desktop Dark 1440x900
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/album/demo-album-001');

    await page.getByRole('button', { name: /Theme preference:/ }).click();
    await page.getByRole('menuitem', { name: /Dark/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');

    const playerBar = page.getByRole('contentinfo', { name: 'Player bar' });
    const nowPlayingPanel = page.getByRole('complementary', { name: 'Now Playing panel' });

    // Idle state assertions with real <audio> mounted
    await expect(page.locator('audio')).toHaveCount(1);
    await expect(playerBar.getByRole('button', { name: 'Play' })).toBeDisabled();
    await expect(nowPlayingPanel.getByText('No track selected')).toBeVisible();
    await expect(page.getByText(/SIMULATION · NO AUDIO/i)).toHaveCount(0);

    // Start real audio playback from Album page
    await page.getByRole('button', { name: 'Play album' }).click();
    await expect(playerBar.getByRole('link', { name: 'Midnight Dreams' })).toBeVisible();
    await expect(nowPlayingPanel.getByRole('link', { name: 'Midnight Dreams' })).toBeVisible();
    await expect(playerBar.getByRole('button', { name: 'Pause' })).toBeEnabled();
    await expect(page.locator('audio')).toHaveAttribute(
      'src',
      '/api/v1/media/seed/demo-track-001.mp3',
    );

    // Ensure all album/player images rendered cleanly
    await expect
      .poll(async () =>
        page.evaluate(() =>
          Array.from(document.querySelectorAll('img'))
            .filter((img) => !img.complete || img.naturalWidth === 0)
            .map((img) => img.src),
        ),
      )
      .toEqual([]);

    const desktopOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(desktopOverflow).toBe(false);
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a14b-player-desktop-dark.png') });

    // Transport, seekbar, and route persistence check
    await playerBar.getByRole('button', { name: 'Next track' }).click();
    await expect(playerBar.getByRole('link', { name: 'Midnight Dreams' })).toHaveCount(0);
    await expect(page.locator('audio')).toHaveAttribute(
      'src',
      '/api/v1/media/seed/demo-track-002.mp3',
    );
    await playerBar.getByRole('button', { name: 'Previous track' }).click();
    await expect(playerBar.getByRole('link', { name: 'Midnight Dreams' })).toBeVisible();

    await playerBar.getByRole('button', { name: 'Pause' }).click();
    await expect(playerBar.getByRole('button', { name: 'Play' })).toBeVisible();

    const seekSlider = playerBar.getByRole('slider', { name: 'Seek playback position' });
    await seekSlider.fill('60000');
    await expect(playerBar.getByTestId('player-position-time')).toHaveText('1:00');

    // Navigate via PlayerBar Queue link -> playback state remains mounted
    await playerBar.getByRole('link', { name: 'View queue' }).click();
    await expect(page).toHaveURL(/\/queue$/);
    await expect(page.getByRole('heading', { name: 'Play queue' })).toBeVisible();
    await expect(playerBar.getByRole('link', { name: 'Midnight Dreams' })).toBeVisible();

    // 2. Tablet 768x1024 — inspect Now Playing drawer
    await page.setViewportSize({ width: 768, height: 1024 });
    const tabletOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(tabletOverflow).toBe(false);

    await page.getByRole('button', { name: 'Toggle Now Playing drawer' }).click();
    const drawer = page.getByRole('dialog', { name: 'Now Playing drawer' });
    await expect(drawer).toBeVisible();
    await expect(drawer.getByRole('link', { name: 'Midnight Dreams' })).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a14b-player-tablet.png') });
    await page.keyboard.press('Escape');
    await expect(drawer).toHaveCount(0);

    // 3. Mobile 390x844 — inspect MiniPlayer & Expanded Player Sheet
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(mobileOverflow).toBe(false);

    const miniPlayer = page.getByTestId('mini-player-slot');
    await expect(miniPlayer).toBeVisible();
    const expandButton = miniPlayer.getByRole('button', {
      name: 'Expand player for Midnight Dreams',
    });
    await expandButton.click();

    const expandedSheet = page.getByRole('dialog', { name: 'Expanded audio player' });
    await expect(expandedSheet).toBeVisible();
    await page.screenshot({ path: path.join(SCREENSHOTS_DIR, 'a14b-player-mobile.png') });

    await page.keyboard.press('Escape');
    await expect(expandedSheet).toHaveCount(0);
    await expect(expandButton).toBeFocused();

    await expect(page.locator('audio')).toHaveCount(1);
    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
