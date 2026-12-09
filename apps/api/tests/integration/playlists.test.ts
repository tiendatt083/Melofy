import { randomUUID } from 'node:crypto';
import { MELOFY_LIMITS } from '@melofy/shared';
import type { Express } from 'express';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createCatalog, createPlaylist, createTestDb, createTrack, resetDb } from './factories.js';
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

const P = '/api/v1/playlists';

async function newPlaylist(actor: Actor, name = 'Road Trip') {
  const res = await as(app, actor, 'post', P).send({ name, description: 'Long drives' });
  expect(res.status).toBe(201);
  return res.body.data as { id: string; version: number };
}

async function add(actor: Actor, id: string, trackId: string, version: number) {
  return as(app, actor, 'post', `${P}/${id}/tracks`).send({ trackId, version });
}

describe('B12 list and create', () => {
  it('guards: 401 without session, 403 without CSRF or with a foreign Origin', async () => {
    expect((await as(app, null, 'get', P)).status).toBe(401);
    const noCsrf = await as(app, null, 'post', P)
      .set('Cookie', alice.cookie)
      .set('Origin', APP_URL)
      .send({ name: 'x' });
    expect(noCsrf.body.error.code).toBe('CSRF_INVALID');
    const evil = await as(app, alice, 'post', P)
      .set('Origin', 'https://evil.example')
      .send({ name: 'x' });
    expect(evil.status).toBe(403);
    expect(evil.body.error.code).toBe('ORIGIN_FORBIDDEN');
  });

  it('creates (201 PlaylistDetailDto) and lists only the owner’s playlists, newest first', async () => {
    const first = await newPlaylist(alice, 'First');
    const second = await newPlaylist(alice, 'Second');
    await newPlaylist(bob, 'Bob Only');

    const res = await as(app, alice, 'get', P);
    expect(res.status).toBe(200);
    expect(res.body.data.map((p: { id: string }) => p.id)).toEqual([second.id, first.id]);
    expect(res.body.data[0]).toMatchObject({
      name: 'Second',
      trackCount: 0,
      coverUrl: null,
      version: 0,
    });

    const paged = await as(app, alice, 'get', `${P}?limit=1&offset=1`);
    expect(paged.body.data.map((p: { id: string }) => p.id)).toEqual([first.id]);
    expect(paged.body.pagination).toEqual({ limit: 1, offset: 1, hasMore: false });
  });

  it('counts only visible tracks and derives the cover from the first visible track', async () => {
    const { tracks, album, artist } = await createCatalog(db, 2);
    const hidden = await createTrack(db, album, artist.id, {
      status: 'HIDDEN',
      coverUrl: '/hidden.png',
    });
    await db.track.update({ where: { id: tracks[1]!.id }, data: { coverUrl: '/second.png' } });
    await createPlaylist(db, alice.userId, { trackIds: [hidden.id, tracks[1]!.id, tracks[0]!.id] });

    const res = await as(app, alice, 'get', P);
    expect(res.body.data[0]).toMatchObject({ trackCount: 2, coverUrl: '/second.png' });
  });

  it.each([
    ['blank name', { name: '   ' }],
    ['long name', { name: 'x'.repeat(101) }],
    ['long description', { name: 'ok', description: 'x'.repeat(501) }],
    ['unknown field', { name: 'ok', userId: randomUUID() }],
  ])('rejects %s with 400', async (_label, body) => {
    const res = await as(app, alice, 'post', P).send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('enforces MAX_PLAYLISTS_PER_USER with 422, even under concurrency', async () => {
    await db.playlist.createMany({
      data: Array.from({ length: MELOFY_LIMITS.MAX_PLAYLISTS_PER_USER - 1 }, (_, i) => ({
        userId: alice.userId,
        name: `P${i}`,
      })),
    });
    const results = await Promise.all(
      [1, 2, 3].map(() => as(app, alice, 'post', P).send({ name: 'Race' })),
    );
    expect(results.map((r) => r.status).sort()).toEqual([201, 422, 422]);
    expect(results.find((r) => r.status === 422)!.body.error.code).toBe('PLAYLIST_LIMIT_REACHED');
    expect(await db.playlist.count({ where: { userId: alice.userId } })).toBe(
      MELOFY_LIMITS.MAX_PLAYLISTS_PER_USER,
    );
  });
});

describe('B13 detail, update, delete', () => {
  it('returns owner detail and 404 PLAYLIST_NOT_FOUND for foreign, missing and malformed ids', async () => {
    const playlist = await newPlaylist(alice);
    const own = await as(app, alice, 'get', `${P}/${playlist.id}`);
    expect(own.body.data).toMatchObject({ id: playlist.id, name: 'Road Trip', tracks: [] });

    for (const [actor, id] of [
      [bob, playlist.id],
      [alice, randomUUID()],
      [alice, 'not-a-uuid'],
    ] as const) {
      const res = await as(app, actor, 'get', `${P}/${id}`);
      expect(res.status).toBe(404);
      expect(res.body.error.code).toBe('PLAYLIST_NOT_FOUND');
    }
  });

  it('PATCH bumps version and rejects a stale version with 409', async () => {
    const playlist = await newPlaylist(alice);
    const renamed = await as(app, alice, 'patch', `${P}/${playlist.id}`).send({
      name: 'Renamed',
      version: 0,
    });
    expect(renamed.status).toBe(200);
    expect(renamed.body.data).toMatchObject({ name: 'Renamed', version: 1 });

    const stale = await as(app, alice, 'patch', `${P}/${playlist.id}`).send({
      description: null,
      version: 0,
    });
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('VERSION_CONFLICT');

    const foreign = await as(app, bob, 'patch', `${P}/${playlist.id}`).send({
      name: 'x',
      version: 1,
    });
    expect(foreign.status).toBe(404);
    const empty = await as(app, alice, 'patch', `${P}/${playlist.id}`).send({ version: 1 });
    expect(empty.status).toBe(400);
  });

  it('DELETE honours ?version, cascades items, and isolates owners', async () => {
    const { tracks } = await createCatalog(db, 2);
    const playlist = await createPlaylist(db, alice.userId, { trackIds: tracks.map((t) => t.id) });

    expect((await as(app, bob, 'delete', `${P}/${playlist.id}`)).status).toBe(404);
    const stale = await as(app, alice, 'delete', `${P}/${playlist.id}?version=5`);
    expect(stale.status).toBe(409);
    expect((await as(app, alice, 'delete', `${P}/${playlist.id}?version=0`)).status).toBe(204);
    expect(await db.playlistItem.count()).toBe(0);
    expect((await as(app, alice, 'delete', `${P}/${playlist.id}`)).status).toBe(404);
  });
});

describe('B14 track mutations and reorder', () => {
  it('adds a PUBLISHED track (201), rejects hidden/missing (422), duplicate and stale (409)', async () => {
    const { tracks, album, artist } = await createCatalog(db, 2);
    const hidden = await createTrack(db, album, artist.id, { status: 'HIDDEN' });
    const playlist = await newPlaylist(alice);

    const added = await add(alice, playlist.id, tracks[0]!.id, 0);
    expect(added.status).toBe(201);
    expect(added.body.data.version).toBe(1);
    expect(added.body.data.tracks[0]).toMatchObject({ position: 0, track: { id: tracks[0]!.id } });
    expect(added.body.data.tracks[0].track.audioUrl).toBeTruthy();

    for (const trackId of [hidden.id, 'no-such-track']) {
      const res = await add(alice, playlist.id, trackId, 1);
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('INVALID_TRACK');
    }
    const duplicate = await add(alice, playlist.id, tracks[0]!.id, 1);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.error.code).toBe('TRACK_ALREADY_IN_PLAYLIST');
    const stale = await add(alice, playlist.id, tracks[1]!.id, 0);
    expect(stale.status).toBe(409);
    expect(stale.body.error.code).toBe('VERSION_CONFLICT');
    expect((await add(bob, playlist.id, tracks[1]!.id, 1)).status).toBe(404);

    // Failed attempts rolled back: version is still 1.
    expect((await db.playlist.findUniqueOrThrow({ where: { id: playlist.id } })).version).toBe(1);
  });

  it('enforces MAX_TRACKS_PER_PLAYLIST with 422 TRACK_LIMIT_REACHED', async () => {
    const { tracks } = await createCatalog(db, MELOFY_LIMITS.MAX_TRACKS_PER_PLAYLIST + 1);
    const playlist = await createPlaylist(db, alice.userId, {
      trackIds: tracks.slice(0, MELOFY_LIMITS.MAX_TRACKS_PER_PLAYLIST).map((t) => t.id),
    });
    const res = await add(alice, playlist.id, tracks.at(-1)!.id, 0);
    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('TRACK_LIMIT_REACHED');
  });

  it('removes an item, compacts positions and returns X-Playlist-Version', async () => {
    const { tracks } = await createCatalog(db, 4);
    const playlist = await createPlaylist(db, alice.userId, { trackIds: tracks.map((t) => t.id) });
    const before = await as(app, alice, 'get', `${P}/${playlist.id}`);
    const second = before.body.data.tracks[1].itemId as string;

    const res = await as(app, alice, 'delete', `${P}/${playlist.id}/tracks/${second}?version=0`);
    expect(res.status).toBe(204);
    expect(res.headers['x-playlist-version']).toBe('1');

    const after = await as(app, alice, 'get', `${P}/${playlist.id}`);
    expect(after.body.data.tracks.map((i: { position: number }) => i.position)).toEqual([0, 1, 2]);
    expect(after.body.data.tracks.map((i: { track: { id: string } }) => i.track.id)).toEqual([
      tracks[0]!.id,
      tracks[2]!.id,
      tracks[3]!.id,
    ]);

    const stale = await as(app, alice, 'delete', `${P}/${playlist.id}/tracks/${second}?version=0`);
    expect(stale.status).toBe(409);
    const missingItem = await as(
      app,
      alice,
      'delete',
      `${P}/${playlist.id}/tracks/${randomUUID()}?version=1`,
    );
    expect(missingItem.status).toBe(404);
    const noVersion = await as(app, alice, 'delete', `${P}/${playlist.id}/tracks/${second}`);
    expect(noVersion.status).toBe(400);
  });

  it('reorders by exact permutation in one transaction', async () => {
    const { tracks } = await createCatalog(db, 3);
    const playlist = await createPlaylist(db, alice.userId, { trackIds: tracks.map((t) => t.id) });
    const items = (await as(app, alice, 'get', `${P}/${playlist.id}`)).body.data.tracks.map(
      (i: { itemId: string }) => i.itemId,
    ) as string[];
    const reversed = [...items].reverse();

    const res = await as(app, alice, 'patch', `${P}/${playlist.id}/tracks/reorder`).send({
      itemIds: reversed,
      version: 0,
    });
    expect(res.status).toBe(200);
    expect(res.body.data.version).toBe(1);
    expect(res.body.data.tracks.map((i: { itemId: string }) => i.itemId)).toEqual(reversed);
    expect(res.body.data.tracks.map((i: { position: number }) => i.position)).toEqual([0, 1, 2]);

    for (const itemIds of [
      items.slice(0, 2),
      [...items.slice(0, 2), items[0]],
      [...items.slice(0, 2), randomUUID()],
    ]) {
      const bad = await as(app, alice, 'patch', `${P}/${playlist.id}/tracks/reorder`).send({
        itemIds,
        version: 1,
      });
      expect(bad.status).toBe(400);
      expect(bad.body.error.code).toBe('INVALID_REORDER_PERMUTATION');
    }
    const stale = await as(app, alice, 'patch', `${P}/${playlist.id}/tracks/reorder`).send({
      itemIds: items,
      version: 0,
    });
    expect(stale.status).toBe(409);
  });

  it('keeps HIDDEN items stored but out of view; reorder permutes visible items only', async () => {
    const { tracks, album, artist } = await createCatalog(db, 2);
    const hidden = await createTrack(db, album, artist.id, { status: 'HIDDEN' });
    const playlist = await createPlaylist(db, alice.userId, {
      trackIds: [tracks[0]!.id, hidden.id, tracks[1]!.id],
    });
    const visible = (await as(app, alice, 'get', `${P}/${playlist.id}`)).body.data.tracks;
    expect(visible).toHaveLength(2);

    const res = await as(app, alice, 'patch', `${P}/${playlist.id}/tracks/reorder`).send({
      itemIds: [visible[1].itemId, visible[0].itemId],
      version: 0,
    });
    expect(res.status).toBe(200);
    const stored = await db.playlistItem.findMany({
      where: { playlistId: playlist.id },
      orderBy: { position: 'asc' },
    });
    expect(stored.map((item) => item.trackId)).toEqual([tracks[1]!.id, tracks[0]!.id, hidden.id]);
  });
});
