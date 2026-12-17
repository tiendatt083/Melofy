import { MELOFY_LIMITS } from '@melofy/shared';
import type { Database } from '../../db/prisma.js';
import { AppError } from '../../lib/app-error.js';
import type { Logger } from '../../lib/logger.js';
import type { SessionContext } from '../auth/session.service.js';
import { removeMedia, type StorageService } from '../storage/storage.service.js';

export interface AvatarUpload {
  buffer: Buffer;
  ext: string;
  contentType: string;
}

/**
 * Replaces the user's avatar image with a validated uploaded cover image.
 * Deletes the previously stored object (if managed by our storage) after commit.
 */
export async function updateUserAvatar(
  db: Database,
  storage: StorageService,
  logger: Logger,
  userId: string,
  upload: AvatarUpload,
): Promise<string> {
  const stored = await storage.put('covers', upload.buffer, upload.ext, upload.contentType);
  try {
    const deletablePrevious = await db.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: userId },
        select: { avatarUrl: true },
      });
      const previousUrl = existing?.avatarUrl ?? null;
      await tx.user.update({ where: { id: userId }, data: { avatarUrl: stored.url } });
      await tx.artist.updateMany({
        where: { ownerUserId: userId },
        data: { coverUrl: stored.url },
      });
      await tx.track.updateMany({
        where: {
          ownerUserId: userId,
          OR: [{ coverUrl: null }, ...(previousUrl ? [{ coverUrl: previousUrl }] : [])],
        },
        data: { coverUrl: stored.url },
      });
      if (!previousUrl || previousUrl === stored.url) return null;
      const [users, artists, albums, tracks] = await Promise.all([
        tx.user.count({ where: { avatarUrl: previousUrl } }),
        tx.artist.count({ where: { coverUrl: previousUrl } }),
        tx.album.count({ where: { coverUrl: previousUrl } }),
        tx.track.count({ where: { coverUrl: previousUrl } }),
      ]);
      return users + artists + albums + tracks === 0 ? previousUrl : null;
    });
    if (deletablePrevious) {
      await removeMedia(storage, [deletablePrevious], logger);
    }
    return stored.url;
  } catch (error) {
    await removeMedia(storage, [stored.url], logger);
    throw error;
  }
}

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
    const [user, tracks, albums, artists] = await Promise.all([
      tx.user.findUnique({ where: { id: userId }, select: { avatarUrl: true } }),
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
      user?.avatarUrl ?? null,
      ...tracks.flatMap((track) => [track.audioUrl, track.coverUrl]),
      ...albums.map((album) => album.coverUrl),
      ...artists.map((artist) => artist.coverUrl),
    ].filter((url): url is string => url !== null);
  });
}
