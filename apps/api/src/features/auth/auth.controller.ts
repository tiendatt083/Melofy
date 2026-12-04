import type { ApiSuccess } from '@melofy/shared';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import type { AppConfig } from '../../config/env.js';
import type { Database } from '../../db/prisma.js';
import { databaseUnavailable, readCookie, sessionOf } from '../../middleware/auth.js';
import { buildAuthMe, devDemoLogin, getAuthProviders, logout } from './auth.service.js';
import { SESSION_COOKIE, SESSION_TTL_MS, sessionCookieOptions } from './session.service.js';

const devDemoBodySchema = z.strictObject({
  userSlot: z.enum(['primary', 'secondary']).default('primary'),
});

function ok<T>(data: T): ApiSuccess<T> {
  return { success: true, data };
}

export function createAuthController(config: AppConfig, db: Database | null) {
  const cookieOptions = sessionCookieOptions(config.NODE_ENV === 'production');
  const requireDb = (): Database => {
    if (!db) throw databaseUnavailable();
    return db;
  };

  const providers: RequestHandler = (_req, res) => {
    res.json(ok(getAuthProviders(config)));
  };

  const me: RequestHandler = async (_req, res) => {
    res.json(ok(await buildAuthMe(requireDb(), sessionOf(res))));
  };

  const devDemo: RequestHandler = async (req, res) => {
    const { userSlot } = devDemoBodySchema.parse(req.body ?? {});
    const previousToken = readCookie(req.headers.cookie, SESSION_COOKIE);
    const result = await devDemoLogin(requireDb(), userSlot, previousToken);
    res.cookie(SESSION_COOKIE, result.token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
    res.json(ok(result.me));
  };

  const signOut: RequestHandler = async (_req, res) => {
    await logout(requireDb(), sessionOf(res));
    res.clearCookie(SESSION_COOKIE, cookieOptions);
    res.status(204).end();
  };

  return { providers, me, devDemo, signOut };
}
