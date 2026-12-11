import type { PlaylistDetailDto, PlaylistSummaryDto } from '@melofy/shared';
import type { DbClient } from '../db/prisma.js';
import { PUBLISHED, toTrackDto, trackInclude } from './catalog.repository.js';

/** Only PUBLISHED tracks are visible inside playlists; HIDDEN items stay stored but unseen. */
const VISIBLE_ITEM = { track: PUBLISHED };

export async function findPlaylistSummaries(
  db: DbClient,
  userId: string,
  slice: { take: number; skip: number },
): Promise<PlaylistSummaryDto[]> {
  const rows = await db.playlist.findMany({
    where: { userId },
    orderBy: [{ updatedAt: 'desc' }, { id: 'asc' }],
    ...slice,
    include: {
      _count: { select: { items: { where: VISIBLE_ITEM } } },
      items: {
        where: VISIBLE_ITEM,
        orderBy: { position: 'asc' },
        take: 1,
        select: { track: { select: { coverUrl: true, album: { select: { coverUrl: true } } } } },
      },
    },
  });
  return rows.map((row) => {
    const first = row.items[0]?.track;
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      trackCount: row._count.items,
      coverUrl: first ? (first.coverUrl ?? first.album?.coverUrl ?? null) : null,
      version: row.version,
      createdAt: row.createdAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
    };
  });
}

/** Owner-scoped: a foreign or missing playlist is null (callers answer 404 either way). */
export async function findPlaylistDetail(
  db: DbClient,
  userId: string,
  playlistId: string,
): Promise<PlaylistDetailDto | null> {
  const row = await db.playlist.findFirst({
    where: { id: playlistId, userId },
    include: {
      items: {
        where: VISIBLE_ITEM,
        orderBy: { position: 'asc' },
        include: { track: { include: trackInclude } },
      },
    },
  });
  if (!row) return null;
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    version: row.version,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    tracks: row.items.map((item) => ({
      itemId: item.id,
      position: item.position,
      addedAt: item.addedAt.toISOString(),
      track: toTrackDto(item.track),
    })),
  };
}
