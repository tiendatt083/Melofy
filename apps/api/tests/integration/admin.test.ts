import { randomUUID } from 'node:crypto';
import type { Express } from 'express';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createFakeStorage } from './fake-storage.js';
import { createCatalog, createTestDb, resetDb } from './factories.js';
import { type Actor, as, signIn, testApp } from './http.js';

const db = createTestDb();
let storage: ReturnType<typeof createFakeStorage>;
let app: Express;
let admin: Actor;

beforeEach(async () => {
  await resetDb(db);
  storage = createFakeStorage();
  app = testApp(db, { storage });
  admin = await signIn(db, 'ADMIN', 'Ada');
});
afterAll(async () => {
  await db.$disconnect();
});

const A = '/api/v1/admin';

async function requestFrom(actor: Actor, stageName = 'Night Owl') {
  const res = await as(app, actor, 'post', '/api/v1/creator-requests').send({
    stageName,
    bio: 'Bedroom producer making synthwave.',
  });
  expect(res.status).toBe(201);
  return res.body.data as { id: string };
}

describe('B20 admin', () => {
  it('USER and CREATOR get 403, Guest 401, on every admin route', async () => {
    const user = await signIn(db, 'USER');
    const creator = await signIn(db, 'CREATOR');
    const id = randomUUID();
    const routes: ['get' | 'patch' | 'delete' | 'post', string][] = [
      ['get', '/tracks'],
      ['patch', `/tracks/${id}/visibility`],
      ['delete', `/tracks/${id}`],
      ['get', '/creator-requests'],
      ['post', `/creator-requests/${id}/approve`],
      ['post', `/creator-requests/${id}/reject`],
      ['get', '/users'],
      ['patch', `/users/${id}/role`],
    ];
    for (const [method, path] of routes) {
      expect((await as(app, null, method, `${A}${path}`)).status).toBe(401);
      for (const actor of [user, creator]) {
        const res = await as(app, actor, method, `${A}${path}`).send({});
        expect(res.status, `${actor.role} ${method} ${path}`).toBe(403);
      }
    }
  });

  it('hides a track from every public route, then restores it', async () => {
    const owner = await signIn(db, 'CREATOR', 'Owner');
    const { tracks, album, artist } = await createCatalog(db, 1, {
      artistName: 'Zephyr',
      albumTitle: 'Zephyr Album',
      ownerUserId: owner.userId,
    });
    const id = tracks[0]!.id;
    const title = tracks[0]!.title;
    const publicChecks = async () => {
      const home = await as(app, null, 'get', '/api/v1/music/home');
      const search = await as(
        app,
        null,
        'get',
        `/api/v1/music/search?q=${encodeURIComponent(title)}&type=track`,
      );
      const top = await as(app, null, 'get', '/api/v1/music/top/tracks?timeRange=long_term');
      const albumTracks = await as(app, null, 'get', `/api/v1/music/albums/${album.id}/tracks`);
      const artistTracks = await as(app, null, 'get', `/api/v1/music/artists/${artist.id}/tracks`);
      const has = (list: { id: string }[] | undefined) => (list ?? []).some((t) => t.id === id);
      return {
        home: has(home.body.data.sections.freshPicks),
        search: has(search.body.data.tracks?.items),
        top: (top.body.data as { track: { id: string } }[]).some((i) => i.track.id === id),
        album: albumTracks.status === 200 && has(albumTracks.body.data),
        artist: artistTracks.status === 200 && has(artistTracks.body.data),
        detail: (await as(app, null, 'get', `/api/v1/music/tracks/${id}`)).status,
      };
    };
    expect(await publicChecks()).toEqual({
      home: true,
      search: true,
      top: true,
      album: true,
      artist: true,
      detail: 200,
    });

    const hide = await as(app, admin, 'patch', `${A}/tracks/${id}/visibility`).send({
      status: 'HIDDEN',
    });
    expect(hide.status).toBe(200);
    expect(hide.body.data.status).toBe('HIDDEN');
    expect(await publicChecks()).toEqual({
      home: false,
      search: false,
      top: false,
      album: false,
      artist: false,
      detail: 404,
    });

    const listed = await as(
      app,
      admin,
      'get',
      `${A}/tracks?status=HIDDEN&q=${encodeURIComponent(title.slice(-4))}`,
    );
    expect(listed.body.data).toHaveLength(1);
    expect(listed.body.data[0]).toMatchObject({ id, ownerDisplayName: 'Owner', status: 'HIDDEN' });

    await as(app, admin, 'patch', `${A}/tracks/${id}/visibility`).send({ status: 'PUBLISHED' });
    expect((await publicChecks()).detail).toBe(200);

    expect(
      (await as(app, admin, 'patch', `${A}/tracks/${id}/visibility`).send({ status: 'GONE' }))
        .status,
    ).toBe(400);
    expect(
      (await as(app, admin, 'patch', `${A}/tracks/missing/visibility`).send({ status: 'HIDDEN' }))
        .status,
    ).toBe(404);
  });

  it('deletes a track permanently and removes its stored media', async () => {
    const { tracks } = await createCatalog(db, 1);
    const url = 'https://cdn.test/audio/0b1c2d3e-0000-4000-8000-000000000000.mp3';
    await db.track.update({ where: { id: tracks[0]!.id }, data: { audioUrl: url } });
    expect((await as(app, admin, 'delete', `${A}/tracks/${tracks[0]!.id}`)).status).toBe(204);
    expect(await db.track.count()).toBe(0);
    expect(storage.deletes).toContain(url);
    expect((await as(app, admin, 'delete', `${A}/tracks/${tracks[0]!.id}`)).status).toBe(404);
  });

  it('approves a request atomically: role CREATOR, artist seeded, 409 on second review', async () => {
    const user = await signIn(db, 'USER', 'Una');
    const req = await requestFrom(user);
    const pending = await as(app, admin, 'get', `${A}/creator-requests`);
    expect(pending.body.data.map((r: { id: string }) => r.id)).toEqual([req.id]);

    const [first, second] = await Promise.all([
      as(app, admin, 'post', `${A}/creator-requests/${req.id}/approve`).send({
        reviewNote: 'Welcome',
      }),
      as(app, admin, 'post', `${A}/creator-requests/${req.id}/reject`).send({}),
    ]);
    const statuses = [first.status, second.status].sort();
    expect(statuses).toEqual([200, 409]);
    const winner = first.status === 200 ? first : second;
    expect(winner.body.data).toMatchObject({ reviewedBy: admin.userId });

    const stored = await db.creatorRequest.findUniqueOrThrow({ where: { id: req.id } });
    const role = (await db.user.findUniqueOrThrow({ where: { id: user.userId } })).role;
    if (stored.status === 'APPROVED') {
      expect(role).toBe('CREATOR');
      expect(await db.artist.findMany({ where: { ownerUserId: user.userId } })).toMatchObject([
        { name: 'Night Owl' },
      ]);
      // The promoted user's next request is a Creator request: studio is open.
      expect((await as(app, user, 'get', '/api/v1/creator/tracks')).status).toBe(200);
    } else {
      expect(role).toBe('USER');
    }
    expect((await as(app, admin, 'get', `${A}/creator-requests`)).body.data).toHaveLength(0);
    expect(
      (await as(app, admin, 'post', `${A}/creator-requests/${randomUUID()}/approve`)).status,
    ).toBe(404);
    expect((await as(app, admin, 'post', `${A}/creator-requests/not-a-uuid/approve`)).status).toBe(
      404,
    );
  });

  it('rejects a request without changing the role', async () => {
    const user = await signIn(db, 'USER');
    const req = await requestFrom(user);
    const res = await as(app, admin, 'post', `${A}/creator-requests/${req.id}/reject`).send({
      reviewNote: 'Not yet',
    });
    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({ status: 'REJECTED', reviewNote: 'Not yet' });
    expect((await db.user.findUniqueOrThrow({ where: { id: user.userId } })).role).toBe('USER');
    const rejected = await as(app, admin, 'get', `${A}/creator-requests?status=REJECTED`);
    expect(rejected.body.data).toHaveLength(1);
  });

  it('manages roles, lists users with trackCount, and blocks self-demotion', async () => {
    const user = await signIn(db, 'USER', 'Una');
    await createCatalog(db, 2, { ownerUserId: user.userId });

    const list = await as(app, admin, 'get', `${A}/users`);
    expect(list.body.data.find((u: { id: string }) => u.id === user.userId)).toMatchObject({
      role: 'USER',
      trackCount: 2,
    });
    const promoted = await as(app, admin, 'patch', `${A}/users/${user.userId}/role`).send({
      role: 'ADMIN',
    });
    expect(promoted.body.data.role).toBe('ADMIN');

    const self = await as(app, admin, 'patch', `${A}/users/${admin.userId}/role`).send({
      role: 'USER',
    });
    expect(self.status).toBe(409);
    expect(self.body.error.code).toBe('ADMIN_SELF_DEMOTION_FORBIDDEN');
    expect(
      (await as(app, admin, 'patch', `${A}/users/${randomUUID()}/role`).send({ role: 'USER' }))
        .status,
    ).toBe(404);
    expect(
      (await as(app, admin, 'patch', `${A}/users/${user.userId}/role`).send({ role: 'ROOT' }))
        .status,
    ).toBe(400);
  });

  it('two Admins demoting each other at once never leave zero Admins', async () => {
    const other = await signIn(db, 'ADMIN', 'Bea');
    const results = await Promise.all([
      as(app, admin, 'patch', `${A}/users/${other.userId}/role`).send({ role: 'USER' }),
      as(app, other, 'patch', `${A}/users/${admin.userId}/role`).send({ role: 'USER' }),
    ]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 403]);
    expect(await db.user.count({ where: { role: 'ADMIN' } })).toBe(1);
  });
});
