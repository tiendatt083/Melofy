import { createHmac, randomBytes } from 'node:crypto';
import type {
  AlbumDto,
  ApiPaginated,
  ArtistDto,
  GuestPlayResultDto,
  HomeResponseDto,
  SearchGroup,
  SearchResponseDto,
  SearchType,
  TrackDto,
} from '@melofy/shared';
import type { DbClient, Database } from '../../db/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import { type Page, toPage } from '../../lib/http.js';
import {
  ALBUM_ORDER,
  findAlbumById,
  findAlbums,
  findArtistById,
  findArtists,
  findArtistsInOrder,
  findTrackById,
  findTracks,
  mostPlayedAlbumId,
  PUBLIC_ALBUM,
  PUBLISHED,
  PUBLISHED_ARTIST,
  topArtistIdsAllTime,
} from '../../repositories/catalog.repository.js';
import type { SessionContext } from '../auth/session.service.js';

const HOME_ALBUMS = 8;
const HOME_TRACKS = 12;
const HOME_ARTISTS = 8;
const MAX_ID_LENGTH = 64;

const POPULAR_TRACK_ORDER: Prisma.TrackOrderByWithRelationInput[] = [
  { playCount: 'desc' },
  { createdAt: 'desc' },
  { id: 'asc' },
];

function slice(page: Page) {
  return { take: page.limit + 1, skip: page.offset };
}

/** Ids longer than any stored id cannot exist; answer 404 without querying. */
function validId(id: string): boolean {
  return id.length > 0 && id.length <= MAX_ID_LENGTH;
}

export function trackNotFound(): AppError {
  return new AppError(404, 'TRACK_NOT_FOUND', 'Track not found');
}

export async function getHome(db: DbClient): Promise<HomeResponseDto> {
  const [discoverAlbums, freshPicks, topArtists, heroAlbumId] = await Promise.all([
    findAlbums(db, PUBLIC_ALBUM, ALBUM_ORDER, { take: HOME_ALBUMS, skip: 0 }),
    findTracks(db, PUBLISHED, [{ createdAt: 'desc' }, ...POPULAR_TRACK_ORDER], {
      take: HOME_TRACKS,
      skip: 0,
    }),
    topArtistIdsAllTime(db, { take: HOME_ARTISTS, skip: 0 }),
    mostPlayedAlbumId(db),
  ]);
  const featuredArtists = await findArtistsInOrder(
    db,
    topArtists.map((row) => row.artistId),
  );
  const heroAlbum = heroAlbumId ? await findAlbumById(db, heroAlbumId) : null;
  return {
    hero: heroAlbum
      ? {
          eyebrow: 'Most played album',
          title: heroAlbum.title,
          subtitle: heroAlbum.artistNames.join(', '),
          ctaLabel: 'Open album',
          ctaHref: `/album/${heroAlbum.id}`,
          featuredAlbumId: heroAlbum.id,
        }
      : null,
    sections: { discoverAlbums, freshPicks, featuredArtists },
  };
}

/** PUBLISHED for everyone; a HIDDEN track only for its owner or an Admin. */
export async function getTrack(
  db: DbClient,
  id: string,
  viewer: SessionContext | undefined,
): Promise<TrackDto> {
  const track = validId(id) ? await findTrackById(db, id) : null;
  if (!track) throw trackNotFound();
  const privileged =
    viewer !== undefined && (viewer.role === 'ADMIN' || viewer.userId === track.ownerUserId);
  if (track.status !== 'PUBLISHED' && !privileged) throw trackNotFound();
  return track;
}

// ponytail: per-process key; IPv4 space is small, so a plain hash would be reversible. Hashes
// are not comparable across restarts; use a configured secret if abuse analytics ever need that.
const IP_HASH_KEY = randomBytes(32);

/** Keyed hash of the client IP for `guest_play_events.ip_hash`; the raw IP is never stored. */
export function hashIp(ip: string | undefined): string | null {
  return ip ? createHmac('sha256', IP_HASH_KEY).update(ip).digest('hex') : null;
}

/**
 * Counts one play per (track, playbackSessionId) in one transaction. A retry or a concurrent
 * duplicate hits the unique key (ON CONFLICT DO NOTHING) and never increments twice.
 */
export async function recordGuestPlay(
  db: Database,
  trackId: string,
  playbackSessionId: string,
  ipHash: string | null,
): Promise<GuestPlayResultDto> {
  if (!validId(trackId)) throw trackNotFound();
  return db.$transaction(async (tx) => {
    const track = await tx.track.findUnique({
      where: { id: trackId },
      select: { status: true, playCount: true },
    });
    if (!track || track.status !== 'PUBLISHED') throw trackNotFound();
    const inserted = await tx.guestPlayEvent.createMany({
      data: [{ trackId, playbackSessionId, ipHash }],
      skipDuplicates: true,
    });
    if (inserted.count === 0) return { trackId, playCount: track.playCount, counted: false };
    const updated = await tx.track.update({
      where: { id: trackId },
      data: { playCount: { increment: 1 } },
      select: { playCount: true },
    });
    return { trackId, playCount: updated.playCount, counted: true };
  });
}

export interface SearchQuery {
  q: string;
  type: SearchType;
  limit: number;
  offset: number;
  tracksOffset?: number;
  artistsOffset?: number;
  albumsOffset?: number;
}

function group<T>(rows: T[], limit: number, offset: number): SearchGroup<T> {
  return { items: rows.slice(0, limit), limit, offset, hasMore: rows.length > limit };
}

/** `contains` becomes `ILIKE '%' || $1 || '%'`: escape the user's own `%`, `_` and `\\`. */
function escapeLike(value: string): string {
  return value.replace(/[\\%_]/g, (char) => `\\${char}`);
}

export async function search(db: DbClient, query: SearchQuery): Promise<SearchResponseDto> {
  const { q, type, limit } = query;
  const text = { contains: escapeLike(q), mode: 'insensitive' } as const;
  const byArtistName = { some: { artist: { name: text } } };
  const wants = (groupType: SearchType) => type === 'all' || type === groupType;
  const offsetFor = (groupOffset: number | undefined) =>
    type === 'all' ? (groupOffset ?? query.offset) : query.offset;

  const tracksOffset = offsetFor(query.tracksOffset);
  const artistsOffset = offsetFor(query.artistsOffset);
  const albumsOffset = offsetFor(query.albumsOffset);

  const [tracks, artists, albums] = await Promise.all([
    wants('track')
      ? findTracks(
          db,
          { ...PUBLISHED, OR: [{ title: text }, { artists: byArtistName }] },
          [{ playCount: 'desc' }, { title: 'asc' }, { id: 'asc' }],
          { take: limit + 1, skip: tracksOffset },
        )
      : null,
    wants('artist')
      ? findArtists(db, { ...PUBLISHED_ARTIST, name: text }, [{ name: 'asc' }, { id: 'asc' }], {
          take: limit + 1,
          skip: artistsOffset,
        })
      : null,
    wants('album')
      ? findAlbums(
          db,
          {
            AND: [
              { OR: [PUBLIC_ALBUM, { ownerUserId: { not: null } }] },
              { OR: [{ title: text }, { artists: byArtistName }] },
            ],
          },
          [{ title: 'asc' }, { id: 'asc' }],
          { take: limit + 1, skip: albumsOffset },
        )
      : null,
  ]);
  return {
    query: q,
    type,
    ...(tracks ? { tracks: group(tracks, limit, tracksOffset) } : {}),
    ...(artists ? { artists: group(artists, limit, artistsOffset) } : {}),
    ...(albums ? { albums: group(albums, limit, albumsOffset) } : {}),
  };
}

async function requireArtist(db: DbClient, id: string): Promise<ArtistDto> {
  const artist = validId(id) ? await findArtistById(db, id) : null;
  if (!artist || artist.status === 'HIDDEN') {
    throw new AppError(404, 'ARTIST_NOT_FOUND', 'Artist not found');
  }
  return artist;
}

async function requireAlbum(db: DbClient, id: string): Promise<AlbumDto> {
  const album = validId(id) ? await findAlbumById(db, id) : null;
  if (!album || album.status === 'HIDDEN') {
    throw new AppError(404, 'ALBUM_NOT_FOUND', 'Album not found');
  }
  return album;
}

export const getArtist = requireArtist;
export const getAlbum = requireAlbum;

export async function listPublicAlbums(
  db: DbClient,
  page: Page,
  q?: string,
): Promise<ApiPaginated<AlbumDto>> {
  const trimmed = q?.trim() ?? '';
  const where: Prisma.AlbumWhereInput =
    trimmed.length > 0
      ? {
          AND: [
            PUBLIC_ALBUM,
            {
              OR: [
                { title: { contains: escapeLike(trimmed), mode: 'insensitive' } },
                {
                  artists: {
                    some: {
                      artist: { name: { contains: escapeLike(trimmed), mode: 'insensitive' } },
                    },
                  },
                },
              ],
            },
          ],
        }
      : PUBLIC_ALBUM;
  const rows = await findAlbums(db, where, ALBUM_ORDER, slice(page));
  return toPage(rows, page);
}

export async function listPublicArtists(
  db: DbClient,
  page: Page,
  q?: string,
): Promise<ApiPaginated<ArtistDto>> {
  const trimmed = q?.trim() ?? '';
  const where: Prisma.ArtistWhereInput =
    trimmed.length > 0
      ? {
          ...PUBLISHED_ARTIST,
          name: { contains: escapeLike(trimmed), mode: 'insensitive' },
        }
      : PUBLISHED_ARTIST;
  const rows = await findArtists(db, where, [{ name: 'asc' }, { id: 'asc' }], slice(page));
  return toPage(rows, page);
}

export async function listArtistAlbums(
  db: DbClient,
  artistId: string,
  page: Page,
): Promise<ApiPaginated<AlbumDto>> {
  await requireArtist(db, artistId);
  const rows = await findAlbums(
    db,
    { ...PUBLIC_ALBUM, artists: { some: { artistId } } },
    ALBUM_ORDER,
    slice(page),
  );
  return toPage(rows, page);
}

export async function listArtistTracks(
  db: DbClient,
  artistId: string,
  page: Page,
): Promise<ApiPaginated<TrackDto>> {
  await requireArtist(db, artistId);
  const rows = await findTracks(
    db,
    { ...PUBLISHED, artists: { some: { artistId } } },
    POPULAR_TRACK_ORDER,
    slice(page),
  );
  return toPage(rows, page);
}

export async function listAlbumTracks(
  db: DbClient,
  albumId: string,
  page: Page,
): Promise<ApiPaginated<TrackDto>> {
  await requireAlbum(db, albumId);
  const rows = await findTracks(
    db,
    { ...PUBLISHED, albumId },
    [{ trackNumber: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
    slice(page),
  );
  return toPage(rows, page);
}
