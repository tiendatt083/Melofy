import { CreatorRequestCreateSchema, type CreatorRequestDto } from '@melofy/shared';
import { type RequestHandler, Router } from 'express';
import { isUniqueViolation } from '../../db/errors.js';
import type { Database } from '../../db/prisma.js';
import { AppError } from '../../lib/app-error.js';
import type { FeatureDeps } from '../../lib/deps.js';
import { noStore, ok } from '../../lib/http.js';
import { createGuards, requireDb, sessionOf } from '../../middleware/auth.js';
import {
  findLatestCreatorRequest,
  toCreatorRequestDto,
} from '../../repositories/creator-request.repository.js';
import type { SessionContext } from '../auth/session.service.js';

const PENDING_INDEX = 'creator_requests_one_pending_per_user';

function requestExists(): AppError {
  return new AppError(409, 'CREATOR_REQUEST_EXISTS', 'A Creator request is already pending');
}

async function submitRequest(
  db: Database,
  session: SessionContext,
  input: { stageName: string; bio: string; portfolioUrl?: string | null },
): Promise<CreatorRequestDto> {
  // Role is re-read inside the transaction: the session snapshot could predate a promotion.
  try {
    return await db.$transaction(async (tx) => {
      const user = await tx.user.findUniqueOrThrow({
        where: { id: session.userId },
        select: { role: true },
      });
      if (user.role !== 'USER') {
        throw new AppError(409, 'CREATOR_REQUEST_RESOLVED', 'Account already has Creator access');
      }
      const row = await tx.creatorRequest.create({
        data: {
          userId: session.userId,
          stageName: input.stageName,
          bio: input.bio,
          portfolioUrl: input.portfolioUrl ?? null,
        },
      });
      return toCreatorRequestDto(row);
    });
  } catch (error) {
    // The partial unique index is the race-proof "one PENDING per user" rule.
    if (isUniqueViolation(error, PENDING_INDEX) || isUniqueViolation(error)) throw requestExists();
    throw error;
  }
}

/** Mounted at `/api/v1/creator-requests`. Any signed-in user. */
export function createCreatorRequestsRouter({ config, db }: FeatureDeps): Router {
  const router = Router();
  const guard = createGuards(config, db);

  const create: RequestHandler = async (req, res) => {
    const input = CreatorRequestCreateSchema.parse(req.body ?? {});
    res.status(201).json(ok(await submitRequest(requireDb(db), sessionOf(res), input)));
  };
  const mine: RequestHandler = async (_req, res) => {
    res.json(ok(await findLatestCreatorRequest(requireDb(db), sessionOf(res).userId)));
  };

  router.use(noStore);
  router.post('/', guard.session, guard.csrf, create);
  router.get('/me', guard.session, mine);
  return router;
}
