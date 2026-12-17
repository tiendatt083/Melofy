import { randomUUID } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { Express } from 'express';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  LOCAL_MEDIA_PREFIX,
  LocalStorage,
  SEED_MEDIA_DIR,
} from '../../src/features/storage/storage.service.js';
import { createCatalog, createTestDb, resetDb } from './factories.js';
import { type Actor, APP_URL, as, signIn, testApp } from './http.js';

const MP3 = readFileSync(join(SEED_MEDIA_DIR, 'demo-track-001.mp3'));
const db = createTestDb();
let uploadRoot: string;
let app: Express;

beforeAll(async () => {
  await resetDb(db);
  uploadRoot = mkdtempSync(join(tmpdir(), 'melofy-e2e-'));
  app = testApp(db, { storage: new LocalStorage(uploadRoot) });
});
afterAll(async () => {
  rmSync(uploadRoot, { recursive: true, force: true });
  await db.$disconnect();
});

const fileOf = (url: string) => join(uploadRoot, url.slice(LOCAL_MEDIA_PREFIX.length));
const playCount = async (id: string) =>
  (await db.track.findUniqueOrThrow({ where: { id } })).playCount;

function upload(actor: Actor, albumId: string, title: string) {
  return as(app, actor, 'post', '/api/v1/creator/tracks')
    .field('title', title)
    .field('albumId', albumId)
    .attach('audio', MP3, { filename: 't.mp3', contentType: 'audio/mpeg' });
}

describe('B21 cross-feature flow: Guest -> User -> Creator -> Admin', () => {
  it('runs the whole product loop against PostgreSQL and local storage', async () => {
    const admin = await signIn(db, 'ADMIN', 'Ada');
    const una = await signIn(db, 'USER', 'Una');
    const { tracks } = await createCatalog(db, 1);
    const seeded = tracks[0]!.id;

    // Guest play counts once per playback session.
    const session = randomUUID();
    const play = () =>
      as(app, null, 'post', `/api/v1/music/tracks/${seeded}/play`).send({
        playbackSessionId: session,
      });
    expect((await play()).status).toBe(201);
    expect((await play()).status).toBe(200);
    expect(await playCount(seeded)).toBe(1);

    // Signed-in history counts once per playback session, atomically.
    const history = { trackId: seeded, playbackSessionId: randomUUID(), listenedMs: 15_000 };
    expect((await as(app, una, 'post', '/api/v1/history').send(history)).status).toBe(201);
    expect((await as(app, una, 'post', '/api/v1/history').send(history)).status).toBe(200);
    expect(await playCount(seeded)).toBe(2);

    // USER cannot reach the studio until an Admin approves the Creator request.
    expect((await as(app, una, 'get', '/api/v1/creator/tracks')).status).toBe(403);
    const request = await as(app, una, 'post', '/api/v1/creator-requests').send({
      stageName: 'Una Wave',
      bio: 'Lo-fi tapes from a small flat.',
    });
    expect(request.status).toBe(201);
    const approve = await as(
      app,
      admin,
      'post',
      `/api/v1/admin/creator-requests/${request.body.data.id}/approve`,
    );
    expect(approve.status).toBe(200);
    // Role is re-read from the DB on every request: the existing session is now a Creator.
    const me = await as(app, una, 'get', '/api/v1/auth/me');
    expect(me.body.data).toMatchObject({ role: 'CREATOR', creatorRequestStatus: 'APPROVED' });

    // Creator uploads an MP3 into an album under the artist seeded by the approval.
    const artists = await as(app, una, 'get', '/api/v1/creator/artists');
    expect(artists.body.data).toMatchObject([{ name: 'Una Wave' }]);
    const album = await as(app, una, 'post', '/api/v1/creator/albums').send({
      title: 'Tapes',
      artistId: artists.body.data[0].id,
    });
    expect(album.status).toBe(201);
    const uploaded = await upload(una, album.body.data.id, 'Unawave Sunrise');
    expect(uploaded.status).toBe(201);
    const track = uploaded.body.data as { id: string; audioUrl: string; status: string };
    expect(track.status).toBe('PUBLISHED');
    expect(existsSync(fileOf(track.audioUrl))).toBe(true);

    // Immediately public: home, search, top, and Range streaming.
    const isPublic = async () => {
      const home = await as(app, null, 'get', '/api/v1/music/home');
      const search = await as(app, null, 'get', '/api/v1/music/search?q=unawave&type=track');
      const top = await as(app, null, 'get', '/api/v1/music/top/tracks?timeRange=long_term');
      return [
        home.body.data.sections.freshPicks.some((t: { id: string }) => t.id === track.id),
        (search.body.data.tracks?.items ?? []).some((t: { id: string }) => t.id === track.id),
        top.body.data.some((i: { track: { id: string } }) => i.track.id === track.id),
      ];
    };
    expect(await isPublic()).toEqual([true, true, true]);
    const ranged = await as(app, null, 'get', track.audioUrl).set('Range', 'bytes=0-99');
    expect(ranged.status).toBe(206);
    expect(ranged.headers['content-range']).toBe(`bytes 0-99/${MP3.length}`);

    // Admin hides: gone from every public read, still visible to its owner.
    await as(app, admin, 'patch', `/api/v1/admin/tracks/${track.id}/visibility`).send({
      status: 'HIDDEN',
    });
    expect(await isPublic()).toEqual([false, false, false]);
    expect((await as(app, null, 'get', `/api/v1/music/tracks/${track.id}`)).status).toBe(404);
    expect((await as(app, una, 'get', `/api/v1/music/tracks/${track.id}`)).status).toBe(200);

    // Admin deletes: row and file both gone.
    expect((await as(app, admin, 'delete', `/api/v1/admin/tracks/${track.id}`)).status).toBe(204);
    expect(await db.track.count({ where: { id: track.id } })).toBe(0);
    expect(existsSync(fileOf(track.audioUrl))).toBe(false);

    // Account deletion cascades the Creator catalog and removes its files.
    const second = (await upload(una, album.body.data.id, 'Second')).body.data as {
      audioUrl: string;
    };
    expect(existsSync(fileOf(second.audioUrl))).toBe(true);
    const deleted = await as(app, una, 'delete', '/api/v1/users/me').send({
      confirmText: 'DELETE',
    });
    expect(deleted.status).toBe(204);
    expect(await db.user.count({ where: { id: una.userId } })).toBe(0);
    expect(await db.album.count({ where: { id: album.body.data.id } })).toBe(0);
    expect(existsSync(fileOf(second.audioUrl))).toBe(false);
    expect((await as(app, una, 'get', '/api/v1/auth/me')).status).toBe(401);
  });

  it('enforces CSRF and Origin on every role’s mutations', async () => {
    for (const role of ['USER', 'CREATOR', 'ADMIN'] as const) {
      const actor = await signIn(db, role);
      const noToken = await as(app, null, 'post', '/api/v1/playlists')
        .set('Cookie', actor.cookie)
        .set('Origin', APP_URL)
        .send({ name: 'x' });
      expect(noToken.body.error.code).toBe('CSRF_INVALID');
      const foreign = await as(app, actor, 'post', '/api/v1/playlists')
        .set('Origin', 'https://evil.example')
        .send({ name: 'x' });
      expect(foreign.body.error.code).toBe('ORIGIN_FORBIDDEN');
      const formPost = await as(app, actor, 'post', '/api/v1/playlists')
        .type('form')
        .send('name=x');
      expect(formPost.status).toBe(403);
    }
  });
});
