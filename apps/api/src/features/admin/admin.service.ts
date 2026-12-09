import type {
  AdminTrackModerationDto,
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
import { toTrackDto, trackInclude, type Slice } from '../../repositories/catalog.repository.js';
import { toCreatorRequestDto } from '../../repositories/creator-request.repository.js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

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
    include: { ...trackInclude, owner: { select: { displayName: true } } },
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
        await tx.artist.create({
          data: { name: request.stageName, bio: request.bio, ownerUserId: request.userId },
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
  _count: { select: { tracks: true } },
} satisfies Prisma.UserSelect;

function toAdminUserDto(row: Prisma.UserGetPayload<{ select: typeof userSelect }>): AdminUserDto {
  return {
    id: row.id,
    displayName: row.displayName,
    avatarUrl: row.avatarUrl,
    role: row.role,
    createdAt: row.createdAt.toISOString(),
    trackCount: row._count.tracks,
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
      'Admins cannot remove their own Admin role',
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
    if (target.role === 'ADMIN' && role !== 'ADMIN' && admins.length <= 1) {
      throw new AppError(409, 'ADMIN_SELF_DEMOTION_FORBIDDEN', 'The last Admin cannot be demoted');
    }
    const row = await tx.user.update({ where: { id }, data: { role }, select: userSelect });
    return toAdminUserDto(row);
  });
}
