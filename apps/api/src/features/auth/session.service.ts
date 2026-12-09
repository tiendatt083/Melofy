import { createHash, createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { MELOFY_LIMITS, type UserRole } from '@melofy/shared';
import type { CookieOptions } from 'express';
import type { DbClient } from '../../db/prisma.js';
import { AppError } from '../../lib/app-error.js';
import {
  findSessionByTokenHash,
  insertSession,
  revokeSession,
} from '../../repositories/session.repository.js';

export const SESSION_COOKIE = MELOFY_LIMITS.SESSION_COOKIE_NAME;
export const SESSION_TTL_MS = MELOFY_LIMITS.SESSION_TTL_DAYS * 24 * 60 * 60 * 1000;
// 32 random bytes in base64url = 43 chars. Anything else is rejected before touching the DB.
const TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

export interface SessionContext {
  sessionId: string;
  userId: string;
  csrfToken: string;
  lastAuthenticatedAt: Date;
  /** Read from `users.role` on every request, so promotions/demotions apply immediately. */
  role: UserRole;
}

export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/**
 * CSRF token bound to the session: HMAC keyed by the raw session token, which only the
 * server sees (HttpOnly cookie) and the DB never stores. It rotates with the session and
 * needs no extra secret or column. Leaking it does not reveal the session token.
 */
export function deriveCsrfToken(token: string): string {
  return createHmac('sha256', token).update('melofy-csrf-v1').digest('base64url');
}

export function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  return left.length === right.length && timingSafeEqual(left, right);
}

/** Host-only (no Domain), `Secure` only in production where the site is HTTPS. */
export function sessionCookieOptions(production: boolean): CookieOptions {
  return { httpOnly: true, sameSite: 'lax', secure: production, path: '/' };
}

export async function createSession(
  db: DbClient,
  userId: string,
  now = new Date(),
): Promise<{ token: string; context: SessionContext }> {
  const token = randomBytes(32).toString('base64url');
  const session = await insertSession(db, {
    userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(now.getTime() + SESSION_TTL_MS),
    lastAuthenticatedAt: now,
  });
  return {
    token,
    context: {
      sessionId: session.id,
      userId,
      csrfToken: deriveCsrfToken(token),
      lastAuthenticatedAt: session.lastAuthenticatedAt,
      role: session.role,
    },
  };
}

export async function resolveSession(
  db: DbClient,
  token: string | undefined,
  now = new Date(),
): Promise<SessionContext> {
  if (!token || !TOKEN_PATTERN.test(token)) throw unauthorized();
  const session = await findSessionByTokenHash(db, hashToken(token));
  if (!session || session.revokedAt) throw unauthorized();
  if (session.expiresAt <= now) {
    throw new AppError(401, 'SESSION_EXPIRED', 'Session expired');
  }
  return {
    sessionId: session.id,
    userId: session.userId,
    csrfToken: deriveCsrfToken(token),
    lastAuthenticatedAt: session.lastAuthenticatedAt,
    role: session.role,
  };
}

/** Revokes the session a raw cookie token points at, if any (login rotation). */
export async function revokeSessionToken(db: DbClient, token: string | undefined): Promise<void> {
  if (token && TOKEN_PATTERN.test(token)) {
    await revokeSession(db, { tokenHash: hashToken(token) });
  }
}

export function unauthorized(): AppError {
  return new AppError(401, 'UNAUTHORIZED', 'Authentication required');
}
