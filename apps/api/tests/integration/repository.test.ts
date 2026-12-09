import { randomUUID } from 'node:crypto';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { requireOwned } from '../../src/db/ownership.js';
import { createDatabaseProbe } from '../../src/db/prisma.js';
import { ensureUser, findUserById } from '../../src/repositories/user.repository.js';
import { createCatalog, createPlaylist, createTestDb, createUser, resetDb } from './factories.js';

const db = createTestDb();

beforeEach(async () => {
  await resetDb(db);
});
afterAll(async () => {
  await db.$disconnect();
});

describe('test database infrastructure', () => {
  it('probe reports the test database ready', async () => {
    await expect(createDatabaseProbe(db)()).resolves.toBe(true);
  });

  it('starts every test from an empty database (part 1: write)', async () => {
    await createUser(db);
    expect(await db.user.count()).toBe(1);
  });

  it('starts every test from an empty database (part 2: previous rows are gone)', async () => {
    expect(await db.user.count()).toBe(0);
  });
});

describe('two-user isolation', () => {
  it('scopes queries and loaded-by-id rows to their owner', async () => {
    const alice = await createUser(db, { displayName: 'Alice' });
    const bob = await createUser(db, { displayName: 'Bob' });
    const { tracks } = await createCatalog(db, 2);
    const alicePlaylist = await createPlaylist(db, alice.id, {
      name: 'Alice Mix',
      trackIds: tracks.map((track) => track.id),
    });
    const bobPlaylist = await createPlaylist(db, bob.id, { name: 'Bob Mix' });

    const aliceView = await db.playlist.findMany({ where: { userId: alice.id } });
    expect(aliceView.map((playlist) => playlist.id)).toEqual([alicePlaylist.id]);

    const loadedByAlice = await db.playlist.findUnique({ where: { id: bobPlaylist.id } });
    expect(() => requireOwned(loadedByAlice, alice.id, 'PLAYLIST_NOT_FOUND')).toThrow(
      'Resource not found',
    );
    expect(requireOwned(loadedByAlice, bob.id).name).toBe('Bob Mix');

    const scopedMiss = await db.playlist.findFirst({
      where: { id: bobPlaylist.id, userId: alice.id },
    });
    expect(scopedMiss).toBeNull();
    expect(await db.playlistItem.count({ where: { playlist: { userId: bob.id } } })).toBe(0);
  });
});

describe('user repository', () => {
  it('returns null for an unknown user', async () => {
    await expect(findUserById(db, randomUUID())).resolves.toBeNull();
  });

  it('ensureUser creates the user with SYSTEM preferences and is idempotent', async () => {
    const id = randomUUID();

    const first = await ensureUser(db, { id, displayName: 'Demo Listener' });
    const second = await ensureUser(db, { id, displayName: 'Renamed Elsewhere' });

    expect(first).toEqual({
      id,
      displayName: 'Demo Listener',
      avatarUrl: null,
      role: 'USER',
      theme: 'SYSTEM',
    });
    expect(second).toEqual(first);
    expect(await db.user.count()).toBe(1);
    expect(await db.userPreferences.count()).toBe(1);
  });

  it('ensureUser survives concurrent first calls without duplicates or errors', async () => {
    const id = randomUUID();

    const results = await Promise.all(
      Array.from({ length: 5 }, () => ensureUser(db, { id, displayName: 'Racer' })),
    );

    expect(new Set(results.map((user) => user.id))).toEqual(new Set([id]));
    expect(await db.user.count()).toBe(1);
    expect(await db.userPreferences.count()).toBe(1);
  });

  it('rolls back the user insert when the preferences insert fails', async () => {
    const id = randomUUID();
    await expect(
      db.$transaction(async (tx) => {
        await tx.user.create({ data: { id, displayName: 'Half' } });
        await tx.userPreferences.create({ data: { userId: randomUUID() } });
      }),
    ).rejects.toThrow();
    await expect(findUserById(db, id)).resolves.toBeNull();
  });
});
