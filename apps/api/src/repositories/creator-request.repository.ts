import type { CreatorRequestDto } from '@melofy/shared';
import type { DbClient } from '../db/prisma.js';
import type { Prisma } from '../generated/prisma/client.js';

type CreatorRequestRow = Prisma.CreatorRequestGetPayload<object>;

export function toCreatorRequestDto(row: CreatorRequestRow): CreatorRequestDto {
  return {
    id: row.id,
    userId: row.userId,
    stageName: row.stageName,
    bio: row.bio,
    portfolioUrl: row.portfolioUrl,
    status: row.status,
    reviewedBy: row.reviewedByUserId,
    reviewNote: row.reviewNote,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export async function findLatestCreatorRequest(
  db: DbClient,
  userId: string,
): Promise<CreatorRequestDto | null> {
  const row = await db.creatorRequest.findFirst({
    where: { userId },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
  return row ? toCreatorRequestDto(row) : null;
}
