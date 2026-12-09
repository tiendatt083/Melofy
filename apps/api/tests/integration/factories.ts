import { randomUUID } from 'node:crypto';
import type { TrackStatus, UserRole } from '@melofy/shared';
import type { Database } from '../../src/db/prisma.js';
import { createPrismaClient } from '../../src/db/prisma.js';
import { assertSafeTestDatabaseUrl } from './db-guard.js';

export const TRUNCATE_ALL_SQL =
  'TRUNCATE TABLE users, oauth_transactions, artists, albums RESTART IDENTITY CASCADE';

export function createTestDb(): Database {
  return createPrismaClient(assertSafeTestDatabaseUrl(process.env.DATABASE_URL));
}

/** Empties every table between tests (guarded to local *_test databases). */
export async function resetDb(db: Database): Promise<void> {
  assertSafeTestDatabaseUrl(process.env.DATABASE_URL);
  await db.$executeRawUnsafe(TRUNCATE_ALL_SQL);
}

export async function createUser(
  db: Database,
  overrides: { displayName?: string; role?: UserRole } = {},
): Promise<{ id: string; displayName: string; role: UserRole }> {
  const displayName = overrides.displayName ?? `Listener ${randomUUID().slice(0, 8)}`;
  return db.user.create({
    data: { displayName, role: overrides.role ?? 'USER', preferences: { create: {} } },
    select: { id: true, displayName: true, role: true },
  });
}

export async function createArtist(
  db: Database,
  overrides: { id?: string; name?: string; ownerUserId?: string | null } = {},
): Promise<{ id: string; name: string }> {
  return db.artist.create({
    data: {
      ...(overrides.id ? { id: overrides.id } : {}),
      name: overrides.name ?? `Artist ${randomUUID().slice(0, 8)}`,
      ownerUserId: overrides.ownerUserId ?? null,
    },
    select: { id: true, name: true },
  });
}

export async function createAlbum(
  db: Database,
  artistId: string,
  overrides: {
    id?: string;
    title?: string;
    releaseDate?: string | null;
    ownerUserId?: string | null;
    coverUrl?: string | null;
  } = {},
): Promise<{ id: string; title: string }> {
  return db.album.create({
    data: {
      ...(overrides.id ? { id: overrides.id } : {}),
      title: overrides.title ?? `Album ${randomUUID().slice(0, 8)}`,
      releaseDate: overrides.releaseDate ? new Date(`${overrides.releaseDate}T00:00:00Z`) : null,
      ownerUserId: overrides.ownerUserId ?? null,
      coverUrl: overrides.coverUrl ?? null,
      artists: { create: [{ artistId, position: 0 }] },
    },
    select: { id: true, title: true },
  });
}

export interface TrackOverrides {
  id?: string;
  title?: string;
  trackNumber?: number;
  durationMs?: number;
  playCount?: number;
  status?: TrackStatus;
  ownerUserId?: string | null;
  audioUrl?: string;
  coverUrl?: string | null;
  createdAt?: Date;
}

export async function createTrack(
  db: Database,
  album: { id: string },
  artistId: string,
  overrides: TrackOverrides = {},
): Promise<{ id: string; title: string; playCount: number }> {
  return db.track.create({
    data: {
      ...(overrides.id ? { id: overrides.id } : {}),
      title: overrides.title ?? `Track ${randomUUID().slice(0, 8)}`,
      albumId: album.id,
      trackNumber: overrides.trackNumber ?? 1,
      durationMs: overrides.durationMs ?? 180_000,
      audioUrl: overrides.audioUrl ?? '/api/v1/media/seed/demo-track-001.mp3',
      coverUrl: overrides.coverUrl ?? null,
      playCount: overrides.playCount ?? 0,
      status: overrides.status ?? 'PUBLISHED',
      ownerUserId: overrides.ownerUserId ?? null,
      ...(overrides.createdAt ? { createdAt: overrides.createdAt } : {}),
      artists: { create: [{ artistId, position: 0 }] },
    },
    select: { id: true, title: true, playCount: true },
  });
}

/** One artist + one album + `count` tracks, numbered 1..count. */
export async function createCatalog(
  db: Database,
  count = 3,
  options: { artistName?: string; albumTitle?: string; ownerUserId?: string | null } = {},
): Promise<{
  artist: { id: string; name: string };
  album: { id: string; title: string };
  tracks: { id: string; title: string; playCount: number }[];
}> {
  const artist = await createArtist(db, {
    name: options.artistName,
    ownerUserId: options.ownerUserId,
  });
  const album = await createAlbum(db, artist.id, {
    title: options.albumTitle,
    ownerUserId: options.ownerUserId,
  });
  const tracks = [];
  for (let i = 1; i <= count; i++) {
    tracks.push(
      await createTrack(db, album, artist.id, { trackNumber: i, ownerUserId: options.ownerUserId }),
    );
  }
  return { artist, album, tracks };
}

export async function createPlaylist(
  db: Database,
  userId: string,
  options: { name?: string; trackIds?: string[] } = {},
): Promise<{ id: string; userId: string; name: string }> {
  return db.playlist.create({
    data: {
      userId,
      name: options.name ?? 'Test Mix',
      items: {
        create: (options.trackIds ?? []).map((trackId, position) => ({ trackId, position })),
      },
    },
    select: { id: true, userId: true, name: true },
  });
}
