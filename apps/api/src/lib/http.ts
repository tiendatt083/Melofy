import type { ApiPaginated, ApiSuccess } from '@melofy/shared';
import { MELOFY_LIMITS } from '@melofy/shared';
import type { RequestHandler } from 'express';
import { z } from 'zod';

export function ok<T>(data: T): ApiSuccess<T> {
  return { success: true, data };
}

const MAX_OFFSET = 10_000;

/** `limit`/`offset` query parameters (strings in the URL, coerced and bounded). */
export function paginationSchema(
  maxLimit: number = MELOFY_LIMITS.PAGINATION_MAX_LIMIT,
  defaultLimit: number = MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT,
) {
  return z.object({
    limit: z.coerce.number().int().min(1).max(maxLimit).default(defaultLimit),
    offset: z.coerce.number().int().min(0).max(MAX_OFFSET).default(0),
  });
}

export interface Page {
  limit: number;
  offset: number;
}

/** Callers fetch `limit + 1` rows; the extra row only signals `hasMore`. */
export function toPage<T>(rows: T[], { limit, offset }: Page): ApiPaginated<T> {
  return {
    success: true,
    data: rows.slice(0, limit),
    pagination: { limit, offset, hasMore: rows.length > limit },
  };
}

export const noStore: RequestHandler = (_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
};
