import { MELOFY_LIMITS } from '@melofy/shared';
import type { Request, RequestHandler } from 'express';
import type { Database } from '../db/prisma.js';
import {
  resolveSession,
  safeEqual,
  SESSION_COOKIE,
  type SessionContext,
  sessionCookieOptions,
} from '../features/auth/session.service.js';
import { AppError } from '../lib/app-error.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Express type augmentation
  namespace Express {
    interface Locals {
      auth?: SessionContext;
    }
  }
}

export function readCookie(header: string | undefined, name: string): string | undefined {
  for (const part of header?.split(';') ?? []) {
    const separator = part.indexOf('=');
    if (separator > 0 && part.slice(0, separator).trim() === name) {
      return part.slice(separator + 1).trim();
    }
  }
  return undefined;
}

export function databaseUnavailable(): AppError {
  return new AppError(503, 'SERVICE_UNAVAILABLE', 'Database is unavailable');
}

/** Loads the session from `melofy_sid` into `res.locals.auth`, or answers 401 and clears the cookie. */
export function requireSession(db: Database | null, production: boolean): RequestHandler {
  return async (req, res, next) => {
    if (!db) throw databaseUnavailable();
    const token = readCookie(req.headers.cookie, SESSION_COOKIE);
    try {
      res.locals.auth = await resolveSession(db, token);
    } catch (error) {
      if (token !== undefined && error instanceof AppError && error.status === 401) {
        res.clearCookie(SESSION_COOKIE, sessionCookieOptions(production));
      }
      throw error;
    }
    next();
  };
}

export function sessionOf(res: { locals: Express.Locals }): SessionContext {
  if (!res.locals.auth) throw new Error('requireSession must run before this handler');
  return res.locals.auth;
}

function requestOrigin(req: Request): string | undefined {
  const origin = req.get('origin');
  if (origin) return origin;
  const referer = req.get('referer');
  if (!referer) return undefined;
  try {
    return new URL(referer).origin;
  } catch {
    return undefined;
  }
}

function hasBody(req: Request): boolean {
  return (
    req.headers['transfer-encoding'] !== undefined || Number(req.headers['content-length'] ?? 0) > 0
  );
}

/**
 * For authenticated mutations, after `requireSession`: Origin (or Referer) must be APP_URL,
 * `X-CSRF-Token` must match the session, and any body must be JSON.
 */
export function requireCsrf(appUrl: string): RequestHandler {
  const allowedOrigin = new URL(appUrl).origin;
  return (req, res, next) => {
    if (requestOrigin(req) !== allowedOrigin) {
      throw new AppError(403, 'ORIGIN_FORBIDDEN', 'Request origin is not allowed');
    }
    const token = req.get(MELOFY_LIMITS.CSRF_HEADER);
    if (!token || !safeEqual(token, sessionOf(res).csrfToken)) {
      throw new AppError(403, 'CSRF_INVALID', 'CSRF token is missing or invalid');
    }
    if (hasBody(req) && !req.is('application/json')) {
      throw new AppError(403, 'CSRF_INVALID', 'Request body must be application/json');
    }
    next();
  };
}
