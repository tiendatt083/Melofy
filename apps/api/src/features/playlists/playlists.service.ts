import { MELOFY_LIMITS, type PlaylistDetailDto } from '@melofy/shared';
import type { Database, DbClient } from '../../db/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { findPlaylistDetail } from '../../repositories/playlist.repository.js';

/** Temporary offset for two-phase position rewrites (UNIQUE(playlist_id, position) is immediate). */
const POSITION_SHIFT = 1_000_000;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function playlistNotFound(): AppError {
  return new AppError(404, 'PLAYLIST_NOT_FOUND', 'Playlist not found');
}

function versionConflict(): AppError {
  return new AppError(
    409,
    'VERSION_CONFLICT',
    'Resource version conflict; please refresh and retry',
  );
}

export function isUuid(value: string): boolean {
  return UUID.test(value);
}

export async function getPlaylist(
  db: DbClient,
  userId: string,
  playlistId: string,
): Promise<PlaylistDetailDto> {
  const detail = isUuid(playlistId) ? await findPlaylistDetail(db, userId, playlistId) : null;
  if (!detail) throw playlistNotFound();
  return detail;
}

/** Serializes per-user writes (playlist limit) on the user row. */
async function lockUser(tx: Prisma.TransactionClient, userId: string): Promise<void> {
  await tx.$queryRaw`SELECT 1 FROM users WHERE id = ${userId}::uuid FOR UPDATE`;
}

export async function createPlaylist(
  db: Database,
  userId: string,
  input: { name: string; description?: string | null },
): Promise<PlaylistDetailDto> {
  return db.$transaction(async (tx) => {
    await lockUser(tx, userId);
    const count = await tx.playlist.count({ where: { userId } });
    if (count >= MELOFY_LIMITS.MAX_PLAYLISTS_PER_USER) {
      throw new AppError(422, 'PLAYLIST_LIMIT_REACHED', 'Playlist limit reached');
    }
    const playlist = await tx.playlist.create({
      data: { userId, name: input.name, description: input.description ?? null },
      select: { id: true },
    });
    return getPlaylist(tx, userId, playlist.id);
  });
}

/**
 * Compare-and-swap on `version` (owner-scoped). Taking the row lock here also serializes every
 * concurrent mutation of one playlist. 404 when not owned, 409 when owned but stale.
 */
async function bumpVersion(
  tx: Prisma.TransactionClient,
  userId: string,
  playlistId: string,
  version: number,
  data: { name?: string; description?: string | null } = {},
): Promise<number> {
  if (!isUuid(playlistId)) throw playlistNotFound();
  const updated = await tx.playlist.updateMany({
    where: { id: playlistId, userId, version },
    data: { ...data, version: { increment: 1 }, updatedAt: new Date() },
  });
  if (updated.count === 1) return version + 1;
  const exists = await tx.playlist.count({ where: { id: playlistId, userId } });
  throw exists ? versionConflict() : playlistNotFound();
}

export async function updatePlaylist(
  db: Database,
  userId: string,
  playlistId: string,
  input: { name?: string; description?: string | null; version: number },
): Promise<PlaylistDetailDto> {
  return db.$transaction(async (tx) => {
    const { version, ...data } = input;
    await bumpVersion(tx, userId, playlistId, version, data);
    return getPlaylist(tx, userId, playlistId);
  });
}

export async function deletePlaylist(
  db: Database,
  userId: string,
  playlistId: string,
  version: number | undefined,
): Promise<void> {
  if (!isUuid(playlistId)) throw playlistNotFound();
  const deleted = await db.playlist.deleteMany({
    where: { id: playlistId, userId, ...(version === undefined ? {} : { version }) },
  });
  if (deleted.count === 1) return;
  const exists = await db.playlist.count({ where: { id: playlistId, userId } });
  throw exists ? versionConflict() : playlistNotFound();
}

export async function addTrack(
  db: Database,
  userId: string,
  playlistId: string,
  input: { trackId: string; version: number },
): Promise<PlaylistDetailDto> {
  return db.$transaction(async (tx) => {
    await bumpVersion(tx, userId, playlistId, input.version);
    const track = await tx.track.findUnique({
      where: { id: input.trackId },
      select: { status: true },
    });
    if (!track || track.status !== 'PUBLISHED') {
      throw new AppError(422, 'INVALID_TRACK', 'Unknown or unavailable track identifier');
    }
    const existing = await tx.playlistItem.findUnique({
      where: { playlistId_trackId: { playlistId, trackId: input.trackId } },
      select: { id: true },
    });
    if (existing) {
      throw new AppError(409, 'TRACK_ALREADY_IN_PLAYLIST', 'Track is already in this playlist');
    }
    const stats = await tx.playlistItem.aggregate({
      where: { playlistId },
      _count: true,
      _max: { position: true },
    });
    if (stats._count >= MELOFY_LIMITS.MAX_TRACKS_PER_PLAYLIST) {
      throw new AppError(422, 'TRACK_LIMIT_REACHED', 'Playlist track limit reached');
    }
    await tx.playlistItem.create({
      data: { playlistId, trackId: input.trackId, position: (stats._max.position ?? -1) + 1 },
    });
    return getPlaylist(tx, userId, playlistId);
  });
}

/** Removes one item and closes the gap; returns the new playlist version. */
export async function removeItem(
  db: Database,
  userId: string,
  playlistId: string,
  itemId: string,
  version: number,
): Promise<number> {
  return db.$transaction(async (tx) => {
    const next = await bumpVersion(tx, userId, playlistId, version);
    const item = isUuid(itemId)
      ? await tx.playlistItem.findFirst({ where: { id: itemId, playlistId } })
      : null;
    if (!item) throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Playlist item not found');
    await tx.playlistItem.delete({ where: { id: item.id } });
    await tx.$executeRaw`
      UPDATE playlist_items SET position = position + ${POSITION_SHIFT}
      WHERE playlist_id = ${playlistId}::uuid AND position > ${item.position}`;
    await tx.$executeRaw`
      UPDATE playlist_items SET position = position - ${POSITION_SHIFT} - 1
      WHERE playlist_id = ${playlistId}::uuid AND position > ${POSITION_SHIFT}`;
    return next;
  });
}

/**
 * `itemIds` must be an exact permutation of the visible items. HIDDEN-track items keep their
 * relative order after them. Positions are rewritten in two phases inside the transaction.
 */
export async function reorder(
  db: Database,
  userId: string,
  playlistId: string,
  input: { itemIds: string[]; version: number },
): Promise<PlaylistDetailDto> {
  return db.$transaction(async (tx) => {
    await bumpVersion(tx, userId, playlistId, input.version);
    const items = await tx.playlistItem.findMany({
      where: { playlistId },
      orderBy: { position: 'asc' },
      select: { id: true, track: { select: { status: true } } },
    });
    const visible = items.filter((item) => item.track.status === 'PUBLISHED').map((i) => i.id);
    const requested = new Set(input.itemIds);
    const isPermutation =
      requested.size === input.itemIds.length &&
      input.itemIds.length === visible.length &&
      visible.every((id) => requested.has(id));
    if (!isPermutation) {
      throw new AppError(
        400,
        'INVALID_REORDER_PERMUTATION',
        'itemIds must list every playlist item exactly once',
      );
    }
    const hidden = items.filter((item) => item.track.status !== 'PUBLISHED').map((i) => i.id);
    const order = [...input.itemIds, ...hidden];
    await tx.$executeRaw`
      UPDATE playlist_items SET position = position + ${POSITION_SHIFT}
      WHERE playlist_id = ${playlistId}::uuid`;
    await tx.$executeRaw`
      UPDATE playlist_items p SET position = o.ord - 1
      FROM unnest(${order}::uuid[]) WITH ORDINALITY AS o(id, ord)
      WHERE p.id = o.id AND p.playlist_id = ${playlistId}::uuid`;
    return getPlaylist(tx, userId, playlistId);
  });
}
