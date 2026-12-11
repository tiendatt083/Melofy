import { randomUUID } from 'node:crypto';
import { RecommendedTrackItemDtoSchema } from '@melofy/shared';
import type { Express } from 'express';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { RECOMMENDATION_RATE_LIMIT_PER_MINUTE } from '../../src/features/music/music.routes.js';
import {
  createAlbum,
  createArtist,
  createPlaylist,
  createTestDb,
  createTrack,
  createUser,
  resetDb,
} from './factories.js';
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

interface Item {
  track: { id: string };
  reason: string;
  score: number;
}
type Res = { status: number; body: { data: Item[] } };

const ids = (res: Res) => res.body.data.map((item) => item.track.id);
const reasons = (res: Res) => res.body.data.map((item) => item.reason);
const DAY = 24 * 60 * 60 * 1000;

/**
 * Two artists. X has album X1 (x1..x3) and album X2 (x4); Y has album Y1 (y1, y2, hidden).
 * Play counts make the popularity order y2 > y1 > x4 > x3 > x2 > x1.
 */
async function seedCatalog() {
  const x = await createArtist(db, { name: 'Xenon' });
  const y = await createArtist(db, { name: 'Yarrow' });
  const albumX1 = await createAlbum(db, x.id);
  const albumX2 = await createAlbum(db, x.id);
  const albumY1 = await createAlbum(db, y.id);
  const x1 = await createTrack(db, albumX1, x.id, { trackNumber: 1, playCount: 1 });
  const x2 = await createTrack(db, albumX1, x.id, { trackNumber: 2, playCount: 2 });
  const x3 = await createTrack(db, albumX1, x.id, { trackNumber: 3, playCount: 3 });
  const x4 = await createTrack(db, albumX2, x.id, { trackNumber: 1, playCount: 4 });
  const y1 = await createTrack(db, albumY1, y.id, { trackNumber: 1, playCount: 50 });
  const y2 = await createTrack(db, albumY1, y.id, { trackNumber: 2, playCount: 60 });
  const hidden = await createTrack(db, albumY1, y.id, {
    trackNumber: 3,
    playCount: 999,
    status: 'HIDDEN',
  });
  return { x1, x2, x3, x4, y1, y2, hidden };
}

async function like(userId: string, ...tracks: { id: string }[]) {
  await db.likedTrack.createMany({ data: tracks.map((t) => ({ userId, trackId: t.id })) });
}

async function play(userId: string, track: { id: string }, playedAt = new Date()) {
  await db.playbackHistory.create({
    data: {
      userId,
      trackId: track.id,
      playbackSessionId: randomUUID(),
      listenedMs: 30_000,
      playedAt,
    },
  });
}

async function listener(): Promise<string> {
  return (await createUser(db)).id;
}

describe('B23 GET /music/tracks/:id/similar', () => {
  it('ranks co-listened tracks first (2+ users), then fills from album, artist, popular', async () => {
    const { x1, x2, x3, x4, y1, y2 } = await seedCatalog();
    const u1 = await listener();
    const u2 = await listener();
    await like(u1, x1, y1);
    await like(u2, x1, y1);

    const res = await as(app, null, 'get', `/api/v1/music/tracks/${x1.id}/similar?limit=6`);
    expect(res.status).toBe(200);
    expect(ids(res)).toEqual([y1.id, x2.id, x3.id, x4.id, y2.id]);
    expect(reasons(res)).toEqual([
      'co_listened',
      'same_album',
      'same_album',
      'same_artist',
      'popular',
    ]);
    expect(res.body.data[0]?.score).toBeCloseTo(1, 6);
    expect(res.body.data.slice(1).every((item: Item) => item.score === 0)).toBe(true);
    for (const item of res.body.data) {
      expect(RecommendedTrackItemDtoSchema.safeParse(item).success).toBe(true);
    }
  });

  it('weights likes, playlist adds and capped plays into a cosine score below 1', async () => {
    const { x1, y1, y2 } = await seedCatalog();
    const u1 = await listener();
    const u2 = await listener();
    const u3 = await listener();
    await like(u1, x1, y1);
    await like(u2, x1);
    await createPlaylist(db, u2, { trackIds: [y1.id] });
    await play(u3, x1);
    await play(u3, y2);
    await play(u3, y2);

    const res = await as(app, null, 'get', `/api/v1/music/tracks/${x1.id}/similar?limit=1`);
    expect(ids(res)).toEqual([y1.id]);
    expect(res.body.data[0]?.reason).toBe('co_listened');
    // x1 = [3,3,1], y1 = [3,2,0] over (u1,u2,u3): 15 / (√19 · √13) ≈ 0.954.
    expect(res.body.data[0]?.score).toBeCloseTo(15 / (Math.sqrt(19) * Math.sqrt(13)), 6);
  });

  it('never reports a pair only one user co-listened (privacy guard)', async () => {
    const { x1, y1 } = await seedCatalog();
    const solo = await listener();
    await like(solo, x1, y1);

    const res = await as(app, null, 'get', `/api/v1/music/tracks/${x1.id}/similar?limit=20`);
    expect(res.status).toBe(200);
    expect(reasons(res)).not.toContain('co_listened');
    const y1Item = res.body.data.find((item: Item) => item.track.id === y1.id);
    expect(y1Item?.reason).toBe('popular');
  });

  it('never returns the seed, HIDDEN tracks or duplicates, and respects limit', async () => {
    const { x1, hidden } = await seedCatalog();
    const u1 = await listener();
    const u2 = await listener();
    await like(u1, x1, hidden);
    await like(u2, x1, hidden);

    const all = await as(app, null, 'get', `/api/v1/music/tracks/${x1.id}/similar?limit=20`);
    expect(ids(all)).not.toContain(x1.id);
    expect(ids(all)).not.toContain(hidden.id);
    expect(new Set(ids(all)).size).toBe(ids(all).length);
    expect(ids(all)).toHaveLength(5);

    const two = await as(app, null, 'get', `/api/v1/music/tracks/${x1.id}/similar?limit=2`);
    expect(ids(two)).toHaveLength(2);
    const byDefault = await as(app, null, 'get', `/api/v1/music/tracks/${x1.id}/similar`);
    expect(byDefault.status).toBe(200);
  });

  it('answers 404 for a missing or HIDDEN seed for every role, 400 for a bad limit', async () => {
    const { x1, hidden } = await seedCatalog();
    const admin = await signIn(db, 'ADMIN', 'Admin');
    for (const actor of [null, alice, admin]) {
      const res = await as(app, actor, 'get', `/api/v1/music/tracks/${hidden.id}/similar`);
      expect(res.status).toBe(404);
      expect(res.body.error).toMatchObject({ code: 'TRACK_NOT_FOUND' });
    }
    const missing = await as(app, null, 'get', '/api/v1/music/tracks/nope/similar');
    expect(missing.status).toBe(404);
    for (const limit of ['0', '21', 'abc']) {
      const res = await as(
        app,
        null,
        'get',
        `/api/v1/music/tracks/${x1.id}/similar?limit=${limit}`,
      );
      expect(res.status).toBe(400);
      expect(res.body.error).toMatchObject({ code: 'VALIDATION_ERROR' });
    }
  });

  it('rate-limits per client with 429 RATE_LIMITED', async () => {
    const { x1 } = await seedCatalog();
    const path = `/api/v1/music/tracks/${x1.id}/similar?limit=1`;
    for (let i = 0; i < RECOMMENDATION_RATE_LIMIT_PER_MINUTE; i++) {
      expect((await as(app, null, 'get', path)).status).toBe(200);
    }
    const res = await as(app, null, 'get', path);
    expect(res.status).toBe(429);
    expect(res.body.error).toMatchObject({ code: 'RATE_LIMITED' });
  });
});

describe('B23 GET /recommendations/for-you', () => {
  it('requires a session', async () => {
    const res = await as(app, null, 'get', '/api/v1/recommendations/for-you');
    expect(res.status).toBe(401);
  });

  it('gives a user with no activity popular tracks only, never HIDDEN, with no-store', async () => {
    const { y2, y1, x4, hidden } = await seedCatalog();
    const res = await as(app, alice, 'get', '/api/v1/recommendations/for-you?limit=3');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(ids(res)).toEqual([y2.id, y1.id, x4.id]);
    expect(reasons(res)).toEqual(['popular', 'popular', 'popular']);
    expect(ids(res)).not.toContain(hidden.id);
  });

  it('recommends co-listened tracks and excludes the user’s liked, playlist and recent tracks', async () => {
    const { x1, x2, x3, x4, y1, y2 } = await seedCatalog();
    const u1 = await listener();
    const u2 = await listener();
    await like(alice.userId, x1);
    await createPlaylist(db, alice.userId, { trackIds: [x2.id] });
    await play(alice.userId, x3);
    await like(u1, x1, x2, x3, y1);
    await like(u2, x1, x2, x3, y1);

    const res = await as(app, alice, 'get', '/api/v1/recommendations/for-you?limit=20');
    expect(res.status).toBe(200);
    expect(res.body.data[0]).toMatchObject({ track: { id: y1.id }, reason: 'co_listened' });
    expect(res.body.data[0]?.score).toBeGreaterThan(0);
    expect(res.body.data[0]?.score).toBeLessThanOrEqual(1);
    // x4 shares artist X with the seeds; y2 only fills as popular. The user's own tracks never
    // come back, even when that leaves the list shorter than `limit`.
    expect(ids(res)).toEqual([y1.id, x4.id, y2.id]);
    expect(reasons(res)).toEqual(['co_listened', 'same_artist', 'popular']);
    for (const item of res.body.data) {
      expect(RecommendedTrackItemDtoSchema.safeParse(item).success).toBe(true);
    }
  });

  it('may recommend a track the user played more than 7 days ago', async () => {
    const { x1, y1 } = await seedCatalog();
    const u1 = await listener();
    const u2 = await listener();
    await like(alice.userId, x1);
    await play(alice.userId, y1, new Date(Date.now() - 30 * DAY));
    await like(u1, x1, y1);
    await like(u2, x1, y1);

    const res = await as(app, alice, 'get', '/api/v1/recommendations/for-you?limit=1');
    expect(res.body.data[0]).toMatchObject({ track: { id: y1.id }, reason: 'co_listened' });
  });

  it('does not count the requesting user toward the 2-user co-listen threshold', async () => {
    const { x1, y1 } = await seedCatalog();
    const other = await listener();
    await like(alice.userId, x1);
    await play(alice.userId, y1, new Date(Date.now() - 30 * DAY));
    await like(other, x1, y1);
    // Pair (x1, y1) has alice + other, but only one user besides alice.
    const res = await as(app, alice, 'get', '/api/v1/recommendations/for-you?limit=20');
    expect(reasons(res)).not.toContain('co_listened');
  });

  it('rejects a bad limit with 400', async () => {
    const res = await as(app, alice, 'get', '/api/v1/recommendations/for-you?limit=21');
    expect(res.status).toBe(400);
  });
});
