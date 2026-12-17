import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createArtist, createCatalog, createTestDb, createTrack, resetDb } from './factories.js';
import { type Actor, APP_URL, as, signIn, testApp } from './http.js';

const db = createTestDb();
let app: Express;
let alice: Actor;
let bob: Actor;

beforeEach(async () => {
  await resetDb(db);
  app = testApp(db);
  alice = await signIn(db, 'USER', 'Alice');
  bob = await signIn(db, 'USER', 'Bob');
});
afterAll(async () => {
  await db.$disconnect();
});

const like = (actor: Actor, id: string) =>
  as(app, actor, 'put', `/api/v1/library/liked/tracks/${id}`);

describe('B15 liked songs', () => {
  it('requires a session and CSRF', async () => {
    expect((await as(app, null, 'get', '/api/v1/library/liked')).status).toBe(401);
    const { tracks } = await createCatalog(db, 1);
    const noCsrf = await as(app, null, 'put', `/api/v1/library/liked/tracks/${tracks[0]!.id}`)
      .set('Cookie', alice.cookie)
      .set('Origin', APP_URL);
    expect(noCsrf.status).toBe(403);
  });

  it('PUT and DELETE are idempotent; status reflects the row', async () => {
    const { tracks } = await createCatalog(db, 1);
    const id = tracks[0]!.id;
    const first = await like(alice, id);
    const second = await like(alice, id);
    expect(first.status).toBe(200);
    expect(first.body.data).toMatchObject({ liked: true, trackId: id });
    expect(second.body.data.likedAt).toBe(first.body.data.likedAt);
    expect(await db.likedTrack.count()).toBe(1);

    const status = await as(app, alice, 'get', `/api/v1/library/liked/tracks/${id}`);
    expect(status.body.data).toEqual({ liked: true });
    expect((await as(app, bob, 'get', `/api/v1/library/liked/tracks/${id}`)).body.data).toEqual({
      liked: false,
    });

    for (let i = 0; i < 2; i++) {
      expect((await as(app, alice, 'delete', `/api/v1/library/liked/tracks/${id}`)).status).toBe(
        204,
      );
    }
    expect(await db.likedTrack.count()).toBe(0);
  });

  it('concurrent likes store one row', async () => {
    const { tracks } = await createCatalog(db, 1);
    const results = await Promise.all([1, 2, 3, 4].map(() => like(alice, tracks[0]!.id)));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(await db.likedTrack.count()).toBe(1);
  });

  it('rejects HIDDEN, missing and over-long track ids with 422 INVALID_TRACK', async () => {
    const { album, artist } = await createCatalog(db, 0);
    const hidden = await createTrack(db, album, artist.id, { status: 'HIDDEN' });
    for (const id of [hidden.id, 'missing', 'x'.repeat(65)]) {
      const res = await like(alice, id);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('INVALID_TRACK');
    }
  });

  it('lists newest first, hides HIDDEN tracks, isolates users, paginates', async () => {
    const { tracks } = await createCatalog(db, 3);
    for (const [i, t] of tracks.entries()) {
      await db.likedTrack.create({
        data: { userId: alice.userId, trackId: t.id, likedAt: new Date(Date.UTC(2026, 0, i + 1)) },
      });
    }
    await db.likedTrack.create({ data: { userId: bob.userId, trackId: tracks[0]!.id } });
    await db.track.update({ where: { id: tracks[1]!.id }, data: { status: 'HIDDEN' } });

    const res = await as(app, alice, 'get', '/api/v1/library/liked');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data.map((e: { track: { id: string } }) => e.track.id)).toEqual([
      tracks[2]!.id,
      tracks[0]!.id,
    ]);
    expect(res.body.data[0].track.audioUrl).toBeTruthy();
    const page = await as(app, alice, 'get', '/api/v1/library/liked?limit=1');
    expect(page.body.pagination).toEqual({ limit: 1, offset: 0, hasMore: true });
    expect((await as(app, bob, 'get', '/api/v1/library/liked')).body.data).toHaveLength(1);
  });
});

describe('B16 history', () => {
  const post = (actor: Actor, body: object) => as(app, actor, 'post', '/api/v1/history').send(body);

  it('201 increments playCount once; replay 200 without increment; other track 409', async () => {
    const { tracks } = await createCatalog(db, 2);
    const session = randomUUID();
    const body = { trackId: tracks[0]!.id, playbackSessionId: session, listenedMs: 30_000 };

    const created = await post(alice, body);
    expect(created.status).toBe(201);
    expect(created.body.data).toMatchObject({ trackId: tracks[0]!.id, playbackSessionId: session });
    expect(created.body.data.track.playCount).toBe(1);

    const replay = await post(alice, body);
    expect(replay.status).toBe(200);
    expect(replay.body.data.id).toBe(created.body.data.id);
    const conflict = await post(alice, { ...body, trackId: tracks[1]!.id });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('PLAYBACK_SESSION_CONFLICT');

    // Bob may reuse the same session id: dedup is per user.
    expect((await post(bob, body)).status).toBe(201);
    expect((await db.track.findUniqueOrThrow({ where: { id: tracks[0]!.id } })).playCount).toBe(2);
  });

  it('concurrent retries of one session count exactly once', async () => {
    const { tracks } = await createCatalog(db, 1);
    const body = { trackId: tracks[0]!.id, playbackSessionId: randomUUID(), listenedMs: 20_000 };
    const results = await Promise.all([1, 2, 3, 4, 5].map(() => post(alice, body)));
    expect(results.map((r) => r.status).sort()).toEqual([200, 200, 200, 200, 201]);
    expect((await db.track.findUniqueOrThrow({ where: { id: tracks[0]!.id } })).playCount).toBe(1);
  });

  it('enforces threshold, duration tolerance, PUBLISHED and body schema', async () => {
    const { album, artist } = await createCatalog(db, 0);
    const short = await createTrack(db, album, artist.id, { durationMs: 6_000 });
    const hidden = await createTrack(db, album, artist.id, { status: 'HIDDEN' });
    const s = () => randomUUID();

    const below = await post(alice, {
      trackId: short.id,
      playbackSessionId: s(),
      listenedMs: 5_999,
    });
    expect(below.status).toBe(422);
    expect(below.body.error.code).toBe('THRESHOLD_NOT_MET');
    // Short tracks: the threshold is the full duration, not 10 s.
    expect(
      (await post(alice, { trackId: short.id, playbackSessionId: s(), listenedMs: 6_000 })).status,
    ).toBe(201);
    expect(
      (await post(alice, { trackId: short.id, playbackSessionId: s(), listenedMs: 11_001 })).status,
    ).toBe(400);
    const hid = await post(alice, {
      trackId: hidden.id,
      playbackSessionId: s(),
      listenedMs: 30_000,
    });
    expect(hid.status).toBe(422);
    expect(hid.body.error.code).toBe('INVALID_TRACK');
    expect(
      (await post(alice, { trackId: short.id, playbackSessionId: 'nope', listenedMs: 6_000 }))
        .status,
    ).toBe(400);
    expect(
      (await post(alice, { trackId: short.id, playbackSessionId: s(), listenedMs: -1 })).status,
    ).toBe(400);
  });

  it('lists newest first without HIDDEN tracks; DELETE clears only own rows and keeps playCount', async () => {
    const { tracks } = await createCatalog(db, 2);
    const at = (d: number) => new Date(Date.UTC(2026, 0, d));
    await db.playbackHistory.createMany({
      data: [
        {
          userId: alice.userId,
          trackId: tracks[0]!.id,
          playbackSessionId: randomUUID(),
          listenedMs: 1,
          playedAt: at(1),
        },
        {
          userId: alice.userId,
          trackId: tracks[1]!.id,
          playbackSessionId: randomUUID(),
          listenedMs: 1,
          playedAt: at(2),
        },
        {
          userId: bob.userId,
          trackId: tracks[0]!.id,
          playbackSessionId: randomUUID(),
          listenedMs: 1,
          playedAt: at(3),
        },
      ],
    });
    await db.track.update({ where: { id: tracks[0]!.id }, data: { playCount: 7 } });

    const res = await as(app, alice, 'get', '/api/v1/history');
    expect(res.body.data.map((h: { trackId: string }) => h.trackId)).toEqual([
      tracks[1]!.id,
      tracks[0]!.id,
    ]);
    expect((await as(app, alice, 'get', '/api/v1/history?limit=101')).status).toBe(400);

    await db.track.update({ where: { id: tracks[1]!.id }, data: { status: 'HIDDEN' } });
    expect((await as(app, alice, 'get', '/api/v1/history')).body.data).toHaveLength(1);

    expect((await as(app, alice, 'delete', '/api/v1/history')).status).toBe(204);
    expect(await db.playbackHistory.count({ where: { userId: alice.userId } })).toBe(0);
    expect(await db.playbackHistory.count({ where: { userId: bob.userId } })).toBe(1);
    expect((await db.track.findUniqueOrThrow({ where: { id: tracks[0]!.id } })).playCount).toBe(7);
  });
});

describe('B17 preferences', () => {
  it('guards with 401/403 and sends no-store', async () => {
    expect((await as(app, null, 'get', '/api/v1/preferences')).status).toBe(401);
    const noCsrf = await as(app, null, 'patch', '/api/v1/preferences')
      .set('Cookie', alice.cookie)
      .set('Origin', APP_URL)
      .send({ theme: 'DARK' });
    expect(noCsrf.status).toBe(403);
    const res = await as(app, alice, 'get', '/api/v1/preferences');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('upserts and persists the theme; rejects bad enum with 400', async () => {
    await db.userPreferences.deleteMany({ where: { userId: alice.userId } });
    expect((await as(app, alice, 'get', '/api/v1/preferences')).body.data).toEqual({
      theme: 'SYSTEM',
    });

    const patched = await as(app, alice, 'patch', '/api/v1/preferences').send({ theme: 'DARK' });
    expect(patched.status).toBe(200);
    expect(patched.body.data.theme).toBe('DARK');
    expect(typeof patched.body.data.updatedAt).toBe('string');
    expect((await as(app, alice, 'get', '/api/v1/preferences')).body.data.theme).toBe('DARK');
    expect((await as(app, bob, 'get', '/api/v1/preferences')).body.data.theme).not.toBe('DARK');

    for (const body of [{ theme: 'NEON' }, {}, { theme: 'DARK', extra: 1 }]) {
      const bad = await as(app, alice, 'patch', '/api/v1/preferences').send(body);
      expect(bad.status).toBe(400);
    }
  });
});

describe('Artist follow / unfollow', () => {
  const follow = (actor: Actor, id: string) =>
    as(app, actor, 'put', `/api/v1/library/following/artists/${id}`);

  it('requires a session and CSRF', async () => {
    expect((await as(app, null, 'get', '/api/v1/library/following')).status).toBe(401);
    const artist = await createArtist(db);
    const noCsrf = await as(app, null, 'put', `/api/v1/library/following/artists/${artist.id}`)
      .set('Cookie', alice.cookie)
      .set('Origin', APP_URL);
    expect(noCsrf.status).toBe(403);
  });

  it('PUT and DELETE are idempotent, concurrent PUT stores one row, and followerCount updates cleanly', async () => {
    const artist = await createArtist(db, { name: 'Creator Nova' });

    const results = await Promise.all([1, 2, 3].map(() => follow(alice, artist.id)));
    expect(results.every((r) => r.status === 200)).toBe(true);
    expect(await db.artistFollow.count()).toBe(1);

    const statusAlice = await as(
      app,
      alice,
      'get',
      `/api/v1/library/following/artists/${artist.id}`,
    );
    expect(statusAlice.status).toBe(200);
    expect(statusAlice.body.data).toMatchObject({
      following: true,
      artistId: artist.id,
      followerCount: 1,
    });

    const statusBob = await as(app, bob, 'get', `/api/v1/library/following/artists/${artist.id}`);
    expect(statusBob.body.data).toMatchObject({
      following: false,
      artistId: artist.id,
      followerCount: 1,
    });

    const publicArtist = await as(app, null, 'get', `/api/v1/music/artists/${artist.id}`);
    expect(publicArtist.status).toBe(200);
    expect(publicArtist.body.data.followerCount).toBe(1);

    for (let i = 0; i < 2; i++) {
      const del = await as(app, alice, 'delete', `/api/v1/library/following/artists/${artist.id}`);
      expect(del.status).toBe(200);
      expect(del.body.data).toMatchObject({
        following: false,
        artistId: artist.id,
        followerCount: 0,
      });
    }
    expect(await db.artistFollow.count()).toBe(0);
  });

  it('forbids self-following and rejects HIDDEN, missing, or oversized artist ids', async () => {
    const creator = await signIn(db, 'CREATOR', 'Cleo');
    const ownArtist = await createArtist(db, { name: 'Cleo Sound', ownerUserId: creator.userId });
    const selfRes = await follow(creator, ownArtist.id);
    expect(selfRes.status).toBe(409);
    expect(selfRes.body.error.code).toBe('SELF_FOLLOW_FORBIDDEN');

    const hiddenArtist = await db.artist.create({
      data: { name: 'Hidden Band', status: 'HIDDEN' },
      select: { id: true },
    });
    for (const badId of [hiddenArtist.id, 'missing', 'x'.repeat(65)]) {
      const res = await follow(alice, badId);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('INVALID_ARTIST');
    }
  });

  it('lists followed artists newest first, hides HIDDEN artists, isolates users, and paginates', async () => {
    const a1 = await createArtist(db, { name: 'Alpha' });
    const a2 = await createArtist(db, { name: 'Beta' });
    const a3 = await createArtist(db, { name: 'Gamma' });

    await db.artistFollow.createMany({
      data: [
        { userId: alice.userId, artistId: a1.id, followedAt: new Date(Date.UTC(2026, 0, 1)) },
        { userId: alice.userId, artistId: a2.id, followedAt: new Date(Date.UTC(2026, 0, 2)) },
        { userId: alice.userId, artistId: a3.id, followedAt: new Date(Date.UTC(2026, 0, 3)) },
        { userId: bob.userId, artistId: a1.id, followedAt: new Date(Date.UTC(2026, 0, 4)) },
      ],
    });
    await db.artist.update({ where: { id: a2.id }, data: { status: 'HIDDEN' } });

    const res = await as(app, alice, 'get', '/api/v1/library/following?limit=1&offset=0');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data.map((entry: { artist: { id: string } }) => entry.artist.id)).toEqual([
      a3.id,
    ]);
    expect(res.body.pagination.hasMore).toBe(true);

    const page2 = await as(app, alice, 'get', '/api/v1/library/following?limit=5&offset=1');
    expect(page2.body.data.map((entry: { artist: { id: string } }) => entry.artist.id)).toEqual([
      a1.id,
    ]);
    expect(page2.body.data[0].artist.followerCount).toBe(2);
    expect(page2.body.pagination.hasMore).toBe(false);
  });
});
