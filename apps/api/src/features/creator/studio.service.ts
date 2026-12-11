import type { AlbumDto, ArtistDto, TrackDto, UserRole } from '@melofy/shared';
import type { Database, DbClient } from '../../db/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import type { Logger } from '../../lib/logger.js';
import {
  albumInclude,
  toAlbumDto,
  toArtistDto,
  toTrackDto,
  trackInclude,
  type Slice,
} from '../../repositories/catalog.repository.js';
import { removeMedia, type MediaKind, type StorageService } from '../storage/storage.service.js';

export interface Actor {
  userId: string;
  role: UserRole;
}

/** Validated file, ready to store. */
export interface MediaUpload {
  kind: MediaKind;
  buffer: Buffer;
  ext: string;
  contentType: string;
}

export interface MediaContext {
  storage: StorageService;
  logger: Logger;
}

/** Creators see their own rows; Admin sees every row. Foreign ids read as 404. */
function scope(actor: Actor): { ownerUserId?: string } {
  return actor.role === 'ADMIN' ? {} : { ownerUserId: actor.userId };
}

const notFound = {
  artist: () => new AppError(404, 'ARTIST_NOT_FOUND', 'Artist not found'),
  album: () => new AppError(404, 'ALBUM_NOT_FOUND', 'Album not found'),
  track: () => new AppError(404, 'TRACK_NOT_FOUND', 'Track not found'),
};

/**
 * Stores the uploads, then runs the DB write. A failed write removes what was just stored, so
 * no object is left without a row; on success the replaced URLs are removed after commit.
 */
async function withMedia<T>(
  media: MediaContext,
  uploads: (MediaUpload | undefined)[],
  write: (urls: (string | undefined)[]) => Promise<{ result: T; replaced?: (string | null)[] }>,
): Promise<T> {
  const urls: (string | undefined)[] = [];
  try {
    for (const upload of uploads) {
      urls.push(
        upload
          ? (await media.storage.put(upload.kind, upload.buffer, upload.ext, upload.contentType))
              .url
          : undefined,
      );
    }
    const { result, replaced = [] } = await write(urls);
    await removeMedia(media.storage, replaced, media.logger);
    return result;
  } catch (error) {
    await removeMedia(media.storage, urls, media.logger);
    throw error;
  }
}

// ---------- Artists ----------

export async function listArtists(db: DbClient, actor: Actor, slice: Slice): Promise<ArtistDto[]> {
  const rows = await db.artist.findMany({
    where: scope(actor),
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    ...slice,
  });
  return rows.map(toArtistDto);
}

export interface ArtistInput {
  name?: string;
  bio?: string | null;
}

export async function createArtist(
  db: Database,
  media: MediaContext,
  actor: Actor,
  input: Required<Pick<ArtistInput, 'name'>> & ArtistInput,
  cover?: MediaUpload,
): Promise<ArtistDto> {
  return withMedia(media, [cover], async ([coverUrl]) => {
    const row = await db.artist.create({
      data: {
        name: input.name,
        bio: input.bio ?? null,
        coverUrl: coverUrl ?? null,
        ownerUserId: actor.userId,
      },
    });
    return { result: toArtistDto(row) };
  });
}

export async function updateArtist(
  db: Database,
  media: MediaContext,
  actor: Actor,
  id: string,
  input: ArtistInput,
  cover?: MediaUpload,
): Promise<ArtistDto> {
  return withMedia(media, [cover], (urls) =>
    db.$transaction(async (tx) => {
      const current = await tx.artist.findFirst({ where: { id, ...scope(actor) } });
      if (!current) throw notFound.artist();
      const row = await tx.artist.update({
        where: { id },
        data: { ...input, ...(urls[0] ? { coverUrl: urls[0] } : {}) },
      });
      return { result: toArtistDto(row), replaced: urls[0] ? [current.coverUrl] : [] };
    }),
  );
}

/** Media owned by `tracks`: audio plus track-level covers. */
function trackMedia(rows: { audioUrl: string; coverUrl: string | null }[]): (string | null)[] {
  return rows.flatMap((row) => [row.audioUrl, row.coverUrl]);
}

/** Deletes the artist and the in-scope albums crediting it (their tracks cascade). */
export async function deleteArtist(
  db: Database,
  actor: Actor,
  id: string,
): Promise<(string | null)[]> {
  return db.$transaction(async (tx) => {
    const artist = await tx.artist.findFirst({ where: { id, ...scope(actor) } });
    if (!artist) throw notFound.artist();
    const albumWhere: Prisma.AlbumWhereInput = {
      artists: { some: { artistId: id } },
      ...scope(actor),
    };
    const [albums, tracks] = await Promise.all([
      tx.album.findMany({ where: albumWhere, select: { coverUrl: true } }),
      tx.track.findMany({
        where: {
          OR: [{ album: albumWhere }, { artists: { some: { artistId: id } }, ...scope(actor) }],
        },
        select: { id: true, audioUrl: true, coverUrl: true },
      }),
    ]);
    await tx.track.deleteMany({ where: { id: { in: tracks.map((t) => t.id) } } });
    await tx.album.deleteMany({ where: albumWhere });
    await tx.artist.delete({ where: { id } });
    return [artist.coverUrl, ...albums.map((album) => album.coverUrl), ...trackMedia(tracks)];
  });
}

// ---------- Albums ----------

export async function listAlbums(db: DbClient, actor: Actor, slice: Slice): Promise<AlbumDto[]> {
  const rows = await db.album.findMany({
    where: scope(actor),
    include: albumInclude,
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    ...slice,
  });
  return rows.map(toAlbumDto);
}

export interface AlbumInput {
  title?: string;
  releaseDate?: string | null;
}

const toDate = (value: string | null | undefined): Date | null | undefined =>
  value === undefined ? undefined : value === null ? null : new Date(`${value}T00:00:00Z`);

export async function createAlbum(
  db: Database,
  media: MediaContext,
  actor: Actor,
  input: { title: string; artistId: string; releaseDate?: string | null },
  cover?: MediaUpload,
): Promise<AlbumDto> {
  const artist = await db.artist.findFirst({ where: { id: input.artistId, ...scope(actor) } });
  if (!artist) throw notFound.artist();
  return withMedia(media, [cover], async ([coverUrl]) => {
    const row = await db.album.create({
      data: {
        title: input.title,
        releaseDate: toDate(input.releaseDate) ?? null,
        coverUrl: coverUrl ?? null,
        ownerUserId: actor.userId,
        artists: { create: [{ artistId: artist.id, position: 0 }] },
      },
      include: albumInclude,
    });
    return { result: toAlbumDto(row) };
  });
}

export async function updateAlbum(
  db: Database,
  media: MediaContext,
  actor: Actor,
  id: string,
  input: AlbumInput,
  cover?: MediaUpload,
): Promise<AlbumDto> {
  return withMedia(media, [cover], (urls) =>
    db.$transaction(async (tx) => {
      const current = await tx.album.findFirst({ where: { id, ...scope(actor) } });
      if (!current) throw notFound.album();
      const row = await tx.album.update({
        where: { id },
        data: {
          title: input.title,
          releaseDate: toDate(input.releaseDate),
          ...(urls[0] ? { coverUrl: urls[0] } : {}),
        },
        include: albumInclude,
      });
      return { result: toAlbumDto(row), replaced: urls[0] ? [current.coverUrl] : [] };
    }),
  );
}

export async function deleteAlbum(
  db: Database,
  actor: Actor,
  id: string,
): Promise<(string | null)[]> {
  return db.$transaction(async (tx) => {
    const album = await tx.album.findFirst({ where: { id, ...scope(actor) } });
    if (!album) throw notFound.album();
    const tracks = await tx.track.findMany({
      where: { albumId: id },
      select: { audioUrl: true, coverUrl: true },
    });
    await tx.album.delete({ where: { id } });
    return [album.coverUrl, ...trackMedia(tracks)];
  });
}

// ---------- Tracks ----------

export async function listTracks(db: DbClient, actor: Actor, slice: Slice): Promise<TrackDto[]> {
  const rows = await db.track.findMany({
    where: scope(actor),
    include: trackInclude,
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    ...slice,
  });
  return rows.map(toTrackDto);
}

export interface TrackUpload {
  title: string;
  albumId?: string | null;
  trackNumber?: number;
  durationMs: number;
  audio: MediaUpload;
  cover?: MediaUpload;
}

/** Uploads are PUBLISHED immediately (Admin moderates afterwards). Album is optional. */
export async function uploadTrack(
  db: Database,
  media: MediaContext,
  actor: Actor,
  input: TrackUpload,
): Promise<TrackDto> {
  let albumArtists: { artistId: string; position: number }[] | null = null;
  let fallbackArtistId: string | null = null;

  if (input.albumId) {
    const album = await db.album.findFirst({
      where: { id: input.albumId, ...scope(actor) },
      select: { id: true, artists: { select: { artistId: true, position: true } } },
    });
    if (!album) throw notFound.album();
    albumArtists = album.artists;
  } else {
    const existingArtist = await db.artist.findFirst({
      where: scope(actor),
      orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
      select: { id: true },
    });
    fallbackArtistId = existingArtist?.id ?? null;
  }

  return withMedia(media, [input.audio, input.cover], ([audioUrl, coverUrl]) =>
    db.$transaction(async (tx) => {
      let targetArtists = albumArtists;
      if (!targetArtists) {
        let artistId = fallbackArtistId;
        if (!artistId) {
          const owner = await tx.user.findUnique({
            where: { id: actor.userId },
            select: { displayName: true, avatarUrl: true },
          });
          const rawName = owner?.displayName?.trim() ?? '';
          const defaultName = (rawName.length >= 2 ? rawName : 'Melofy Creator').slice(0, 80);
          const createdArtist = await tx.artist.create({
            data: {
              name: defaultName,
              coverUrl: owner?.avatarUrl ?? null,
              ownerUserId: actor.userId,
            },
            select: { id: true },
          });
          artistId = createdArtist.id;
        }
        targetArtists = [{ artistId, position: 0 }];
      }

      const last = input.albumId
        ? await tx.track.aggregate({
            where: { albumId: input.albumId },
            _max: { trackNumber: true },
          })
        : null;
      const row = await tx.track.create({
        data: {
          title: input.title,
          albumId: input.albumId ?? null,
          trackNumber: input.trackNumber ?? (last?._max.trackNumber ?? 0) + 1,
          durationMs: input.durationMs,
          audioUrl: audioUrl!,
          coverUrl: coverUrl ?? null,
          status: 'PUBLISHED',
          ownerUserId: actor.userId,
          artists: { create: targetArtists },
        },
        include: trackInclude,
      });
      return { result: toTrackDto(row) };
    }),
  );
}

/** Title and number only: `status` belongs to Admin moderation and is never writable here. */
export async function updateTrack(
  db: Database,
  actor: Actor,
  id: string,
  input: { title?: string; trackNumber?: number },
): Promise<TrackDto> {
  const { count } = await db.track.updateMany({ where: { id, ...scope(actor) }, data: input });
  if (count === 0) throw notFound.track();
  return toTrackDto(await db.track.findUniqueOrThrow({ where: { id }, include: trackInclude }));
}

export async function deleteTrack(
  db: Database,
  actor: Actor,
  id: string,
): Promise<(string | null)[]> {
  return db.$transaction(async (tx) => {
    const track = await tx.track.findFirst({
      where: { id, ...scope(actor) },
      select: { audioUrl: true, coverUrl: true },
    });
    if (!track) throw notFound.track();
    await tx.track.delete({ where: { id } });
    return trackMedia([track]);
  });
}
