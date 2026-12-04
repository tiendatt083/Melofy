import type { ErrorCode } from '@melofy/shared';
import { AppError } from '../lib/app-error.js';

/**
 * Returns the row only if it exists AND belongs to `userId`. A foreign row is reported exactly
 * like a missing one (404) so ownership never leaks existence. Prefer filtering by `userId`
 * in the query itself; this is the second line of defense for rows loaded by id.
 */
export function requireOwned<T extends { userId: string }>(
  row: T | null | undefined,
  userId: string,
  notFoundCode: ErrorCode = 'RESOURCE_NOT_FOUND',
): T {
  if (!row || row.userId !== userId) {
    throw new AppError(404, notFoundCode, 'Resource not found');
  }
  return row;
}
