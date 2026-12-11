import type { Express } from 'express';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  createAlbum,
  createArtist,
  createCatalog,
  createPlaylist,
  createTestDb,
  createTrack,
  resetDb,
} from './factories.js';
import { createFakeStorage } from './fake-storage.js';
import { type Actor, as, signIn, testApp } from './http.js';

const db = createTestDb();
let app: Express;
let storage: ReturnType<typeof createFakeStorage>;

beforeEach(async () => {
  await resetDb(db);
  storage = createFakeStorage();
  app = testApp(db, { storage });
});
afterAll(async () => {
  await db.$disconnect();
});

const validRequest = {
  stageName: 'Night Owl',
  bio: 'Lo-fi producer making late night loops.',
  portfolioUrl: 'https://example.com/me',
};

function submit(actor: Actor | null, body: object = validRequest) {
  return as(app, actor, 'post', '/api/v1/creator-requests').send(body);
}

describe('GET /users/me', () => {
  it('returns the profile with role and latest creator request status', async () => {
    const user = await signIn(db, 'USER', 'Alice');
    await submit(user);
    const res = await as(app, user, 'get', '/api/v1/users/me');
    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data).toMatchObject({
      id: user.userId,
      displayName: 'Alice',
      role: 'USER',
      creatorRequestStatus: 'PENDING',
    });
  });

  it('requires a session', async () => {
    const res = await as(app, null, 'get', '/api/v1/users/me');
    expect(res.status).toBe(401);
  });
});

describe('creator requests', () => {
  it('creates a PENDING request (201) and returns it from /me', async () => {
    const user = await signIn(db);
    const res = await submit(user);
    expect(res.status).toBe(201);
    expect(res.body.data).toMatchObject({
      userId: user.userId,
      stageName: 'Night Owl',
      status: 'PENDING',
      reviewedBy: null,
      reviewNote: null,
    });
    const mine = await as(app, user, 'get', '/api/v1/creator-requests/me');
    expect(mine.body.data.id).toBe(res.body.data.id);
  });

  it('returns null from /me before any request', async () => {
    const user = await signIn(db);
    const res = await as(app, user, 'get', '/api/v1/creator-requests/me');
    expect(res.status).toBe(200);
    expect(res.body.data).toBeNull();
  });

  it('rejects a second PENDING request with 409 CREATOR_REQUEST_EXISTS, even concurrently', async () => {
    const user = await signIn(db);
    const results = await Promise.all([submit(user), submit(user), submit(user)]);
    expect(results.map((res) => res.status).sort()).toEqual([201, 409, 409]);
    const again = await submit(user);
    expect(again.status).toBe(409);
    expect(again.body.error.code).toBe('CREATOR_REQUEST_EXISTS');
    expect(await db.creatorRequest.count()).toBe(1);
  });

  it.each(['CREATOR', 'ADMIN'] as const)('rejects a %s with 409', async (role) => {
    const res = await submit(await signIn(db, role));
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CREATOR_REQUEST_RESOLVED');
  });

  it.each([
    ['short stage name', { ...validRequest, stageName: 'A' }],
    ['short bio', { ...validRequest, bio: 'short' }],
    ['http portfolio', { ...validRequest, portfolioUrl: 'http://example.com' }],
    ['unknown field', { ...validRequest, role: 'ADMIN' }],
  ])('rejects %s with 400', async (_label, body) => {
    const res = await submit(await signIn(db), body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('requires session (401) and CSRF (403)', async () => {
    expect((await submit(null)).status).toBe(401);
    const user = await signIn(db);
    const noCsrf = await as(app, null, 'post', '/api/v1/creator-requests')
      .set('Cookie', user.cookie)
      .set('Origin', 'http://127.0.0.1:5173')
      .send(validRequest);
    expect(noCsrf.status).toBe(403);
    expect(noCsrf.body.error.code).toBe('CSRF_INVALID');
  });
});

describe('DELETE /users/me', () => {
  const remove = (actor: Actor, body: object = { confirmText: 'DELETE' }) =>
    as(app, actor, 'delete', '/api/v1/users/me').send(body);

  it.each([{}, { confirmText: 'delete' }, { confirmText: 'DELETE', extra: 1 }])(
    'rejects body %j with 400',
    async (body) => {
      const user = await signIn(db);
      const res = await remove(user, body);
      expect(res.status).toBe(400);
      expect(await db.user.count()).toBe(1);
    },
  );

  it('requires a recent sign-in (403 REAUTH_REQUIRED)', async () => {
    const user = await signIn(db);
    await db.session.updateMany({
      where: { userId: user.userId },
      data: { lastAuthenticatedAt: new Date(Date.now() - 16 * 60 * 1000) },
    });
    const res = await remove(user);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('REAUTH_REQUIRED');
    expect(await db.user.count()).toBe(1);
  });

  it('cascades every owned row, clears the cookie and removes stored media', async () => {
    const creator = await signIn(db, 'CREATOR');
    const other = await signIn(db);
    const shared = await createCatalog(db, 1);
    const artist = await createArtist(db, { ownerUserId: creator.userId });
    await db.artist.update({
      where: { id: artist.id },
      data: { coverUrl: 'https://cdn.test/covers/a.png' },
    });
    const album = await createAlbum(db, artist.id, {
      ownerUserId: creator.userId,
      coverUrl: 'https://cdn.test/covers/b.png',
    });
    const owned = await createTrack(db, album, artist.id, {
      ownerUserId: creator.userId,
      audioUrl: 'https://cdn.test/audio/c.mp3',
    });
    await createPlaylist(db, creator.userId, { trackIds: [shared.tracks[0]!.id] });
    await createPlaylist(db, other.userId, { trackIds: [owned.id, shared.tracks[0]!.id] });
    await db.likedTrack.create({ data: { userId: creator.userId, trackId: shared.tracks[0]!.id } });
    await submit(creator);

    const res = await remove(creator);

    expect(res.status).toBe(204);
    expect(String(res.headers['set-cookie'])).toMatch(/melofy_sid=;/);
    expect(await db.user.findUnique({ where: { id: creator.userId } })).toBeNull();
    expect(await db.session.count({ where: { userId: creator.userId } })).toBe(0);
    expect(await db.artist.count({ where: { id: artist.id } })).toBe(0);
    expect(await db.album.count({ where: { id: album.id } })).toBe(0);
    expect(await db.track.count({ where: { id: owned.id } })).toBe(0);
    expect(await db.creatorRequest.count()).toBe(0);
    expect(await db.likedTrack.count()).toBe(0);
    // Other users keep their playlist; the deleted track's item is gone.
    expect(await db.playlistItem.count({ where: { playlist: { userId: other.userId } } })).toBe(1);
    expect(await db.track.count({ where: { id: shared.tracks[0]!.id } })).toBe(1);
    expect(storage.deletes.sort()).toEqual(
      [
        'https://cdn.test/audio/c.mp3',
        'https://cdn.test/covers/a.png',
        'https://cdn.test/covers/b.png',
      ].sort(),
    );

    // The old cookie no longer works.
    expect((await as(app, creator, 'get', '/api/v1/users/me')).status).toBe(401);
  });
});

describe('PATCH /users/me/avatar', () => {
  const PNG = Buffer.from(
    'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
    'base64',
  );

  it('uploads a custom avatar, updates /users/me, replaces the old stored file, and rejects missing/invalid images', async () => {
    const user = await signIn(db, 'USER', 'Linh');

    const missing = await as(app, user, 'patch', '/api/v1/users/me/avatar');
    expect(missing.status).toBe(400);

    const bad = await as(app, user, 'patch', '/api/v1/users/me/avatar').attach(
      'avatar',
      Buffer.from('not-an-image'),
      { filename: 'bad.png', contentType: 'image/png' },
    );
    expect(bad.status).toBe(400);

    const first = await as(app, user, 'patch', '/api/v1/users/me/avatar').attach('avatar', PNG, {
      filename: 'a1.png',
      contentType: 'image/png',
    });
    expect(first.status).toBe(200);
    const firstUrl = first.body.data.avatarUrl as string;
    expect(firstUrl).toMatch(/^https:\/\/cdn\.test\/covers\/.+\.png$/);

    const second = await as(app, user, 'patch', '/api/v1/users/me/avatar').attach('avatar', PNG, {
      filename: 'a2.png',
      contentType: 'image/png',
    });
    expect(second.status).toBe(200);
    const secondUrl = second.body.data.avatarUrl as string;
    expect(secondUrl).not.toBe(firstUrl);
    expect(storage.deletes).toContain(firstUrl);

    const me = await as(app, user, 'get', '/api/v1/users/me');
    expect(me.body.data.avatarUrl).toBe(secondUrl);
  });
});
