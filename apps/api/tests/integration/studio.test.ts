import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { Express } from 'express';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { SEED_MEDIA_DIR } from '../../src/features/storage/storage.service.js';
import { createFakeStorage } from './fake-storage.js';
import { createTestDb, resetDb } from './factories.js';
import { type Actor, as, signIn, testApp } from './http.js';

const MP3 = readFileSync(join(SEED_MEDIA_DIR, 'demo-track-001.mp3'));
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

const db = createTestDb();
let storage: ReturnType<typeof createFakeStorage>;
let app: Express;
let creator: Actor;
let rival: Actor;

beforeEach(async () => {
  await resetDb(db);
  storage = createFakeStorage();
  app = testApp(db, { storage });
  creator = await signIn(db, 'CREATOR', 'Cleo');
  rival = await signIn(db, 'CREATOR', 'Rex');
});
afterAll(async () => {
  await db.$disconnect();
});

const C = '/api/v1/creator';

async function catalogFor(actor: Actor) {
  const artist = await as(app, actor, 'post', `${C}/artists`)
    .field('name', `${actor.displayName} Band`)
    .field('bio', 'Synths at night')
    .attach('cover', PNG, { filename: 'a.png', contentType: 'image/png' });
  expect(artist.status).toBe(201);
  const album = await as(app, actor, 'post', `${C}/albums`).send({
    title: 'First Light',
    artistId: artist.body.data.id,
    releaseDate: '2026-12-01',
  });
  expect(album.status).toBe(201);
  return { artist: artist.body.data, album: album.body.data };
}

function upload(actor: Actor, albumId: string, audio = MP3, contentType = 'audio/mpeg') {
  return as(app, actor, 'post', `${C}/tracks`)
    .field('title', 'Night Drive')
    .field('albumId', albumId)
    .attach('audio', audio, { filename: 'night.mp3', contentType });
}

describe('B19 creator studio', () => {
  it('Guest 401, USER 403 on every studio route', async () => {
    const user = await signIn(db, 'USER');
    for (const path of ['/artists', '/albums', '/tracks']) {
      expect((await as(app, null, 'get', `${C}${path}`)).status).toBe(401);
      const res = await as(app, user, 'get', `${C}${path}`);
      expect(res.status).toBe(403);
      expect(res.body.error.code).toBe('FORBIDDEN');
    }
    expect((await as(app, user, 'post', `${C}/artists`).send({ name: 'Nope' })).status).toBe(403);
  });

  it('artist -> album -> MP3 upload publishes immediately and is public', async () => {
    const { artist, album } = await catalogFor(creator);
    expect(artist).toMatchObject({
      name: 'Cleo Band',
      bio: 'Synths at night',
      ownerUserId: creator.userId,
    });
    expect(artist.coverUrl).toMatch(/^https:\/\/cdn\.test\/covers\//);
    expect(album).toMatchObject({
      title: 'First Light',
      releaseDate: '2026-12-01',
      artistIds: [artist.id],
    });

    const res = await upload(creator, album.id).attach('cover', PNG, {
      filename: 'c.png',
      contentType: 'image/png',
    });
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      title: 'Night Drive',
      status: 'PUBLISHED',
      trackNumber: 1,
      albumId: album.id,
      artistIds: [artist.id],
      ownerUserId: creator.userId,
    });
    expect(res.body.data.durationMs).toBeGreaterThan(19_000);
    expect(res.body.data.audioUrl).toMatch(/^https:\/\/cdn\.test\/audio\/.+\.mp3$/);

    const home = await as(app, null, 'get', '/api/v1/music/home');
    expect(home.body.data.sections.freshPicks.map((t: { id: string }) => t.id)).toContain(
      res.body.data.id,
    );
    expect((await as(app, null, 'get', `/api/v1/music/tracks/${res.body.data.id}`)).status).toBe(
      200,
    );

    await db.user.update({
      where: { id: creator.userId },
      data: { avatarUrl: 'https://cdn.test/covers/creator-account-avatar.png' },
    });

    const standalone = await as(app, creator, 'post', `${C}/tracks`)
      .field('title', 'Solo Single')
      .attach('audio', MP3, { filename: 'solo.mp3', contentType: 'audio/mpeg' });
    expect(standalone.status).toBe(201);
    expect(standalone.body.data).toMatchObject({
      title: 'Solo Single',
      albumId: null,
      albumTitle: null,
      coverUrl: 'https://cdn.test/covers/creator-account-avatar.png',
      trackNumber: 1,
      status: 'PUBLISHED',
      artistIds: [artist.id],
    });

    const second = await upload(creator, album.id);
    expect(second.body.data.trackNumber).toBe(2);
    const mine = await as(app, creator, 'get', `${C}/tracks`);
    expect(mine.body.data).toHaveLength(3);
    expect((await as(app, rival, 'get', `${C}/tracks`)).body.data).toHaveLength(0);
  });

  it('foreign ids are 404 for every mutation and nothing is stored', async () => {
    const { artist, album } = await catalogFor(creator);
    const track = (await upload(creator, album.id)).body.data;
    const putsBefore = storage.puts.length;

    const attempts = [
      as(app, rival, 'post', `${C}/albums`).send({ title: 'x', artistId: artist.id }),
      upload(rival, album.id),
      as(app, rival, 'patch', `${C}/artists/${artist.id}`).send({ name: 'Stolen' }),
      as(app, rival, 'patch', `${C}/albums/${album.id}`).send({ title: 'Stolen' }),
      as(app, rival, 'patch', `${C}/tracks/${track.id}`).send({ title: 'Stolen' }),
      as(app, rival, 'delete', `${C}/tracks/${track.id}`),
      as(app, rival, 'delete', `${C}/albums/${album.id}`),
      as(app, rival, 'delete', `${C}/artists/${artist.id}`),
      as(app, creator, 'delete', `${C}/tracks/${'x'.repeat(80)}`),
    ];
    for (const res of await Promise.all(attempts)) {
      expect(res.status).toBe(404);
    }
    expect(storage.puts.length).toBe(putsBefore);
    expect(await db.track.count()).toBe(1);
  });

  it('Admin is blocked (403) from creating, editing metadata, upload, and My Tracks endpoints', async () => {
    const admin = await signIn(db, 'ADMIN');
    const { artist, album } = await catalogFor(creator);
    const track = (await upload(creator, album.id)).body.data;

    const editedArtist = await as(app, admin, 'patch', `${C}/artists/${artist.id}`).send({
      name: 'Edited Band',
    });
    expect(editedArtist.status).toBe(403);
    const renamed = await as(app, admin, 'patch', `${C}/albums/${album.id}`).send({
      title: 'Edited',
    });
    expect(renamed.status).toBe(403);
    const editedTrack = await as(app, admin, 'patch', `${C}/tracks/${track.id}`).send({
      title: 'Edited Track',
    });
    expect(editedTrack.status).toBe(403);
    expect((await as(app, admin, 'get', `${C}/albums`)).body.data).toHaveLength(1);

    expect((await as(app, admin, 'get', `${C}/tracks`)).status).toBe(403);
    expect((await upload(admin, album.id)).status).toBe(403);
    expect((await as(app, admin, 'post', `${C}/artists`).send({ name: 'New' })).status).toBe(403);
    expect(
      (await as(app, admin, 'post', `${C}/albums`).send({ title: 'New', artistId: artist.id }))
        .status,
    ).toBe(403);
  });

  it('Creator cannot unhide an Admin-HIDDEN track; title edits keep HIDDEN', async () => {
    const { album } = await catalogFor(creator);
    const track = (await upload(creator, album.id)).body.data;
    await db.track.update({ where: { id: track.id }, data: { status: 'HIDDEN' } });

    const unhide = await as(app, creator, 'patch', `${C}/tracks/${track.id}`).send({
      status: 'PUBLISHED',
    });
    expect(unhide.status).toBe(400);
    const renamed = await as(app, creator, 'patch', `${C}/tracks/${track.id}`).send({
      title: 'Renamed',
    });
    expect(renamed.status).toBe(200);
    expect(renamed.body.data).toMatchObject({ title: 'Renamed', status: 'HIDDEN' });
    const mine = await as(app, creator, 'get', `${C}/tracks`);
    expect(mine.body.data[0].status).toBe('HIDDEN');
    expect((await as(app, null, 'get', `/api/v1/music/tracks/${track.id}`)).status).toBe(404);
  });

  it('rejects spoofed or missing audio without rows or stored objects', async () => {
    const { album } = await catalogFor(creator);
    const putsBefore = storage.puts.length;
    const html = Buffer.from('<!doctype html><script>alert(1)</script>'.padEnd(64, ' '));
    const spoofed = await upload(creator, album.id, html);
    expect(spoofed.status).toBe(400);
    expect(spoofed.body.error.code).toBe('INVALID_MEDIA_FILE');
    const missing = await as(app, creator, 'post', `${C}/tracks`)
      .field('title', 'x')
      .field('albumId', album.id);
    expect(missing.status).toBe(400);
    const badCover = await upload(creator, album.id).attach('cover', html, {
      filename: 'c.png',
      contentType: 'image/png',
    });
    expect(badCover.status).toBe(400);
    expect(storage.puts.length).toBe(putsBefore);
    expect(await db.track.count()).toBe(0);
  });

  it('removes already-stored media when a later step fails', async () => {
    const { album } = await catalogFor(creator);
    const failing = createFakeStorage();
    const put = failing.put.bind(failing);
    failing.put = async (kind, body, ext, type) => {
      if (kind === 'covers') throw new Error('bucket down');
      return put(kind, body, ext, type);
    };
    const broken = testApp(db, { storage: failing });
    const failed = await as(broken, creator, 'post', `${C}/tracks`)
      .field('title', 'Night Drive')
      .field('albumId', album.id)
      .attach('audio', MP3, { filename: 'n.mp3', contentType: 'audio/mpeg' })
      .attach('cover', PNG, { filename: 'c.png', contentType: 'image/png' });
    expect(failed.status).toBe(500);
    expect(failing.puts).toHaveLength(1);
    expect(failing.deletes).toEqual(failing.puts);
    expect(await db.track.count()).toBe(0);
  });

  it('deleting an album removes track media and preserves shared avatars', async () => {
    const { artist, album } = await catalogFor(creator);
    const track = (
      await upload(creator, album.id).attach('cover', PNG, {
        filename: 'track-cover.png',
        contentType: 'image/png',
      })
    ).body.data;
    expect((await as(app, creator, 'delete', `${C}/albums/${album.id}`)).status).toBe(204);
    expect(await db.track.count()).toBe(0);
    expect(storage.deletes).toContain(track.audioUrl);
    expect(storage.deletes).toContain(track.coverUrl);

    expect((await as(app, creator, 'delete', `${C}/artists/${artist.id}`)).status).toBe(204);
    expect(await db.artist.count()).toBe(0);
    const owner = await db.user.findUniqueOrThrow({ where: { id: creator.userId } });
    expect(owner.avatarUrl).toBe(artist.coverUrl);
    expect(storage.deletes).not.toContain(artist.coverUrl);
  });

  it('uses account Google avatar for artist and track defaults and syncs avatars on upload', async () => {
    const googleAvatar = 'https://lh3.googleusercontent.com/test-avatar';
    await db.user.update({ where: { id: creator.userId }, data: { avatarUrl: googleAvatar } });

    const created = await as(app, creator, 'post', `${C}/artists`).send({ name: 'Google Avatar' });
    expect(created.status).toBe(201);
    expect(created.body.data.coverUrl).toBe(googleAvatar);

    const uploadedTrack = await as(app, creator, 'post', `${C}/tracks`)
      .field('title', 'Google Avatar Single')
      .attach('audio', MP3, { filename: 'g.mp3', contentType: 'audio/mpeg' });
    expect(uploadedTrack.status).toBe(201);
    expect(uploadedTrack.body.data.coverUrl).toBe(googleAvatar);

    const updatedAvatar = await as(app, creator, 'patch', '/api/v1/users/me/avatar').attach(
      'avatar',
      PNG,
      { filename: 'new-avatar.png', contentType: 'image/png' },
    );
    expect(updatedAvatar.status).toBe(200);
    const refreshedPublic = await as(
      app,
      null,
      'get',
      `/api/v1/music/artists/${created.body.data.id}`,
    );
    expect(refreshedPublic.status).toBe(200);
    expect(refreshedPublic.body.data.coverUrl).toBe(updatedAvatar.body.data.avatarUrl);
    const refreshedTrack = await as(
      app,
      null,
      'get',
      `/api/v1/music/tracks/${uploadedTrack.body.data.id}`,
    );
    expect(refreshedTrack.status).toBe(200);
    expect(refreshedTrack.body.data.coverUrl).toBe(updatedAvatar.body.data.avatarUrl);
  });
});
