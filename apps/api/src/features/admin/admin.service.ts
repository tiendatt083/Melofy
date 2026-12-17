import type {
  AdminAlbumDetailDto,
  AdminAlbumSummaryDto,
  AdminArtistDetailDto,
  AdminArtistSummaryDto,
  AdminTrackModerationDto,
  AdminUserDetailDto,
  AdminUserDto,
  CreatorRequestDto,
  CreatorRequestStatus,
  TrackDto,
  TrackStatus,
  UserRole,
} from '@melofy/shared';
import type { Database, DbClient } from '../../db/prisma.js';
import type { Prisma } from '../../generated/prisma/client.js';
import { AppError } from '../../lib/app-error.js';
import {
  albumInclude,
  artistInclude,
  toAlbumDto,
  toArtistDto,
  toTrackDto,
  trackInclude,
  type Slice,
} from '../../repositories/catalog.repository.js';
import { toCreatorRequestDto } from '../../repositories/creator-request.repository.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const albumNotFound = () => new AppError(404, 'ALBUM_NOT_FOUND', 'Album not found');
const artistNotFound = () => new AppError(404, 'ARTIST_NOT_FOUND', 'Artist not found');
const trackNotFound = () => new AppError(404, 'TRACK_NOT_FOUND', 'Track not found');
const userNotFound = () => new AppError(404, 'USER_NOT_FOUND', 'User not found');

// ---------- Tracks ----------

export async function listTracks(
  db: DbClient,
  filter: { status?: TrackStatus; q?: string },
  slice: Slice,
): Promise<AdminTrackModerationDto[]> {
  const where: Prisma.TrackWhereInput = {
    ...(filter.status ? { status: filter.status } : {}),
    ...(filter.q ? { title: { contains: filter.q, mode: 'insensitive' } } : {}),
  };
  const rows = await db.track.findMany({
    where,
    include: { ...trackInclude, owner: { select: { displayName: true, avatarUrl: true } } },
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    ...slice,
  });
  return rows.map((row) => ({
    ...toTrackDto(row),
    ownerDisplayName: row.owner?.displayName ?? null,
  }));
}

/** HIDDEN keeps the row (and its play history) but drops it from every public read. */
export async function setVisibility(
  db: Database,
  id: string,
  status: TrackStatus,
): Promise<TrackDto> {
  const { count } = await db.track.updateMany({ where: { id }, data: { status } });
  if (count === 0) throw trackNotFound();
  return toTrackDto(await db.track.findUniqueOrThrow({ where: { id }, include: trackInclude }));
}

// ---------- Artists ----------

const adminArtistInclude = {
  owner: { select: { displayName: true, avatarUrl: true } },
  _count: { select: { albums: true, tracks: true } },
} satisfies Prisma.ArtistInclude;

function toAdminArtistSummary(
  row: Prisma.ArtistGetPayload<{ include: typeof adminArtistInclude }>,
): AdminArtistSummaryDto {
  return {
    ...toArtistDto(row),
    status: row.status,
    albumCount: row._count.albums,
    trackCount: row._count.tracks,
    ownerDisplayName: row.owner?.displayName ?? null,
  };
}

export async function listArtists(
  db: DbClient,
  filter: { status?: TrackStatus; q?: string },
  slice: Slice,
): Promise<AdminArtistSummaryDto[]> {
  const where: Prisma.ArtistWhereInput = {
    ...(filter.status ? { status: filter.status } : {}),
    ...(filter.q ? { name: { contains: filter.q, mode: 'insensitive' } } : {}),
  };
  const rows = await db.artist.findMany({
    where,
    include: adminArtistInclude,
    orderBy: [{ name: 'asc' }, { id: 'asc' }],
    ...slice,
  });
  return rows.map(toAdminArtistSummary);
}

export async function getArtistDetail(db: DbClient, id: string): Promise<AdminArtistDetailDto> {
  if (!id || id.length > 64) throw artistNotFound();
  const row = await db.artist.findUnique({ where: { id }, include: adminArtistInclude });
  if (!row) throw artistNotFound();

  const [albumRows, trackRows] = await Promise.all([
    db.album.findMany({
      where: { artists: { some: { artistId: id } } },
      include: {
        ...albumInclude,
        _count: { select: { tracks: true } },
      },
      orderBy: [
        { releaseDate: { sort: 'desc', nulls: 'last' } },
        { createdAt: 'desc' },
        { id: 'asc' },
      ],
    }),
    db.track.findMany({
      where: { artists: { some: { artistId: id } } },
      include: trackInclude,
      orderBy: [{ albumId: 'asc' }, { trackNumber: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
    }),
  ]);

  return {
    artist: toAdminArtistSummary(row),
    albums: albumRows.map(toAlbumDto),
    tracks: trackRows.map(toTrackDto),
  };
}

/**
 * Sets visibility on an Artist and cascades `status` to all tracks credited to that Artist so
 * hiding an artist removes both their artist card and tracks from public discovery & charts.
 */
export async function setArtistVisibility(
  db: Database,
  id: string,
  status: TrackStatus,
): Promise<AdminArtistSummaryDto> {
  if (!id || id.length > 64) throw artistNotFound();
  return db.$transaction(async (tx) => {
    const { count } = await tx.artist.updateMany({ where: { id }, data: { status } });
    if (count === 0) throw artistNotFound();
    await tx.track.updateMany({
      where: { artists: { some: { artistId: id } } },
      data: { status },
    });
    const updated = await tx.artist.findUniqueOrThrow({
      where: { id },
      include: adminArtistInclude,
    });
    return toAdminArtistSummary(updated);
  });
}

// ---------- Albums ----------

const adminAlbumInclude = {
  artists: {
    orderBy: { position: 'asc' },
    select: { artist: { select: { id: true, name: true, coverUrl: true } } },
  },
  owner: { select: { displayName: true, avatarUrl: true } },
  _count: { select: { tracks: true } },
} satisfies Prisma.AlbumInclude;

function toAdminAlbumSummary(
  row: Prisma.AlbumGetPayload<{ include: typeof adminAlbumInclude }>,
): AdminAlbumSummaryDto {
  return {
    ...toAlbumDto(row),
    status: row.status,
    ownerDisplayName: row.owner?.displayName ?? null,
  };
}

export async function listAlbums(
  db: DbClient,
  filter: { status?: TrackStatus; q?: string },
  slice: Slice,
): Promise<AdminAlbumSummaryDto[]> {
  const where: Prisma.AlbumWhereInput = {
    ...(filter.status ? { status: filter.status } : {}),
    ...(filter.q
      ? {
          OR: [
            { title: { contains: filter.q, mode: 'insensitive' } },
            {
              artists: { some: { artist: { name: { contains: filter.q, mode: 'insensitive' } } } },
            },
          ],
        }
      : {}),
  };
  const rows = await db.album.findMany({
    where,
    include: adminAlbumInclude,
    orderBy: [{ createdAt: 'desc' }, { title: 'asc' }, { id: 'asc' }],
    ...slice,
  });
  return rows.map(toAdminAlbumSummary);
}

export async function getAlbumDetail(db: DbClient, id: string): Promise<AdminAlbumDetailDto> {
  if (!id || id.length > 64) throw albumNotFound();
  const row = await db.album.findUnique({ where: { id }, include: adminAlbumInclude });
  if (!row) throw albumNotFound();

  const trackRows = await db.track.findMany({
    where: { albumId: id },
    include: trackInclude,
    orderBy: [{ trackNumber: 'asc' }, { createdAt: 'desc' }, { id: 'asc' }],
  });

  return {
    album: toAdminAlbumSummary(row),
    tracks: trackRows.map(toTrackDto),
  };
}

/**
 * Sets visibility on an Album and cascades `status` to all tracks in that Album so hiding an
 * album removes both the album and its tracks from public discovery & charts.
 */
export async function setAlbumVisibility(
  db: Database,
  id: string,
  status: TrackStatus,
): Promise<AdminAlbumSummaryDto> {
  if (!id || id.length > 64) throw albumNotFound();
  return db.$transaction(async (tx) => {
    const { count } = await tx.album.updateMany({ where: { id }, data: { status } });
    if (count === 0) throw albumNotFound();
    await tx.track.updateMany({ where: { albumId: id }, data: { status } });
    const updated = await tx.album.findUniqueOrThrow({
      where: { id },
      include: adminAlbumInclude,
    });
    return toAdminAlbumSummary(updated);
  });
}

// ---------- Creator requests ----------

export async function listCreatorRequests(
  db: DbClient,
  status: CreatorRequestStatus,
  slice: Slice,
): Promise<CreatorRequestDto[]> {
  const rows = await db.creatorRequest.findMany({
    where: { status },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    ...slice,
  });
  return rows.map(toCreatorRequestDto);
}

/**
 * Claims the request with a conditional update (`status = PENDING`), so two Admins reviewing at
 * once resolve it exactly once; the loser gets 409. Approval promotes USER -> CREATOR and seeds
 * an Artist profile from the stage name when the user has none, in the same transaction.
 */
export async function reviewCreatorRequest(
  db: Database,
  adminId: string,
  id: string,
  decision: 'APPROVED' | 'REJECTED',
  reviewNote: string | null | undefined,
): Promise<CreatorRequestDto> {
  if (!UUID.test(id)) {
    throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Creator request not found');
  }
  return db.$transaction(async (tx) => {
    const { count } = await tx.creatorRequest.updateMany({
      where: { id, status: 'PENDING' },
      data: {
        status: decision,
        reviewedByUserId: adminId,
        reviewNote: reviewNote ?? null,
        reviewedAt: new Date(),
      },
    });
    const request = await tx.creatorRequest.findUnique({ where: { id } });
    if (!request) {
      throw new AppError(404, 'RESOURCE_NOT_FOUND', 'Creator request not found');
    }
    if (count === 0) {
      throw new AppError(409, 'CREATOR_REQUEST_RESOLVED', 'Creator request was already reviewed');
    }
    if (decision === 'APPROVED') {
      await tx.user.updateMany({
        where: { id: request.userId, role: 'USER' },
        data: { role: 'CREATOR' },
      });
      const hasArtist = await tx.artist.count({ where: { ownerUserId: request.userId } });
      if (hasArtist === 0) {
        const applicant = await tx.user.findUnique({
          where: { id: request.userId },
          select: { avatarUrl: true },
        });
        await tx.artist.create({
          data: {
            name: request.stageName,
            bio: request.bio,
            coverUrl: applicant?.avatarUrl ?? null,
            ownerUserId: request.userId,
          },
        });
      }
    }
    return toCreatorRequestDto(request);
  });
}

// ---------- Users ----------

const userSelect = {
  id: true,
  displayName: true,
  avatarUrl: true,
  role: true,
  createdAt: true,
  artists: {
    select: { name: true },
    orderBy: { createdAt: 'asc' },
    take: 1,
  },
  _count: { select: { tracks: true, albums: true } },
} satisfies Prisma.UserSelect;

function toAdminUserDto(row: Prisma.UserGetPayload<{ select: typeof userSelect }>): AdminUserDto {
  return {
    id: row.id,
    displayName: row.displayName,
    artistName: row.artists[0]?.name ?? null,
    avatarUrl: row.avatarUrl,
    role: row.role,
    createdAt: row.createdAt.toISOString(),
    trackCount: row._count.tracks,
    albumCount: row._count.albums,
  };
}

export async function listUsers(db: DbClient, slice: Slice): Promise<AdminUserDto[]> {
  const rows = await db.user.findMany({
    select: userSelect,
    orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
    ...slice,
  });
  return rows.map(toAdminUserDto);
}

export async function getUserDetail(db: DbClient, id: string): Promise<AdminUserDetailDto> {
  if (!UUID.test(id)) throw userNotFound();
  const [userRow, activityCounts, artistRows, albumRows, trackRows, latestRequestRow] =
    await Promise.all([
      db.user.findUnique({ where: { id }, select: userSelect }),
      db.user.findUnique({
        where: { id },
        select: {
          _count: { select: { playlists: true, likedTracks: true, followedArtists: true } },
        },
      }),
      db.artist.findMany({
        where: { ownerUserId: id },
        include: artistInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
      db.album.findMany({
        where: { ownerUserId: id },
        include: albumInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
      db.track.findMany({
        where: { ownerUserId: id },
        include: trackInclude,
        orderBy: [{ createdAt: 'desc' }, { id: 'asc' }],
      }),
      db.creatorRequest.findFirst({
        where: { userId: id },
        orderBy: [{ createdAt: 'desc' }],
      }),
    ]);

  if (!userRow || !activityCounts) throw userNotFound();

  return {
    user: toAdminUserDto(userRow),
    artists: artistRows.map(toArtistDto),
    albums: albumRows.map(toAlbumDto),
    tracks: trackRows.map(toTrackDto),
    playlistCount: activityCounts._count.playlists,
    likedTrackCount: activityCounts._count.likedTracks,
    followingCount: activityCounts._count.followedArtists,
    latestCreatorRequest: latestRequestRow ? toCreatorRequestDto(latestRequestRow) : null,
  };
}

/**
 * Admin rows are locked first, so concurrent role changes serialise. An Admin cannot demote
 * themself, a caller demoted meanwhile is refused, and the last Admin can never be removed.
 */
export async function setRole(
  db: Database,
  adminId: string,
  id: string,
  role: UserRole,
): Promise<AdminUserDto> {
  if (id === adminId && role !== 'ADMIN') {
    throw new AppError(
      409,
      'ADMIN_SELF_DEMOTION_FORBIDDEN',
      'Admin accounts cannot have their role changed',
    );
  }
  if (!UUID.test(id)) throw userNotFound();
  return db.$transaction(async (tx) => {
    const admins = await tx.$queryRaw<{ id: string }[]>`
      SELECT id FROM users WHERE role = 'ADMIN' ORDER BY id FOR UPDATE`;
    if (!admins.some((admin) => admin.id === adminId)) {
      throw new AppError(403, 'FORBIDDEN', 'Admin role required');
    }
    const target = await tx.user.findUnique({ where: { id }, select: { role: true } });
    if (!target) throw userNotFound();
    if (target.role === 'ADMIN' && role !== 'ADMIN') {
      throw new AppError(
        409,
        'ADMIN_SELF_DEMOTION_FORBIDDEN',
        'Admin accounts cannot have their role changed',
      );
    }
    if (target.role !== 'ADMIN' && role === 'ADMIN') {
      throw new AppError(403, 'FORBIDDEN', 'Promoting users to ADMIN is disabled');
    }
    const row = await tx.user.update({ where: { id }, data: { role }, select: userSelect });
    return toAdminUserDto(row);
  });
}
