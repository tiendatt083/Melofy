import type { AuthProvider, CreatorRequestStatus, ThemeMode, UserRole } from '@melofy/shared';
import { isUniqueViolation } from '../db/errors.js';
import type { Database, DbClient } from '../db/prisma.js';

export interface UserRecord {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  theme: ThemeMode;
}

export async function findUserById(db: DbClient, userId: string): Promise<UserRecord | null> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      displayName: true,
      avatarUrl: true,
      role: true,
      preferences: { select: { theme: true } },
    },
  });
  if (!user) return null;
  return {
    id: user.id,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    role: user.role,
    theme: user.preferences?.theme ?? 'SYSTEM',
  };
}

/**
 * Creates the user with default preferences in one transaction if it does not exist yet.
 * Safe under concurrent calls: a lost insert race (unique violation) re-reads the winner.
 */
export async function ensureUser(
  db: Database,
  user: { id: string; displayName: string; role?: UserRole },
): Promise<UserRecord> {
  const existing = await findUserById(db, user.id);
  if (existing) return existing;
  try {
    await db.$transaction(async (tx) => {
      await tx.user.create({
        data: { id: user.id, displayName: user.displayName, role: user.role ?? 'USER' },
      });
      await tx.userPreferences.create({ data: { userId: user.id } });
    });
  } catch (error) {
    if (!isUniqueViolation(error)) throw error;
  }
  const created = await findUserById(db, user.id);
  if (!created) throw new Error('User disappeared right after creation');
  return created;
}

export async function findUserProviders(db: DbClient, userId: string): Promise<AuthProvider[]> {
  const accounts = await db.oAuthAccount.findMany({
    where: { userId },
    select: { provider: true },
    orderBy: { provider: 'asc' },
  });
  return accounts.map((account) => account.provider);
}

export async function findLatestCreatorRequestStatus(
  db: DbClient,
  userId: string,
): Promise<CreatorRequestStatus | null> {
  const latest = await db.creatorRequest.findFirst({
    where: { userId },
    orderBy: { createdAt: 'desc' },
    select: { status: true },
  });
  return latest?.status ?? null;
}
