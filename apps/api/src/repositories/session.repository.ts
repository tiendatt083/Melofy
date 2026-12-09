import type { UserRole } from '@melofy/shared';
import type { DbClient } from '../db/prisma.js';

export interface SessionRecord {
  id: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  lastAuthenticatedAt: Date;
  role: UserRole;
}

export async function insertSession(
  db: DbClient,
  data: { userId: string; tokenHash: string; expiresAt: Date; lastAuthenticatedAt: Date },
): Promise<{ id: string; lastAuthenticatedAt: Date; role: UserRole }> {
  const session = await db.session.create({
    data,
    select: { id: true, lastAuthenticatedAt: true, user: { select: { role: true } } },
  });
  return {
    id: session.id,
    lastAuthenticatedAt: session.lastAuthenticatedAt,
    role: session.user.role,
  };
}

export async function findSessionByTokenHash(
  db: DbClient,
  tokenHash: string,
): Promise<SessionRecord | null> {
  const session = await db.session.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      expiresAt: true,
      revokedAt: true,
      lastAuthenticatedAt: true,
      user: { select: { role: true } },
    },
  });
  if (!session) return null;
  const { user, ...rest } = session;
  return { ...rest, role: user.role };
}

/** Idempotent: already-revoked or unknown sessions are left untouched. */
export async function revokeSession(
  db: DbClient,
  where: { id: string } | { tokenHash: string },
): Promise<void> {
  await db.session.updateMany({
    where: { ...where, revokedAt: null },
    data: { revokedAt: new Date() },
  });
}
