import type { ApiSuccess } from '@melofy/shared';
import type { RequestHandler } from 'express';
import { z } from 'zod';
import { MELOFY_LIMITS } from '@melofy/shared';
import { type AppConfig, googleOAuthConfig } from '../../config/env.js';
import { mapDatabaseError } from '../../db/errors.js';
import type { Database } from '../../db/prisma.js';
import { AppError } from '../../lib/app-error.js';
import type { Logger } from '../../lib/logger.js';
import { databaseUnavailable, readCookie, sessionOf } from '../../middleware/auth.js';
import { buildAuthMe, devDemoLogin, getAuthProviders, logout } from './auth.service.js';
import type { GoogleOidcClient } from './google.client.js';
import {
  completeGoogleLogin,
  OAuthFlowError,
  type OAuthResultCode,
  startGoogleLogin,
} from './google.service.js';
import { SESSION_COOKIE, SESSION_TTL_MS, sessionCookieOptions } from './session.service.js';

/** Browser binding for one Google login; scoped to the start + callback paths only. */
export const OAUTH_BINDING_COOKIE = 'melofy_oauth';
const OAUTH_BINDING_PATH = '/api/v1/auth/google';

export interface AuthControllerDeps {
  googleClient: GoogleOidcClient;
  logger: Logger;
}

function resultUrl(appUrl: string, params: Record<string, string>): string {
  const url = new URL('/auth/result', appUrl);
  url.search = new URLSearchParams(params).toString();
  return url.toString();
}

function oauthResultCode(error: unknown): OAuthResultCode | null {
  if (error instanceof OAuthFlowError) return error.code;
  const mapped = error instanceof AppError ? error : mapDatabaseError(error);
  return mapped?.status === 503 ? 'SERVICE_UNAVAILABLE' : null;
}

const devDemoBodySchema = z.strictObject({
  userSlot: z.enum(['primary', 'secondary', 'user', 'creator', 'admin']).default('primary'),
});

function ok<T>(data: T): ApiSuccess<T> {
  return { success: true, data };
}

export function createAuthController(
  config: AppConfig,
  db: Database | null,
  deps: AuthControllerDeps,
) {
  const cookieOptions = sessionCookieOptions(config.NODE_ENV === 'production');
  const bindingCookieOptions = { ...cookieOptions, path: OAUTH_BINDING_PATH };
  const google = googleOAuthConfig(config);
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

  /** `GET /auth/google`: browser navigation, so success is a 302 to Google. */
  const googleStart: RequestHandler = async (req, res) => {
    if (!google) throw new AppError(503, 'FEATURE_DISABLED', 'Google sign-in is disabled');
    const { authorizationUrl, binding } = await startGoogleLogin(
      requireDb(),
      google,
      req.query.returnTo,
    );
    res.cookie(OAUTH_BINDING_COOKIE, binding, {
      ...bindingCookieOptions,
      maxAge: MELOFY_LIMITS.OAUTH_TRANSACTION_TTL_MS,
    });
    res.redirect(302, authorizationUrl);
  };

  /**
   * `GET /auth/google/callback`: always ends in a 302 to the web `/auth/result` page,
   * never with a token in the URL. The binding cookie is single-use and always cleared.
   */
  const googleCallback: RequestHandler = async (req, res) => {
    const cookies = req.headers.cookie;
    res.clearCookie(OAUTH_BINDING_COOKIE, bindingCookieOptions);
    try {
      if (!google) throw new OAuthFlowError('FEATURE_DISABLED', 'provider disabled');
      const result = await completeGoogleLogin(requireDb(), google, deps.googleClient, {
        code: req.query.code,
        state: req.query.state,
        error: req.query.error,
        binding: readCookie(cookies, OAUTH_BINDING_COOKIE),
        previousSessionToken: readCookie(cookies, SESSION_COOKIE),
      });
      res.cookie(SESSION_COOKIE, result.token, { ...cookieOptions, maxAge: SESSION_TTL_MS });
      res.redirect(
        302,
        resultUrl(config.APP_URL, { status: 'success', returnTo: result.returnTo }),
      );
    } catch (error) {
      const code = oauthResultCode(error) ?? 'AUTH_ERROR';
      const requestId = res.locals.requestId;
      if (error instanceof OAuthFlowError) {
        deps.logger.info('auth.google.rejected', { requestId, code, reason: error.reason });
      } else {
        // Name only: driver/provider messages are never logged in case they echo request data.
        deps.logger.error('auth.google.failed', { requestId, code, error: (error as Error).name });
      }
      res.redirect(302, resultUrl(config.APP_URL, { status: 'error', code }));
    }
  };

  return { providers, me, devDemo, signOut, googleStart, googleCallback };
}
