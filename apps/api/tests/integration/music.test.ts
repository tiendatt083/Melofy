import { randomUUID } from 'node:crypto';
import { TrackDtoSchema } from '@melofy/shared';
import type { Express } from 'express';
import request from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  PLAY_RATE_LIMIT_PER_MINUTE,
  SEARCH_RATE_LIMIT_PER_MINUTE,
} from '../../src/features/music/music.routes.js';
import {
  createAlbum,
  createArtist,
  createCatalog,
  createTestDb,
  createTrack,
  resetDb,
} from './factories.js';
import { as, signIn, testApp } from './http.js';

const db = createTestDb();
let app: Express;

beforeEach(async () => {
  await resetDb(db);
  app = testApp(db);
});
afterAll(async () => {
  await db.$disconnect();
});

const get = (path: string) => request(app).get(`/api/v1/music${path}`);
const play = (trackId: string, body: unknown) =>
  request(app)
    .post(`/api/v1/music/tracks/${trackId}/play`)
    .send(body as object);

/** Two artists: "Luna" (2 visible + 1 hidden track) and "Nova" (1 visible), plus a hidden-only album. */
async function seedCatalog() {
  const luna = await createArtist(db, { name: 'Luna Collective' });
  const nova = await createArtist(db, { name: 'Nova Sound' });
  const lunaAlbum = await createAlbum(db, luna.id, {
    title: 'Velvet Nights',
    releaseDate: '2026-03-01',
  });
  const novaAlbum = await createAlbum(db, nova.id, {
    title: 'Soft Echoes',
    releaseDate: '2026-05-01',
  });
  const hiddenAlbum = await createAlbum(db, nova.id, {
    title: 'Ghost Tapes',
    releaseDate: '2026-06-01',
  });
  const midnight = await createTrack(db, lunaAlbum, luna.id, {
    title: 'Midnight Dreams',
    trackNumber: 2,
    playCount: 50,
  });
  const quiet = await createTrack(db, lunaAlbum, luna.id, {
    title: 'Quiet Signals',
    trackNumber: 1,
    playCount: 10,
  });
  const secret = await createTrack(db, lunaAlbum, luna.id, {
    title: 'Secret Midnight',
    trackNumber: 3,
    playCount: 999,
    status: 'HIDDEN',
  });
  const echo = await createTrack(db, novaAlbum, nova.id, { title: 'Echo Drift', playCount: 30 });
  const ghost = await createTrack(db, hiddenAlbum, nova.id, { title: 'Ghost', status: 'HIDDEN' });
  return { luna, nova, lunaAlbum, novaAlbum, hiddenAlbum, midnight, quiet, secret, echo, ghost };
}

describe('GET /music/home', () => {
  it('returns PUBLISHED-only sections from PostgreSQL with audioUrl and playCount', async () => {
    const c = await seedCatalog();
    const res = await get('/home');

    expect(res.status).toBe(200);
    const { hero, sections } = res.body.data;
    const trackIds = sections.freshPicks.map((track: { id: string }) => track.id);
    expect(trackIds).toHaveLength(3);
    expect(trackIds).not.toContain(c.secret.id);
    expect(trackIds).not.toContain(c.ghost.id);
    for (const track of sections.freshPicks) {
      expect(TrackDtoSchema.parse(track)).toMatchObject({ status: 'PUBLISHED' });
      expect(track.audioUrl).toMatch(/^\/api\/v1\/media\//);
    }

    expect(sections.discoverAlbums.map((album: { id: string }) => album.id)).toEqual([
      c.novaAlbum.id,
      c.lunaAlbum.id,
    ]);
    expect(sections.discoverAlbums[1].totalTracks).toBe(2);
    // Luna: 50 + 10 visible plays (hidden 999 ignored) > Nova: 30.
    expect(sections.featuredArtists.map((artist: { id: string }) => artist.id)).toEqual([
      c.luna.id,
      c.nova.id,
    ]);
    expect(hero).toMatchObject({
      featuredAlbumId: c.lunaAlbum.id,
      ctaHref: `/album/${c.lunaAlbum.id}`,
    });
  });

  it('returns empty sections and no hero for an empty catalog', async () => {
    const res = await get('/home');
    expect(res.body.data).toEqual({
      hero: null,
      sections: { discoverAlbums: [], freshPicks: [], featuredArtists: [] },
    });
  });
});

describe('GET /music/tracks/:id', () => {
  it('returns a PUBLISHED track and 404 TRACK_NOT_FOUND for hidden, missing or oversized ids', async () => {
    const c = await seedCatalog();
    const ok = await get(`/tracks/${c.midnight.id}`);
    expect(ok.status).toBe(200);
    expect(ok.body.data).toMatchObject({ id: c.midnight.id, artistNames: ['Luna Collective'] });

    for (const id of [c.secret.id, 'missing', 'x'.repeat(65)]) {
      const res = await get(`/tracks/${id}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('TRACK_NOT_FOUND');
    }
  });

  it('shows a HIDDEN track to its owner and to an Admin only', async () => {
    const owner = await signIn(db, 'CREATOR');
    const stranger = await signIn(db, 'CREATOR');
    const admin = await signIn(db, 'ADMIN');
    const { album, artist } = await createCatalog(db, 0);
    const hidden = await createTrack(db, album, artist.id, {
      status: 'HIDDEN',
      ownerUserId: owner.userId,
    });
    const path = `/api/v1/music/tracks/${hidden.id}`;

    expect((await as(app, owner, 'get', path)).status).toBe(200);
    expect((await as(app, admin, 'get', path)).status).toBe(200);
    expect((await as(app, stranger, 'get', path)).status).toBe(404);
    expect((await as(app, null, 'get', path)).status).toBe(404);
  });
});

describe('POST /music/tracks/:id/play', () => {
  it('counts once per playbackSessionId: 201 then idempotent 200', async () => {
    const c = await seedCatalog();
    const sessionId = randomUUID();

    const first = await play(c.echo.id, { playbackSessionId: sessionId });
    const retry = await play(c.echo.id, { playbackSessionId: sessionId });
    const another = await play(c.echo.id, { playbackSessionId: randomUUID() });

    expect(first.status).toBe(201);
    expect(first.body.data).toEqual({ trackId: c.echo.id, playCount: 31, counted: true });
    expect(retry.status).toBe(200);
    expect(retry.body.data).toEqual({ trackId: c.echo.id, playCount: 31, counted: false });
    expect(another.body.data.playCount).toBe(32);
    expect((await db.track.findUniqueOrThrow({ where: { id: c.echo.id } })).playCount).toBe(32);
    expect(await db.guestPlayEvent.count()).toBe(2);
  });

  it('never double-counts concurrent duplicates', async () => {
    const c = await seedCatalog();
    const sessionId = randomUUID();
    const results = await Promise.all(
      Array.from({ length: 8 }, () => play(c.quiet.id, { playbackSessionId: sessionId })),
    );
    expect(results.filter((res) => res.body.data.counted)).toHaveLength(1);
    expect((await db.track.findUniqueOrThrow({ where: { id: c.quiet.id } })).playCount).toBe(11);
  });

  it.each([
    ['missing body', undefined],
    ['non-UUID session', { playbackSessionId: 'abc' }],
    ['unknown field', { playbackSessionId: randomUUID(), count: 5 }],
  ])('rejects %s with 400 VALIDATION_ERROR', async (_label, body) => {
    const c = await seedCatalog();
    const res = await play(c.echo.id, body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects HIDDEN and missing tracks with 404 and leaves counts untouched', async () => {
    const c = await seedCatalog();
    for (const id of [c.secret.id, 'no-such-track']) {
      const res = await play(id, { playbackSessionId: randomUUID() });
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('TRACK_NOT_FOUND');
    }
    expect((await db.track.findUniqueOrThrow({ where: { id: c.secret.id } })).playCount).toBe(999);
    expect(await db.guestPlayEvent.count()).toBe(0);
  });

  it('rate-limits per client with 429 RATE_LIMITED, retryAfter and Retry-After', async () => {
    const c = await seedCatalog();
    for (let i = 0; i < PLAY_RATE_LIMIT_PER_MINUTE; i++) {
      await play(c.echo.id, { playbackSessionId: randomUUID() });
    }
    const res = await play(c.echo.id, { playbackSessionId: randomUUID() });
    expect(res.status).toBe(429);
    expect(res.body.error).toMatchObject({ code: 'RATE_LIMITED' });
    expect(res.body.error.retryAfter).toBeGreaterThan(0);
    expect(Number(res.headers['retry-after'])).toBe(res.body.error.retryAfter);
  });
});

describe('GET /music/search', () => {
  it.each(['', ' ', 'a', '  a  ', 'x'.repeat(101)])('rejects q=%j with 400', async (q) => {
    const res = await get('/search').query({ q });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects an unknown type and out-of-range limit', async () => {
    expect((await get('/search').query({ q: 'mid', type: 'playlist' })).status).toBe(400);
    expect((await get('/search').query({ q: 'mid', limit: 101 })).status).toBe(400);
  });

  it('type=all returns every group, case-insensitive, matching artist names too, never HIDDEN', async () => {
    const c = await seedCatalog();
    const res = await get('/search').query({ q: 'LUNA' });

    expect(res.status).toBe(200);
    expect(res.body.data.type).toBe('all');
    const trackIds = res.body.data.tracks.items.map((track: { id: string }) => track.id);
    expect(trackIds).toEqual([c.midnight.id, c.quiet.id]);
    expect(res.body.data.artists.items.map((a: { id: string }) => a.id)).toEqual([c.luna.id]);
    expect(res.body.data.albums.items.map((a: { id: string }) => a.id)).toEqual([c.lunaAlbum.id]);

    const hidden = await get('/search').query({ q: 'secret' });
    expect(hidden.body.data.tracks.items).toEqual([]);
    const ghost = await get('/search').query({ q: 'ghost', type: 'album' });
    expect(ghost.body.data.albums.items).toEqual([]);
  });

  it('treats %, _ and backslash in q as literal characters', async () => {
    await seedCatalog();
    for (const q of ['%%', '__', '\\\\']) {
      const res = await get('/search').query({ q });
      expect(res.status).toBe(200);
      expect(res.body.data.tracks.items).toEqual([]);
      expect(res.body.data.artists.items).toEqual([]);
      expect(res.body.data.albums.items).toEqual([]);
    }
  });

  it('paginates each group with its own offset when type=all', async () => {
    await seedCatalog();
    const res = await get('/search').query({ q: 'i', limit: 1, tracksOffset: 1, albumsOffset: 0 });
    // q must be >= 2 chars
    expect(res.status).toBe(400);

    const page = await get('/search').query({
      q: 'ig',
      limit: 1,
      tracksOffset: 1,
      artistsOffset: 0,
      albumsOffset: 0,
    });
    // "Midnight Dreams", "Quiet Signals" match "ig" (Secret Midnight is hidden).
    expect(page.body.data.tracks).toMatchObject({ limit: 1, offset: 1, hasMore: false });
    expect(page.body.data.tracks.items[0].title).toBe('Quiet Signals');
    expect(page.body.data.albums).toMatchObject({ offset: 0 });
  });

  it('single-type queries return only that group', async () => {
    await seedCatalog();
    for (const type of ['track', 'artist', 'album'] as const) {
      const res = await get('/search').query({ q: 'nova', type });
      const groups = Object.keys(res.body.data).filter((key) =>
        ['tracks', 'artists', 'albums'].includes(key),
      );
      expect(groups).toEqual([`${type}s`]);
    }
  });

  it('rate-limits search with the 429 envelope', async () => {
    for (let i = 0; i < SEARCH_RATE_LIMIT_PER_MINUTE; i++) {
      await get('/search').query({ q: 'zz', type: 'artist' });
    }
    const res = await get('/search').query({ q: 'zz' });
    expect(res.status).toBe(429);
    expect(res.body).toMatchObject({ success: false, error: { code: 'RATE_LIMITED' } });
    expect(res.body.requestId).toBeTruthy();
  });
});

describe('artists', () => {
  it('returns detail, 404 ARTIST_NOT_FOUND for unknown ids', async () => {
    const c = await seedCatalog();
    expect((await get(`/artists/${c.luna.id}`)).body.data).toMatchObject({
      id: c.luna.id,
      name: 'Luna Collective',
    });
    const missing = await get('/artists/nope');
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('ARTIST_NOT_FOUND');
  });

  it('paginates albums newest release first and skips albums with no visible track', async () => {
    const c = await seedCatalog();
    const extra = await createAlbum(db, c.nova.id, { title: 'Older', releaseDate: '2025-01-01' });
    await createTrack(db, extra, c.nova.id);

    const first = await get(`/artists/${c.nova.id}/albums`).query({ limit: 1 });
    const second = await get(`/artists/${c.nova.id}/albums`).query({ limit: 1, offset: 1 });

    expect(first.body.data.map((a: { id: string }) => a.id)).toEqual([c.novaAlbum.id]);
    expect(first.body.pagination).toEqual({ limit: 1, offset: 0, hasMore: true });
    expect(second.body.data.map((a: { id: string }) => a.id)).toEqual([extra.id]);
    expect(second.body.pagination.hasMore).toBe(false);
  });

  it('lists popular PUBLISHED tracks by playCount', async () => {
    const c = await seedCatalog();
    const res = await get(`/artists/${c.luna.id}/tracks`);
    expect(res.body.data.map((t: { id: string }) => t.id)).toEqual([c.midnight.id, c.quiet.id]);
    expect((await get('/artists/nope/tracks')).status).toBe(404);
  });
});

describe('albums', () => {
  it('returns detail with PUBLISHED totalTracks and 404 ALBUM_NOT_FOUND', async () => {
    const c = await seedCatalog();
    expect((await get(`/albums/${c.lunaAlbum.id}`)).body.data).toMatchObject({
      id: c.lunaAlbum.id,
      totalTracks: 2,
      releaseDate: '2026-03-01',
      artistNames: ['Luna Collective'],
    });
    const missing = await get(`/albums/${'y'.repeat(200)}`);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('ALBUM_NOT_FOUND');
  });

  it('lists tracks by trackNumber, excluding HIDDEN, with pagination', async () => {
    const c = await seedCatalog();
    const all = await get(`/albums/${c.lunaAlbum.id}/tracks`);
    expect(all.body.data.map((t: { id: string }) => t.id)).toEqual([c.quiet.id, c.midnight.id]);
    expect(all.body.data[0]).toMatchObject({ durationMs: 180_000, playCount: 10 });

    const paged = await get(`/albums/${c.lunaAlbum.id}/tracks`).query({ limit: 1, offset: 1 });
    expect(paged.body.data.map((t: { id: string }) => t.id)).toEqual([c.midnight.id]);
    expect(paged.body.pagination).toEqual({ limit: 1, offset: 1, hasMore: false });

    expect((await get(`/albums/${c.lunaAlbum.id}/tracks`).query({ limit: 0 })).status).toBe(400);
    expect((await get('/albums/nope/tracks')).status).toBe(404);
  });
});
