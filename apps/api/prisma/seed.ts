import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEMO_ALBUMS, DEMO_ARTISTS, DEMO_TRACKS } from '@melofy/shared';
import { PrismaPg } from '@prisma/adapter-pg';
import { parseFile } from 'music-metadata';
import { PrismaClient } from '../src/generated/prisma/client.js';
import {
  DEV_DEMO_ADMIN,
  DEV_DEMO_CREATOR,
  DEV_DEMO_SECONDARY_USER,
  DEV_DEMO_USER,
} from '../src/lib/dev-identity.js';

const SEED_DIR = fileURLToPath(new URL('../storage/seed/', import.meta.url));
const SEED_URL_PREFIX = '/api/v1/media/seed/';
const STARTER_PLAYLIST_ID = 'a0000000-0000-4000-8000-000000000101';
const CREATOR_ARTIST_ID = 'creator-artist-001';
const CREATOR_ALBUM_ID = 'creator-album-001';

/**
 * Dev-only demo listeners (this whole seed refuses NODE_ENV=production). Their overlapping likes
 * give `co_listened` recommendations (B23) something to find locally: every listed pair is shared
 * by at least two listeners. They have no OAuth account and cannot sign in.
 */
const DEMO_LISTENERS: readonly { id: string; displayName: string; likedTrackIndexes: number[] }[] =
  [
    {
      id: 'a0000000-0000-4000-8000-000000000201',
      displayName: 'Demo Listener 1',
      likedTrackIndexes: [0, 1, 2, 5, 8],
    },
    {
      id: 'a0000000-0000-4000-8000-000000000202',
      displayName: 'Demo Listener 2',
      likedTrackIndexes: [0, 1, 3, 5, 8],
    },
    {
      id: 'a0000000-0000-4000-8000-000000000203',
      displayName: 'Demo Listener 3',
      likedTrackIndexes: [1, 2, 6, 7, 9],
    },
    {
      id: 'a0000000-0000-4000-8000-000000000204',
      displayName: 'Demo Listener 4',
      likedTrackIndexes: [6, 7, 9, 10, 11],
    },
    {
      id: 'a0000000-0000-4000-8000-000000000205',
      displayName: 'Demo Listener 5',
      likedTrackIndexes: [3, 4, 10, 11, 12],
    },
  ];

/** Real duration of a seed file, so the DB never advertises a length the audio does not have. */
async function seedDurationMs(audioUrl: string): Promise<number> {
  if (!audioUrl.startsWith(SEED_URL_PREFIX)) throw new Error(`Not a seed URL: ${audioUrl}`);
  const file = join(SEED_DIR, audioUrl.slice(SEED_URL_PREFIX.length));
  const { format } = await parseFile(file, { duration: true });
  if (!format.duration) throw new Error(`No duration for ${file}`);
  return Math.round(format.duration * 1000);
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed: NODE_ENV=production');
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set');

  const durations = new Map<string, number>();
  for (const track of DEMO_TRACKS) {
    if (track.audioUrl) durations.set(track.id, await seedDurationMs(track.audioUrl));
  }

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    // Idempotent: re-running converges to the same state (play counts and roles included).
    await prisma.$transaction(
      async (tx) => {
        for (const identity of [
          DEV_DEMO_USER,
          DEV_DEMO_SECONDARY_USER,
          DEV_DEMO_CREATOR,
          DEV_DEMO_ADMIN,
        ]) {
          await tx.user.upsert({
            where: { id: identity.id },
            update: { displayName: identity.displayName, role: identity.role },
            create: { id: identity.id, displayName: identity.displayName, role: identity.role },
          });
          await tx.userPreferences.upsert({
            where: { userId: identity.id },
            update: {},
            create: { userId: identity.id },
          });
        }

        for (const artist of DEMO_ARTISTS) {
          const data = { name: artist.name, bio: artist.bio ?? null, coverUrl: artist.coverUrl };
          await tx.artist.upsert({
            where: { id: artist.id },
            update: data,
            create: { id: artist.id, ...data },
          });
        }
        for (const album of DEMO_ALBUMS) {
          const data = {
            title: album.title,
            coverUrl: album.coverUrl,
            releaseDate: album.releaseDate ? new Date(`${album.releaseDate}T00:00:00Z`) : null,
          };
          await tx.album.upsert({
            where: { id: album.id },
            update: data,
            create: { id: album.id, ...data },
          });
          await tx.albumArtist.createMany({
            data: album.artistIds.map((artistId, position) => ({
              albumId: album.id,
              artistId,
              position,
            })),
            skipDuplicates: true,
          });
        }
        for (const track of DEMO_TRACKS) {
          const data = {
            title: track.title,
            albumId: track.albumId,
            trackNumber: track.trackNumber,
            durationMs: durations.get(track.id) ?? track.durationMs,
            audioUrl: track.audioUrl ?? '',
            coverUrl: track.coverUrl,
            playCount: track.playCount,
            status: track.status,
            createdAt: new Date(track.createdAt),
          };
          await tx.track.upsert({
            where: { id: track.id },
            update: data,
            create: { id: track.id, ...data },
          });
          await tx.trackArtist.createMany({
            data: track.artistIds.map((artistId, position) => ({
              trackId: track.id,
              artistId,
              position,
            })),
            skipDuplicates: true,
          });
        }

        // Sample Creator-owned catalog (reuses seed audio; seed files are never deleted by the API).
        await tx.artist.upsert({
          where: { id: CREATOR_ARTIST_ID },
          update: {},
          create: {
            id: CREATOR_ARTIST_ID,
            name: 'Demo Creator Studio',
            bio: 'Seeded Creator profile for local Studio testing.',
            coverUrl: '/assets/covers/melofy-05.svg',
            ownerUserId: DEV_DEMO_CREATOR.id,
          },
        });
        await tx.album.upsert({
          where: { id: CREATOR_ALBUM_ID },
          update: {},
          create: {
            id: CREATOR_ALBUM_ID,
            title: 'First Uploads',
            coverUrl: '/assets/covers/melofy-05.svg',
            releaseDate: new Date('2026-12-01T00:00:00Z'),
            ownerUserId: DEV_DEMO_CREATOR.id,
            artists: { create: [{ artistId: CREATOR_ARTIST_ID }] },
          },
        });
        for (const [index, source] of DEMO_TRACKS.slice(0, 2).entries()) {
          const id = `creator-track-00${index + 1}`;
          await tx.track.upsert({
            where: { id },
            update: {},
            create: {
              id,
              title: `Studio Sketch ${index + 1}`,
              albumId: CREATOR_ALBUM_ID,
              trackNumber: index + 1,
              durationMs: durations.get(source.id) ?? source.durationMs,
              audioUrl: source.audioUrl ?? '',
              coverUrl: '/assets/covers/melofy-05.svg',
              ownerUserId: DEV_DEMO_CREATOR.id,
              artists: { create: [{ artistId: CREATOR_ARTIST_ID }] },
            },
          });
        }

        await tx.playlist.upsert({
          where: { id: STARTER_PLAYLIST_ID },
          update: {},
          create: {
            id: STARTER_PLAYLIST_ID,
            userId: DEV_DEMO_USER.id,
            name: 'Melofy Starter',
            description: 'Seeded demo playlist',
          },
        });
        await tx.playlistItem.createMany({
          data: DEMO_TRACKS.slice(0, 3).map((track, position) => ({
            playlistId: STARTER_PLAYLIST_ID,
            trackId: track.id,
            position,
          })),
          skipDuplicates: true,
        });
        await tx.likedTrack.createMany({
          data: DEMO_TRACKS.slice(3, 5).map((track) => ({
            userId: DEV_DEMO_USER.id,
            trackId: track.id,
          })),
          skipDuplicates: true,
        });

        for (const listener of DEMO_LISTENERS) {
          await tx.user.upsert({
            where: { id: listener.id },
            update: { displayName: listener.displayName, role: 'USER' },
            create: { id: listener.id, displayName: listener.displayName, role: 'USER' },
          });
          await tx.userPreferences.upsert({
            where: { userId: listener.id },
            update: {},
            create: { userId: listener.id },
          });
          await tx.likedTrack.createMany({
            data: listener.likedTrackIndexes.map((index) => {
              const track = DEMO_TRACKS[index];
              if (!track) throw new Error(`No demo track at index ${index}`);
              return { userId: listener.id, trackId: track.id };
            }),
            skipDuplicates: true,
          });
        }
      },
      { timeout: 30_000 },
    );

    process.stdout.write(
      `Seeded ${DEMO_ARTISTS.length + 1} artists, ${DEMO_ALBUMS.length + 1} albums, ` +
        `${DEMO_TRACKS.length + 2} tracks, 4 dev users (USER, USER, CREATOR, ADMIN), ` +
        `${DEMO_LISTENERS.length} demo listeners\n`,
    );
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  process.stderr.write(
    `Seed failed: ${error instanceof Error ? error.message : 'unknown error'}\n`,
  );
  process.exit(1);
});
