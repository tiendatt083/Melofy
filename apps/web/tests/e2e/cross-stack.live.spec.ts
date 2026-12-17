import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../../..');
const SEED_MP3_PATH = path.join(REPO_ROOT, 'apps/api/storage/seed/demo-track-001.mp3');
const SCREENSHOTS_DIR = path.join(REPO_ROOT, 'docs/screenshots');

// Minimal valid 1x1 PNG bytes for live upload verification
const TINY_VALID_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64',
);

const IS_LIVE_ENABLED = process.env.MELOFY_LIVE_E2E === 'true';

async function signInAsDevSlot(page: Page, userSlot: 'primary' | 'creator' | 'admin') {
  const res = await page.evaluate(async (slot) => {
    const r = await fetch('/api/v1/auth/dev-demo', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ userSlot: slot }),
    });
    return { status: r.status, body: await r.json() };
  }, userSlot);
  expect(res.status).toBe(200);
  await page.reload({ waitUntil: 'networkidle' });
  return res.body.data as { id: string; role: string; csrfToken: string };
}

test.describe('S03 Cross-stack live integration & E2E (4 roles + real Postgres + audio)', () => {
  test.skip(
    !IS_LIVE_ENABLED,
    'Skipped during mocked CI run; set MELOFY_LIVE_E2E=true with live disposable *_test DB + API.',
  );

  test('executes Guest -> User -> Creator -> Admin -> Security & Responsive journeys against live Express + PostgreSQL + LocalStorage', async ({
    page,
    browser,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const text = msg.text();
        // Allow intentional negative auth/forbidden checks triggered during RBAC tests
        const allowed =
          text.includes('status of 401') ||
          text.includes('status of 403') ||
          text.includes('status of 404') ||
          text.includes('status of 409');
        if (!allowed) consoleErrors.push(text);
      }
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // =========================================================
    // 1. GUEST FLOW: Catalog, real <audio>, 10s playCount & dedup
    // =========================================================
    const guestUnauthorizedResponses: number[] = [];
    page.on('response', (resp) => {
      const url = resp.url();
      if (
        resp.status() === 401 &&
        (url.includes('/api/v1/music/') || url.includes('/api/v1/auth/providers'))
      ) {
        guestUnauthorizedResponses.push(resp.status());
      }
    });

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    await expect(page.getByRole('heading', { name: 'Discover albums' })).toBeVisible();
    await expect(
      page.getByRole('complementary', { name: 'Primary sidebar' }).getByText('Guest'),
    ).toBeVisible();

    // Responsive horizontal overflow check across Desktop / Tablet / Mobile
    for (const vp of [
      { width: 1440, height: 900 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth,
      );
      expect(overflow).toBe(false);
    }
    await page.setViewportSize({ width: 1440, height: 900 });

    // Search (debounce + pagination), Artist detail, Album detail, Top charts
    await page.goto('/search');
    await page.getByPlaceholder(/search tracks, artists, albums/i).fill('Midnight');
    await expect(page.getByText('Midnight Dreams')).toBeVisible();

    await page.goto('/artist/demo-artist-001');
    await expect(page.getByRole('heading', { name: 'Luna Collective' })).toBeVisible();

    await page.goto('/album/demo-album-001');
    await expect(page.getByRole('heading', { name: 'Velvet Nights' })).toBeVisible();
    const initialPlayCountText = await page
      .getByTestId('track-play-count-demo-track-001')
      .textContent();
    const initialPlays = Number((initialPlayCountText ?? '0').replace(/[^\d]/g, ''));
    const initialQuietPlayCountText = await page
      .getByTestId('track-play-count-demo-track-002')
      .textContent();
    const initialQuietPlays = Number((initialQuietPlayCountText ?? '0').replace(/[^\d]/g, ''));

    // Real <audio> playback + >=10s play count & session deduplication
    const guestPlayPromise = page.waitForResponse(
      (r) =>
        r.url().includes('/api/v1/music/tracks/demo-track-001/play') &&
        r.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Play Midnight Dreams' }).click();

    const audioReady = await page.evaluate(async () => {
      const audio = document.querySelector('audio');
      if (!audio) return false;
      for (let i = 0; i < 40; i++) {
        if (audio.readyState > 0 && !audio.paused) return true;
        await new Promise((r) => setTimeout(r, 150));
      }
      return audio.readyState > 0;
    });
    expect(audioReady).toBe(true);

    // Wait for real 10s accumulated play timer to fire POST /music/tracks/:id/play
    const guestPlayResp = await guestPlayPromise;
    expect([200, 201]).toContain(guestPlayResp.status());
    const guestPlayJson = (await guestPlayResp.json()) as {
      data: { counted: boolean; playCount: number };
    };
    expect(guestPlayJson.data.counted).toBe(true);
    expect(guestPlayJson.data.playCount).toBe(initialPlays + 1);

    // Verify retry with identical playbackSessionId deduplicates (200 counted: false)
    const sentPayload = guestPlayResp.request().postDataJSON() as { playbackSessionId: string };
    const dupRes = await page.evaluate(async (sid) => {
      const r = await fetch('/api/v1/music/tracks/demo-track-001/play', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ playbackSessionId: sid }),
      });
      return { status: r.status, body: await r.json() };
    }, sentPayload.playbackSessionId);
    expect(dupRes.status).toBe(200);
    expect(dupRes.body.data.counted).toBe(false);
    expect(dupRes.body.data.playCount).toBe(initialPlays + 1);

    await page.goto('/top');
    await expect(page.getByRole('heading', { name: 'Top Music' })).toBeVisible();
    await expect(page.getByText('Midnight Dreams')).toBeVisible();
    expect(guestUnauthorizedResponses).toEqual([]);

    // Open-redirect sanitization check
    await page.goto('/login?returnTo=//evil.com');
    await expect(page.locator('[data-return-to="/"]')).toBeVisible();

    // =========================================================
    // 2. USER FLOW: Dev-demo login, Playlist CRUD + 409, Likes, History, Creator request, Logout
    // =========================================================
    await page.goto('/login');
    await page.getByRole('button', { name: /Continue demo account/i }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole('complementary', { name: 'Primary sidebar' }).getByText('USER'),
    ).toBeVisible();

    // Verify GET /auth/me returns role USER
    const meCheck = await page.evaluate(async () => {
      const r = await fetch('/api/v1/auth/me', { credentials: 'include' });
      return r.json();
    });
    expect(meCheck.data.role).toBe('USER');

    // Protected route security: USER denied on /studio and /admin
    await page.goto('/studio');
    await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();

    // Playlist Create, Add tracks, Reorder, 409 Version Conflict recovery, Delete
    await page.goto('/library');
    await page.getByRole('button', { name: /New playlist|Create playlist/i }).click();
    await page.getByLabel(/playlist name/i).fill('Live S03 Playlist');
    await page.getByRole('dialog').getByRole('button', { name: 'Create playlist' }).click();
    await expect(page.getByRole('link', { name: /Live S03 Playlist/i })).toBeVisible();
    await page.getByRole('link', { name: /Live S03 Playlist/i }).click();
    await expect(page.getByRole('heading', { name: 'Live S03 Playlist' })).toBeVisible();

    const playlistId = page.url().split('/playlist/')[1]!;
    // Add 2 tracks via album page (via TrackRow More actions -> Add to playlist)
    await page.goto('/album/demo-album-001');
    await page.getByRole('button', { name: 'More actions for Midnight Dreams' }).click();
    await page.getByText('Add to playlist').click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Live S03 Playlist/i })
      .click();
    await expect(page.getByRole('dialog')).not.toBeVisible();

    await page.getByRole('button', { name: 'More actions for Quiet Signals' }).click();
    await page.getByText('Add to playlist').click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /Live S03 Playlist/i })
      .click();
    await expect(page.getByRole('dialog')).not.toBeVisible();

    await page.goto(`/playlist/${playlistId}`);
    await expect(page.getByText('Midnight Dreams')).toBeVisible();
    await expect(page.getByText('Quiet Signals')).toBeVisible();

    // Reorder track (Move Quiet Signals up from position 2 -> position 1)
    await page.getByRole('button', { name: 'Move Quiet Signals up from position 2' }).click();
    await expect(
      page.getByRole('button', { name: 'Move Quiet Signals down from position 1' }),
    ).toBeVisible();

    // Simulate stale version 409 conflict by updating via API in background then clicking Edit details in UI
    await page.evaluate(
      async ({ id, csrf }) => {
        const current = await (
          await fetch(`/api/v1/playlists/${id}`, { credentials: 'include' })
        ).json();
        await fetch(`/api/v1/playlists/${id}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf },
          body: JSON.stringify({ name: 'Server Bumped Title', version: current.data.version }),
        });
      },
      { id: playlistId, csrf: meCheck.data.csrfToken as string },
    );

    await page.getByRole('button', { name: 'Edit details' }).click();
    await page.getByLabel(/playlist name/i).fill('Stale Client Title');
    await page.getByRole('button', { name: 'Save changes' }).click();
    await expect(page.getByRole('button', { name: 'Refresh playlist' })).toBeVisible();
    await page.getByRole('button', { name: 'Refresh playlist' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('dialog')).not.toBeVisible();
    await expect(page.getByRole('heading', { name: 'Server Bumped Title' })).toBeVisible();

    // Delete playlist
    await page.getByRole('button', { name: 'Delete playlist' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete playlist' }).click();
    await expect(page).toHaveURL(/\/library$/);

    // Like / Unlike -> verify /liked
    await page.goto('/album/demo-album-001');
    const likeRespPromise = page.waitForResponse(
      (r) =>
        r.url().includes('/api/v1/library/liked/tracks/demo-track-002') &&
        r.request().method() === 'PUT',
    );
    await page.getByRole('button', { name: 'Like Quiet Signals' }).click();
    const likeResp = await likeRespPromise;
    expect([200, 201, 204]).toContain(likeResp.status());
    await page.goto('/liked');
    await expect(page.getByText('Quiet Signals')).toBeVisible();

    // Authenticated playback -> POST /history writes Recently Played + increments playCount atomically
    await page.goto('/album/demo-album-001');
    const historyPromise = page.waitForResponse(
      (r) => r.url().includes('/api/v1/history') && r.request().method() === 'POST',
    );
    await page.getByRole('button', { name: 'Play Quiet Signals' }).click();
    const historyResp = await historyPromise;
    expect(historyResp.status()).toBe(201);

    await page.goto('/recently-played');
    await expect(page.getByText('Quiet Signals')).toBeVisible();
    await page.goto('/top');
    await expect(page.getByTestId('track-play-count-demo-track-002')).toContainText(
      String(initialQuietPlays + 1),
    );

    // Settings -> Submit Become a Creator request -> PENDING
    await page.goto('/settings');
    await page.getByLabel(/Stage name/i).fill('Live Stage Alias');
    await page.getByLabel(/Bio/i).fill('Live cross-stack integration Creator applicant.');
    await page.getByRole('button', { name: 'Submit Creator application' }).click();
    await expect(page.getByText('Application under Admin review')).toBeVisible();

    // Logout clears session & redirects off protected route
    await page
      .getByLabel('Account security and session controls')
      .getByRole('button', { name: 'Sign out' })
      .click();
    await expect(page).toHaveURL(/\/login/);
    await page.goto('/library');
    await expect(page).toHaveURL(/\/login\?returnTo=%2Flibrary/);

    // =========================================================
    // 3. CREATOR FLOW: Create Artist/Album, Upload real MP3 -> Published -> Play on Home/Search
    // =========================================================
    await signInAsDevSlot(page, 'creator');
    await page.goto('/studio');
    await expect(page.getByRole('heading', { name: 'Creator Studio' })).toBeVisible();

    // Wrong role guard: CREATOR denied on /admin
    await page.goto('/admin');
    await expect(page.getByRole('heading', { name: 'Access denied' })).toBeVisible();

    await page.goto('/studio');
    await page.getByRole('button', { name: 'New artist' }).click();
    await page.getByLabel(/Artist name/i).fill('S03 Live Creator');
    await page.getByLabel(/Artist bio/i).fill('Verified real PostgreSQL studio artist.');
    await page.getByRole('button', { name: 'Create artist profile' }).click();
    await expect(page.getByRole('button', { name: 'S03 Live Creator' })).toBeVisible();

    await page.getByRole('tab', { name: 'Albums' }).click();
    await page.getByRole('button', { name: 'Create album' }).first().click();
    await page.getByLabel('Album title').fill('S03 Live Album');
    await page.getByRole('dialog').getByRole('button', { name: 'Create album' }).click();
    await expect(page.getByRole('heading', { name: 'S03 Live Album' })).toBeVisible();

    expect(existsSync(SEED_MP3_PATH)).toBe(true);
    await page.getByRole('tab', { name: 'Upload Track' }).click();
    await page.setInputFiles('#track-audio-input', {
      name: 'live-track.mp3',
      mimeType: 'audio/mpeg',
      buffer: readFileSync(SEED_MP3_PATH),
    });
    await page.setInputFiles('#track-cover-input', {
      name: 'live-cover.png',
      mimeType: 'image/png',
      buffer: TINY_VALID_PNG,
    });
    await page.getByLabel('Track title').fill('S03 Real Uploaded Anthem');
    await page.getByLabel('Target album').selectOption({ label: 'S03 Live Album' });
    await page.getByRole('button', { name: /Upload & Publish Track/i }).click();
    await expect(page.getByText('Track published live immediately')).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 's03-live-creator-upload.png'),
      fullPage: true,
    });

    // Creator cannot mutate another user's track (404/403)
    const crossOwnerPatch = await page.evaluate(async () => {
      const me = await (await fetch('/api/v1/auth/me', { credentials: 'include' })).json();
      const r = await fetch('/api/v1/creator/tracks/demo-track-001', {
        method: 'PATCH',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-CSRF-Token': me.data.csrfToken,
        },
        body: JSON.stringify({ title: 'Unauthorized Overwrite' }),
      });
      return r.status;
    });
    expect([403, 404]).toContain(crossOwnerPatch);

    // Immediately visible & searchable on public /search
    await page.goto('/search');
    await page.getByPlaceholder(/search tracks, artists, albums/i).fill('S03 Real Uploaded Anthem');
    await expect(page.getByText('S03 Real Uploaded Anthem')).toBeVisible();

    // =========================================================
    // 4. ADMIN FLOW: Approve Creator Request, Hide -> Invisible to Guest, Restore -> Delete permanently
    // =========================================================
    await signInAsDevSlot(page, 'admin');
    await page.goto('/admin');
    await expect(page).toHaveURL(/\/admin\/tracks$/);
    await expect(page.getByRole('heading', { name: 'Track Moderation', level: 1 })).toBeVisible();

    // Approve Live Stage Alias -> promotes USER to CREATOR
    const sidebar = page.getByRole('complementary', { name: 'Primary sidebar' });
    await sidebar.getByRole('link', { name: 'Creator Requests' }).click();
    await expect(page).toHaveURL(/\/admin\/creator-requests$/);
    await expect(page.getByText('Live Stage Alias')).toBeVisible();
    await page.getByRole('button', { name: 'Approve Live Stage Alias' }).click();
    await expect(page.getByRole('heading', { name: 'Live Stage Alias' })).not.toBeVisible();

    // Hide uploaded track -> verify Guest cannot see it on /search -> Restore -> Delete permanently
    await sidebar.getByRole('link', { name: 'Track Moderation' }).click();
    await expect(page).toHaveURL(/\/admin\/tracks$/);
    await page.getByLabel(/Filter tracks/i).fill('S03 Real Uploaded Anthem');
    await expect(page.getByText('S03 Real Uploaded Anthem', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Hide S03 Real Uploaded Anthem' }).click();
    await expect(
      page.getByRole('button', { name: 'Restore S03 Real Uploaded Anthem' }),
    ).toBeVisible();

    await page.screenshot({
      path: path.join(SCREENSHOTS_DIR, 's03-live-admin-moderation.png'),
      fullPage: true,
    });

    // Separate Guest browser context verifies hidden track disappears from public /search
    const guestCtx = await browser.newContext();
    const guestPage = await guestCtx.newPage();
    await guestPage.goto('/search');
    await guestPage
      .getByPlaceholder(/search tracks, artists, albums/i)
      .fill('S03 Real Uploaded Anthem');
    await expect(
      guestPage.getByRole('heading', { name: 'No results for "S03 Real Uploaded Anthem"' }),
    ).toBeVisible();
    await guestCtx.close();

    // Restore then permanently delete track
    await page.getByRole('button', { name: 'Restore S03 Real Uploaded Anthem' }).click();
    await expect(page.getByRole('button', { name: 'Hide S03 Real Uploaded Anthem' })).toBeVisible();
    await page.getByRole('button', { name: 'Delete permanently S03 Real Uploaded Anthem' }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: 'Delete permanently' }).click();
    await expect(page.getByText('S03 Real Uploaded Anthem', { exact: true })).not.toBeVisible();

    expect(consoleErrors).toEqual([]);
    expect(pageErrors).toEqual([]);
  });
});
