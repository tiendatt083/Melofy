import type { Database } from '../../db/prisma.js';
import type { Logger } from '../../lib/logger.js';
import { removeMedia, type StorageService } from '../storage/storage.service.js';

interface AvatarUpload {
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
