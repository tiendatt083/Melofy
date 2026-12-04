import type { DbClient } from '../db/prisma.js';

export interface SessionRecord {
  id: string;
  userId: string;
  expiresAt: Date;
  revokedAt: Date | null;
  lastAuthenticatedAt: Date;
}

export function insertSession(
  db: DbClient,
  data: { userId: string; tokenHash: string; expiresAt: Date; lastAuthenticatedAt: Date },
): Promise<{ id: string; lastAuthenticatedAt: Date }> {
  return db.session.create({ data, select: { id: true, lastAuthenticatedAt: true } });
}

export function findSessionByTokenHash(
  db: DbClient,
  tokenHash: string,
): Promise<SessionRecord | null> {
  return db.session.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, expiresAt: true, revokedAt: true, lastAuthenticatedAt: true },
  });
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
