import { randomUUID } from 'node:crypto';
import type { Database } from '../../src/db/prisma.js';
import { createPrismaClient } from '../../src/db/prisma.js';
import { assertSafeTestDatabaseUrl } from './db-guard.js';

export function createTestDb(): Database {
  return createPrismaClient(assertSafeTestDatabaseUrl(process.env.DATABASE_URL));
}

/** Empties every table between tests (guarded to local *_test databases). */
export async function resetDb(db: Database): Promise<void> {
  assertSafeTestDatabaseUrl(process.env.DATABASE_URL);
  await db.$executeRawUnsafe('TRUNCATE TABLE users, oauth_transactions RESTART IDENTITY CASCADE');
}

export async function createUser(
  db: Database,
  overrides: { displayName?: string } = {},
): Promise<{ id: string; displayName: string }> {
  const displayName = overrides.displayName ?? `Listener ${randomUUID().slice(0, 8)}`;
  const user = await db.user.create({
    data: { displayName, preferences: { create: {} } },
    select: { id: true, displayName: true },
  });
  return user;
}

export async function createPlaylist(
  db: Database,
  userId: string,
  options: { name?: string; trackRefs?: string[] } = {},
): Promise<{ id: string; userId: string; name: string }> {
  return db.playlist.create({
    data: {
      userId,
      name: options.name ?? 'Test Mix',
      tracks: {
        create: (options.trackRefs ?? []).map((trackRef, position) => ({ trackRef, position })),
      },
    },
    select: { id: true, userId: true, name: true },
  });
}
