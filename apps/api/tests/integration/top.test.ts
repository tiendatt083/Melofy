import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createAlbum, createArtist, createTestDb, createTrack, resetDb } from './factories.js';
import { type Actor, as, signIn, testApp } from './http.js';

const db = createTestDb();
let app: Express;
let alice: Actor;

beforeEach(async () => {
  await resetDb(db);
  app = testApp(db);
  alice = await signIn(db, 'USER', 'Alice');
});
afterAll(async () => {
  await db.$disconnect();
});

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (d: number) => new Date(Date.now() - d * DAY);

async function seed() {
  const a = await createArtist(db, { name: 'Alpha' });
  const b = await createArtist(db, { name: 'Bravo' });
  const albumA = await createAlbum(db, a.id);
  const albumB = await createAlbum(db, b.id);
  const oldHit = await createTrack(db, albumA, a.id, { title: 'Old Hit', playCount: 100 });
  const fresh = await createTrack(db, albumB, b.id, { title: 'Fresh', playCount: 3 });
  const hidden = await createTrack(db, albumB, b.id, {
    title: 'Hidden',
    playCount: 999,
    status: 'HIDDEN',
  });
  return { a, b, oldHit, fresh, hidden };
}

async function guestPlays(trackId: string, count: number, at: Date) {
  await db.guestPlayEvent.createMany({
    data: Array.from({ length: count }, () => ({
      trackId,
      playbackSessionId: randomUUID(),
      createdAt: at,
    })),
  });
}

const ids = (res: { body: { data: { track?: { id: string }; artist?: { id: string } }[] } }) =>
  res.body.data.map((item) => item.track?.id ?? item.artist?.id);

describe('B18 top charts', () => {
  it('long_term ranks by stored playCount, excludes HIDDEN, works for Guest and users', async () => {
    const { oldHit, fresh, a, b } = await seed();
    for (const actor of [null, alice]) {
      const res = await as(app, actor, 'get', '/api/v1/music/top/tracks?timeRange=long_term');
      expect(res.status).toBe(200);
      expect(ids(res)).toEqual([oldHit.id, fresh.id]);
      expect(res.body.data[0]).toMatchObject({
        rank: 1,
        timeRange: 'long_term',
        periodPlayCount: 100,
      });
    }
    const artists = await as(app, null, 'get', '/api/v1/music/top/artists?timeRange=long_term');
    expect(ids(artists)).toEqual([a.id, b.id]);
    // Bravo's HIDDEN 999 plays do not count.
    expect(artists.body.data[1]).toMatchObject({ rank: 2, totalPlayCount: 3 });
  });

  it('windowed ranges count recent history + guest plays; real plays shift the rank', async () => {
    const { oldHit, fresh, a, b } = await seed();
    await guestPlays(fresh.id, 2, daysAgo(1));
    await guestPlays(oldHit.id, 5, daysAgo(20));

    const week = await as(app, null, 'get', '/api/v1/music/top/tracks?timeRange=short_term');
    expect(ids(week)).toEqual([fresh.id, oldHit.id]);
    expect(week.body.data.map((i: { periodPlayCount: number }) => i.periodPlayCount)).toEqual([
      2, 0,
    ]);

    const month = await as(app, null, 'get', '/api/v1/music/top/tracks');
    expect(month.body.data[0]).toMatchObject({ timeRange: 'medium_term', periodPlayCount: 5 });
    expect(ids(month)).toEqual([oldHit.id, fresh.id]);

    // Four real signed-in plays through POST /history move Fresh past Old Hit this month.
    for (let i = 0; i < 4; i++) {
      const res = await as(app, alice, 'post', '/api/v1/history').send({
        trackId: fresh.id,
        playbackSessionId: randomUUID(),
        listenedMs: 30_000,
      });
      expect(res.status).toBe(201);
    }
    const after = await as(app, null, 'get', '/api/v1/music/top/tracks?timeRange=medium_term');
    expect(ids(after)).toEqual([fresh.id, oldHit.id]);
    expect(after.body.data[0].periodPlayCount).toBe(6);

    const artists = await as(app, null, 'get', '/api/v1/music/top/artists?timeRange=short_term');
    expect(ids(artists)).toEqual([b.id, a.id]);
    expect(artists.body.data[0].totalPlayCount).toBe(6);
  });

  it('ties inside the window fall back to all-time playCount', async () => {
    const { oldHit, fresh } = await seed();
    const res = await as(app, null, 'get', '/api/v1/music/top/tracks?timeRange=short_term');
    expect(ids(res)).toEqual([oldHit.id, fresh.id]);
  });

  it('paginates with continuing ranks and validates type/limit/timeRange', async () => {
    const { fresh } = await seed();
    const page = await as(
      app,
      null,
      'get',
      '/api/v1/music/top/tracks?timeRange=long_term&limit=1&offset=1',
    );
    expect(page.body.data).toHaveLength(1);
    expect(page.body.data[0]).toMatchObject({ rank: 2, track: { id: fresh.id } });
    expect(page.body.pagination).toEqual({ limit: 1, offset: 1, hasMore: false });

    for (const path of [
      '/top/albums',
      '/top/tracks?limit=51',
      '/top/tracks?limit=0',
      '/top/tracks?timeRange=year',
      '/top/tracks?offset=-1',
    ]) {
      const res = await as(app, null, 'get', `/api/v1/music${path}`);
      expect(res.status, path).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
  });
});
