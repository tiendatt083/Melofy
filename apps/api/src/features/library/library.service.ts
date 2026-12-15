import type { ApiPaginated, ArtistFollowStateDto, FollowedArtistEntryDto } from '@melofy/shared';
import type { Database, DbClient } from '../../db/prisma.js';
import { AppError } from '../../lib/app-error.js';
import { toPage, type Page } from '../../lib/http.js';
import {
  PUBLISHED_ARTIST,
  artistInclude,
  toArtistDto,
} from '../../repositories/catalog.repository.js';

const MAX_ARTIST_ID = 64;

function isValidArtistId(artistId: string): boolean {
  return artistId.length > 0 && artistId.length <= MAX_ARTIST_ID;
}

export async function listFollowedArtists(
  db: DbClient,
  userId: string,
  page: Page,
): Promise<ApiPaginated<FollowedArtistEntryDto>> {
  const rows = await db.artistFollow.findMany({
    where: { userId, artist: PUBLISHED_ARTIST },
    include: { artist: { include: artistInclude } },
    orderBy: [{ followedAt: 'desc' }, { id: 'desc' }],
    take: page.limit + 1,
    skip: page.offset,
  });

  const entries = rows.map((row): FollowedArtistEntryDto => ({
    id: row.id,
    followedAt: row.followedAt.toISOString(),
    artist: toArtistDto(row.artist),
  }));

  return toPage(entries, page);
}

export async function getArtistFollowState(
  db: DbClient,
  userId: string,
  artistId: string,
): Promise<ArtistFollowStateDto> {
  if (!isValidArtistId(artistId)) {
    return { following: false, artistId, followerCount: 0, followedAt: null };
  }

  const [artist, follow] = await Promise.all([
    db.artist.findFirst({
      where: { id: artistId, ...PUBLISHED_ARTIST },
      select: { _count: { select: { followers: true } } },
    }),
    db.artistFollow.findUnique({
      where: { userId_artistId: { userId, artistId } },
      select: { followedAt: true },
    }),
  ]);

  if (!artist) {
    return { following: false, artistId, followerCount: 0, followedAt: null };
  }

  return {
    following: Boolean(follow),
    artistId,
    followerCount: artist._count.followers,
    followedAt: follow ? follow.followedAt.toISOString() : null,
  };
}

export async function followArtist(
  db: Database,
  userId: string,
  artistId: string,
): Promise<ArtistFollowStateDto> {
  return db.$transaction(async (tx) => {
    const artist = isValidArtistId(artistId)
      ? await tx.artist.findFirst({
          where: { id: artistId, ...PUBLISHED_ARTIST },
          select: { id: true, ownerUserId: true },
        })
      : null;

    if (!artist) {
      throw new AppError(422, 'INVALID_ARTIST', 'Unknown or unavailable artist identifier');
    }

    if (artist.ownerUserId && artist.ownerUserId === userId) {
      throw new AppError(409, 'SELF_FOLLOW_FORBIDDEN', 'You cannot follow your own artist profile');
    }

    // Idempotent under concurrency: ON CONFLICT DO NOTHING, then read row + updated count.
    await tx.artistFollow.createMany({ data: [{ userId, artistId }], skipDuplicates: true });
    const [row, followerCount] = await Promise.all([
      tx.artistFollow.findUniqueOrThrow({ where: { userId_artistId: { userId, artistId } } }),
      tx.artistFollow.count({ where: { artistId } }),
    ]);

    return {
      following: true,
      artistId,
      followerCount,
      followedAt: row.followedAt.toISOString(),
    };
  });
}

export async function unfollowArtist(
  db: Database,
  userId: string,
  artistId: string,
): Promise<ArtistFollowStateDto> {
  return db.$transaction(async (tx) => {
    await tx.artistFollow.deleteMany({ where: { userId, artistId } });
    const followerCount = isValidArtistId(artistId)
      ? await tx.artistFollow.count({ where: { artistId } })
      : 0;

    return {
      following: false,
      artistId,
      followerCount,
      followedAt: null,
    };
  });
}
