import { DEMO_TRACKS } from '@melofy/shared';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../src/generated/prisma/client.js';
import { DEV_DEMO_USER } from '../src/lib/dev-identity.js';

const STARTER_PLAYLIST_ID = 'a0000000-0000-4000-8000-000000000101';

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed: NODE_ENV=production');
  }
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error('DATABASE_URL is not set');

  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });
  try {
    const starterTracks = DEMO_TRACKS.slice(0, 3);
    const likedTracks = DEMO_TRACKS.slice(3, 5);

    // Idempotent: re-running converges to the same state.
    await prisma.$transaction(async (tx) => {
      await tx.user.upsert({
        where: { id: DEV_DEMO_USER.id },
        update: { displayName: DEV_DEMO_USER.displayName },
        create: { id: DEV_DEMO_USER.id, displayName: DEV_DEMO_USER.displayName },
      });
      await tx.userPreferences.upsert({
        where: { userId: DEV_DEMO_USER.id },
        update: {},
        create: { userId: DEV_DEMO_USER.id },
      });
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
      await tx.playlistTrack.createMany({
        data: starterTracks.map((track, position) => ({
          playlistId: STARTER_PLAYLIST_ID,
          trackRef: track.id,
          position,
        })),
        skipDuplicates: true,
      });
      await tx.likedSong.createMany({
        data: likedTracks.map((track) => ({ userId: DEV_DEMO_USER.id, trackRef: track.id })),
        skipDuplicates: true,
      });
    });

    process.stdout.write(
      `Seeded user ${DEV_DEMO_USER.id}: 1 playlist (${starterTracks.length} tracks), ${likedTracks.length} likes\n`,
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
