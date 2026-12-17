import type { AlbumDto, ArtistDto, TrackDto } from '@melofy/shared';
import type { DbClient } from '../db/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';

/** Every public catalog read goes through these filters: HIDDEN tracks never leave the DB. */
export const PUBLISHED: Prisma.TrackWhereInput = { status: 'PUBLISHED' };
/** Public artists: HIDDEN artists stay out of public discovery and search. */
export const PUBLISHED_ARTIST: Prisma.ArtistWhereInput = { status: 'PUBLISHED' };
/** Public albums: published album row with at least one PUBLISHED track. */
export const PUBLIC_ALBUM: Prisma.AlbumWhereInput = {
  status: 'PUBLISHED',
  tracks: { some: PUBLISHED },
};

const creditSelect = {
  orderBy: { position: 'asc' },
  select: { artist: { select: { id: true, name: true } } },
} as const;

export const trackInclude = {
  album: { select: { title: true, coverUrl: true } },
  artists: creditSelect,
  owner: { select: { avatarUrl: true } },
} satisfies Prisma.TrackInclude;

export const albumInclude = {
  artists: {
    orderBy: { position: 'asc' },
    select: { artist: { select: { id: true, name: true, coverUrl: true } } },
  },
  owner: { select: { avatarUrl: true } },
  _count: { select: { tracks: { where: PUBLISHED } } },
} satisfies Prisma.AlbumInclude;

export const artistInclude = {
  owner: { select: { avatarUrl: true } },
  _count: { select: { followers: true } },
} satisfies Prisma.ArtistInclude;

export type TrackRow = Prisma.TrackGetPayload<{ include: typeof trackInclude }>;
export type AlbumRow = Prisma.AlbumGetPayload<object> & {
  artists: readonly { artist: { id: string; name: string; coverUrl?: string | null } }[];
  owner?: { avatarUrl?: string | null } | null;
  _count: { tracks: number };
};
export type ArtistRow = Prisma.ArtistGetPayload<object> & {
  owner?: { avatarUrl: string | null } | null;
  _count?: { followers?: number; albums?: number; tracks?: number };
};

export function toTrackDto(row: TrackRow): TrackDto {
  return {
    id: row.id,
    title: row.title,
    artistIds: row.artists.map((credit) => credit.artist.id),
    artistNames: row.artists.map((credit) => credit.artist.name),
    albumId: row.albumId,
    albumTitle: row.album?.title ?? null,
    trackNumber: row.trackNumber,
    durationMs: row.durationMs,
    audioUrl: row.audioUrl,
    coverUrl: row.coverUrl ?? row.owner?.avatarUrl ?? row.album?.coverUrl ?? null,
    playCount: row.playCount,
    status: row.status,
    ownerUserId: row.ownerUserId,
    createdAt: row.createdAt.toISOString(),
  };
}

export function toAlbumDto(row: AlbumRow): AlbumDto {
  return {
    id: row.id,
    title: row.title,
    artistIds: row.artists.map((credit) => credit.artist.id),
    artistNames: row.artists.map((credit) => credit.artist.name),
    coverUrl: row.coverUrl ?? row.owner?.avatarUrl ?? row.artists[0]?.artist.coverUrl ?? null,
    releaseDate: row.releaseDate ? row.releaseDate.toISOString().slice(0, 10) : null,
    totalTracks: row._count.tracks,
    status: row.status,
    ownerUserId: row.ownerUserId,
  };
}

export function toArtistDto(row: ArtistRow): ArtistDto {
  return {
    id: row.id,
    name: row.name,
    bio: row.bio,
    coverUrl: row.coverUrl ?? row.owner?.avatarUrl ?? null,
    status: row.status,
    ownerUserId: row.ownerUserId,
    ...(row._count?.followers !== undefined ? { followerCount: row._count.followers } : {}),
  };
}

export interface Slice {
  /** Rows to fetch (callers pass `limit + 1` to detect `hasMore`). */
  take: number;
  skip: number;
}

export const ALBUM_ORDER: Prisma.AlbumOrderByWithRelationInput[] = [
  { releaseDate: { sort: 'desc', nulls: 'last' } },
  { createdAt: 'desc' },
  { id: 'asc' },
];

export async function findTracks(
  db: DbClient,
  where: Prisma.TrackWhereInput,
  orderBy: Prisma.TrackOrderByWithRelationInput[],
  slice: Slice,
): Promise<TrackDto[]> {
  const rows = await db.track.findMany({ where, orderBy, include: trackInclude, ...slice });
  return rows.map(toTrackDto);
}

export async function findAlbums(
  db: DbClient,
  where: Prisma.AlbumWhereInput,
  orderBy: Prisma.AlbumOrderByWithRelationInput[],
  slice: Slice,
): Promise<AlbumDto[]> {
  const rows = await db.album.findMany({ where, orderBy, include: albumInclude, ...slice });
  return rows.map(toAlbumDto);
}

export async function findArtists(
  db: DbClient,
  where: Prisma.ArtistWhereInput,
  orderBy: Prisma.ArtistOrderByWithRelationInput[],
  slice: Slice,
): Promise<ArtistDto[]> {
  const rows = await db.artist.findMany({
    where,
    include: artistInclude,
    orderBy,
    ...slice,
  });
  return rows.map(toArtistDto);
}

export async function findTrackById(db: DbClient, id: string): Promise<TrackDto | null> {
  const row = await db.track.findUnique({ where: { id }, include: trackInclude });
  return row ? toTrackDto(row) : null;
}

export async function findAlbumById(db: DbClient, id: string): Promise<AlbumDto | null> {
  const row = await db.album.findUnique({ where: { id }, include: albumInclude });
  return row ? toAlbumDto(row) : null;
}

export async function findArtistById(db: DbClient, id: string): Promise<ArtistDto | null> {
  const row = await db.artist.findUnique({ where: { id }, include: artistInclude });
  return row ? toArtistDto(row) : null;
}

/** Fetches by id list and returns rows in the given order (ids missing from the DB are skipped). */
export async function findArtistsInOrder(db: DbClient, ids: string[]): Promise<ArtistDto[]> {
  if (ids.length === 0) return [];
  const rows = await db.artist.findMany({
    where: { id: { in: ids } },
    include: artistInclude,
  });
  const byId = new Map(rows.map((row) => [row.id, toArtistDto(row)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

export async function findTracksInOrder(db: DbClient, ids: string[]): Promise<TrackDto[]> {
  if (ids.length === 0) return [];
  const rows = await db.track.findMany({ where: { id: { in: ids } }, include: trackInclude });
  const byId = new Map(rows.map((row) => [row.id, toTrackDto(row)]));
  return ids.flatMap((id) => byId.get(id) ?? []);
}

/** Artists ranked by the summed play count of their PUBLISHED tracks (all time). */
export async function topArtistIdsAllTime(
  db: DbClient,
  slice: Slice,
): Promise<{ artistId: string; plays: number }[]> {
  const rows = await db.$queryRaw<{ artist_id: string; plays: bigint }[]>`
    SELECT ta.artist_id, SUM(t.play_count)::bigint AS plays
    FROM track_artists ta
    JOIN tracks t ON t.id = ta.track_id AND t.status = 'PUBLISHED'
    JOIN artists a ON a.id = ta.artist_id AND a.status = 'PUBLISHED'
    GROUP BY ta.artist_id, a.name
    ORDER BY plays DESC, a.name ASC, ta.artist_id ASC
    LIMIT ${slice.take} OFFSET ${slice.skip}`;
  return rows.map((row) => ({ artistId: row.artist_id, plays: Number(row.plays) }));
}

/** Album with the most plays across its PUBLISHED tracks (Home hero). */
export async function mostPlayedAlbumId(db: DbClient): Promise<string | null> {
  const rows = await db.$queryRaw<{ album_id: string }[]>`
    SELECT t.album_id FROM tracks t
    JOIN albums al ON al.id = t.album_id AND al.status = 'PUBLISHED'
    WHERE t.status = 'PUBLISHED' AND t.album_id IS NOT NULL
    GROUP BY t.album_id
    ORDER BY SUM(t.play_count) DESC, t.album_id ASC
    LIMIT 1`;
  return rows[0]?.album_id ?? null;
}
