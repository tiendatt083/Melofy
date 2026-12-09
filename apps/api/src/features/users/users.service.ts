import { MELOFY_LIMITS } from '@melofy/shared';
import type { Database } from '../../db/prisma.js';
import { AppError } from '../../lib/app-error.js';
import type { SessionContext } from '../auth/session.service.js';

export function assertRecentAuth(session: SessionContext, now = new Date()): void {
  const sinceAuth = now.getTime() - session.lastAuthenticatedAt.getTime();
  if (sinceAuth > MELOFY_LIMITS.REAUTH_WINDOW_MS) {
    throw new AppError(403, 'REAUTH_REQUIRED', 'Sign in again to delete your account');
  }
}

/**
 * Deletes the account in one transaction. Creator-owned catalog rows are deleted explicitly
 * (their FKs are SET NULL so an Admin-side user delete never silently drops music); everything
 * else cascades from `users`. Returns the media URLs to remove after commit.
 */
export async function deleteAccount(db: Database, userId: string): Promise<string[]> {
  return db.$transaction(async (tx) => {
    const [tracks, albums, artists] = await Promise.all([
      tx.track.findMany({
        where: { OR: [{ ownerUserId: userId }, { album: { ownerUserId: userId } }] },
        select: { audioUrl: true, coverUrl: true },
      }),
      tx.album.findMany({ where: { ownerUserId: userId }, select: { coverUrl: true } }),
      tx.artist.findMany({ where: { ownerUserId: userId }, select: { coverUrl: true } }),
    ]);
    await tx.track.deleteMany({
      where: { OR: [{ ownerUserId: userId }, { album: { ownerUserId: userId } }] },
    });
    await tx.album.deleteMany({ where: { ownerUserId: userId } });
    await tx.artist.deleteMany({ where: { ownerUserId: userId } });
    await tx.user.delete({ where: { id: userId } });
    return [
      ...tracks.flatMap((track) => [track.audioUrl, track.coverUrl]),
      ...albums.map((album) => album.coverUrl),
      ...artists.map((artist) => artist.coverUrl),
    ].filter((url): url is string => url !== null);
  });
}
