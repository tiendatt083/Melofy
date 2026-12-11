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
    const previousUrl = await db.$transaction(async (tx) => {
      const existing = await tx.user.findUnique({
        where: { id: userId },
        select: { avatarUrl: true },
      });
      await tx.user.update({ where: { id: userId }, data: { avatarUrl: stored.url } });
      return existing?.avatarUrl ?? null;
    });
    if (previousUrl && previousUrl !== stored.url) {
      await removeMedia(storage, [previousUrl], logger);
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
