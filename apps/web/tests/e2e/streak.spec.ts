import path from 'node:path';
import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const SCRATCH_SCREENSHOTS_DIR =
  'C:/Users/nguye/.gemini/antigravity/brain/3dff0f52-fc8a-4290-9aa9-0f51e6a40338/scratch';

test.describe('Music Streak Modal E2E', () => {
  test('opens centered Music Streak modal inside viewport without clipping on desktop, laptop, and mobile', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page, [401]);

    await installMockApiRoutes(page);
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.emulateMedia({ colorScheme: 'dark' });

    await page.goto('/recently-played');
    await expect(page).toHaveURL(/\/login\?returnTo=%2Frecently-played/);
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/recently-played$/);

    await page.getByTestId('music-streak-button').click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const desktopBox = await dialog.boundingBox();
    expect(desktopBox).not.toBeNull();
    expect(desktopBox!.y).toBeGreaterThanOrEqual(8);
    expect(desktopBox!.y + desktopBox!.height).toBeLessThanOrEqual(900);
    expect(desktopBox!.x).toBeGreaterThanOrEqual(8);
    expect(desktopBox!.x + desktopBox!.width).toBeLessThanOrEqual(1440);

    await page.screenshot({
      path: path.join(SCRATCH_SCREENSHOTS_DIR, 'streak-modal-desktop.png'),
    });

    // Laptop 1280x720 check
    await page.setViewportSize({ width: 1280, height: 720 });
    const laptopBox = await dialog.boundingBox();
    expect(laptopBox).not.toBeNull();
    expect(laptopBox!.y).toBeGreaterThanOrEqual(8);
    expect(laptopBox!.y + laptopBox!.height).toBeLessThanOrEqual(720);
    await page.screenshot({
      path: path.join(SCRATCH_SCREENSHOTS_DIR, 'streak-modal-laptop.png'),
    });

    // Mobile 390x844 check
    await page.setViewportSize({ width: 390, height: 844 });
    const mobileBox = await dialog.boundingBox();
    expect(mobileBox).not.toBeNull();
    expect(mobileBox!.y).toBeGreaterThanOrEqual(8);
    expect(mobileBox!.y + mobileBox!.height).toBeLessThanOrEqual(844);
    await page.screenshot({
      path: path.join(SCRATCH_SCREENSHOTS_DIR, 'streak-modal-mobile.png'),
    });

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
