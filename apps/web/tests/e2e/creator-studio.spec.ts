import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test } from '@playwright/test';
import {
  attachUnexpectedErrorListeners,
  installMockApiRoutes,
} from './helpers/installMockApiRoutes.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const SCREENSHOTS_DIR = path.resolve(__dirname, '../../../../docs/screenshots');

function createSilentWavBytes(): Buffer {
  const sampleRate = 8000;
  const dataSize = 8000;
  const buf = Buffer.alloc(44 + dataSize);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate, 28);
  buf.writeUInt16LE(1, 32);
  buf.writeUInt16LE(8, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);
  buf.fill(128, 44);
  return buf;
}

test.describe('A22 Creator Studio UI (/studio) E2E', () => {
  test('blocks USER role from /studio with 403 Access denied', async ({ page }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);
    await installMockApiRoutes(page, {
      devDemoDefaultRole: 'USER',
    });

    await page.goto('/studio');
    await expect(page).toHaveURL(/\/login\?returnTo=%2Fstudio/);
    await page.getByRole('button', { name: /Continue demo account/i }).click();

    await expect(page).toHaveURL(/\/studio$/);
    await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
    await expect(page.getByText(/Your account role \(USER\)/i)).toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });

  test('CREATOR creates Artist -> Album -> uploads audio track with CSRF multipart FormData -> edits & deletes track, capturing screenshots', async ({
    page,
  }) => {
    const { consoleErrors, pageErrors } = attachUnexpectedErrorListeners(page);
    const controller = await installMockApiRoutes(page, {
      devDemoDefaultRole: 'CREATOR',
      initialTheme: 'DARK',
      initialCreatorTracks: [
        {
          id: 'creator-hidden-e2e-001',
          title: 'Admin Flagged Track',
          artistIds: ['creator-artist-init'],
          artistNames: ['Existing Alias'],
          albumId: 'creator-album-init',
          albumTitle: 'Existing EP',
          trackNumber: 1,
          durationMs: 120_000,
          audioUrl: '/api/v1/media/seed/existing.wav',
          coverUrl: null,
          playCount: 640,
          status: 'HIDDEN',
          ownerUserId: '550e8400-e29b-41d4-a716-446655440000',
          createdAt: '2026-12-04T00:00:00.000Z',
        },
      ],
    });

    await page.setViewportSize({ width: 1280, height: 800 });

    await page.goto('/studio');
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/studio$/);
    await expect(page.getByRole('heading', { name: 'Artist Profile', level: 1 })).toBeVisible();
    await expect(page.getByText('Followers')).toBeVisible();

    // 1. Create Artist profile via Edit/Create popup modal
    await page.getByRole('button', { name: 'Create artist profile' }).click();
    const artistDialog = page.getByRole('dialog');
    await artistDialog.getByLabel(/Artist name/i).fill('Nova Echo');
    await artistDialog.getByLabel(/Artist bio/i).fill('Original ambient & lo-fi beats.');
    await artistDialog.getByRole('button', { name: 'Save' }).click();
    await expect(artistDialog).toHaveCount(0);
    await expect(page.getByText('Nova Echo', { exact: true })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Edit artist profile' })).toBeVisible();

    // 2. Create Album via independent Albums sidebar page
    const sidebar = page.getByRole('complementary', { name: 'Primary sidebar' });
    await sidebar.getByRole('link', { name: 'Albums' }).click();
    await expect(page).toHaveURL(/\/studio\/albums$/);
    await expect(page.getByText('Followers')).toHaveCount(0);
    await page.getByRole('button', { name: 'Create album' }).first().click();
    await page.getByLabel('Album title').fill('Neon Dawn');
    await page.getByRole('dialog').getByRole('button', { name: 'Create album' }).click();
    await expect(page.getByRole('heading', { name: 'Neon Dawn' })).toBeVisible();
    await page.screenshot({
      path: 'C:/Users/nguye/.gemini/antigravity/brain/3dff0f52-fc8a-4290-9aa9-0f51e6a40338/scratch/studio-albums-desktop.png',
    });

    // 3. Upload Track via independent Upload Track sidebar page
    await sidebar.getByRole('link', { name: 'Upload Track' }).click();
    await expect(page).toHaveURL(/\/studio\/upload$/);
    await page.setInputFiles('#track-audio-input', {
      name: 'neon-sunrise.wav',
      mimeType: 'audio/wav',
      buffer: createSilentWavBytes(),
    });
    await expect(page.getByLabel('Audio preview before upload')).toBeVisible();
    await page.getByLabel('Track title').fill('Neon Sunrise');
    await page.getByRole('button', { name: /Upload & Publish Track/i }).click();

    await expect(page.getByText('Track published live immediately')).toBeVisible();
    const uploadCalls = controller.getCreatorUploadCalls();
    expect(uploadCalls).toHaveLength(1);
    expect(uploadCalls[0]?.title).toBe('Neon Sunrise');
    expect(uploadCalls[0]?.audioFilename).toBe('neon-sunrise.wav');
    expect(uploadCalls[0]?.csrfHeader).toBe('csrf_e2e_session_token');

    // 4. Inspect independent My Tracks page -> capture desktop screenshot
    await sidebar.getByRole('link', { name: 'My Tracks' }).click();
    await expect(page).toHaveURL(/\/studio\/tracks$/);
    await expect(page.getByText('Neon Sunrise', { exact: true })).toBeVisible();
    await expect(page.getByText('PUBLISHED', { exact: true })).toBeVisible();
    await expect(page.getByText('Admin Flagged Track')).toBeVisible();
    await expect(page.getByText('HIDDEN by Admin')).toBeVisible();
    await expect(page.getByTestId('creator-track-plays-creator-hidden-e2e-001')).toContainText(
      '640 plays',
    );

    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'a22-studio-desktop.png'),
      fullPage: true,
      animations: 'disabled',
    });

    // Edit & Delete track cleanly
    await page.getByRole('button', { name: 'Edit Neon Sunrise' }).click();
    await page.getByLabel('Track title').fill('Neon Sunrise (Extended)');
    await page.getByRole('button', { name: 'Save track' }).click();
    await expect(page.getByText('Neon Sunrise (Extended)').first()).toBeVisible();

    // Capture mobile screenshot
    await page.setViewportSize({ width: 390, height: 844 });
    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 'a22-studio-mobile.png'),
      fullPage: true,
      animations: 'disabled',
    });

    await page.getByRole('button', { name: 'Delete Neon Sunrise (Extended)' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete track' }).click();
    await expect(
      page.getByRole('button', { name: 'Edit Neon Sunrise (Extended)' }),
    ).not.toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
