import { type AuthMeDto, type AuthProvidersDto, MELOFY_LIMITS } from '@melofy/shared';
import { type AppConfig, googleOAuthConfig } from '../../config/env.js';
import type { Database, DbClient } from '../../db/prisma.js';
import { DEV_DEMO_USERS } from '../../lib/dev-identity.js';
import { revokeSession } from '../../repositories/session.repository.js';
import { ensureUser, findUserById, findUserProviders } from '../../repositories/user.repository.js';
import {
  createSession,
  revokeSessionToken,
  type SessionContext,
  unauthorized,
} from './session.service.js';

export type DevDemoSlot = keyof typeof DEV_DEMO_USERS;

/** Defense in depth: config validation already rejects DEV_DEMO_AUTH in production. */
export function isDevDemoAuthEnabled(config: AppConfig): boolean {
  return config.DEV_DEMO_AUTH && config.NODE_ENV !== 'production';
}

export function getAuthProviders(config: AppConfig): AuthProvidersDto {
  return {
    googleEnabled: googleOAuthConfig(config) !== null,
    devDemoAuthEnabled: isDevDemoAuthEnabled(config),
  };
}

export async function buildAuthMe(
  db: DbClient,
  session: SessionContext,
  now = new Date(),
): Promise<AuthMeDto> {
  const [user, providers] = await Promise.all([
    findUserById(db, session.userId),
    findUserProviders(db, session.userId),
  ]);
  if (!user) throw unauthorized();
  const sinceAuth = now.getTime() - session.lastAuthenticatedAt.getTime();
  return {
    id: user.id,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    // ponytail: contract v2.0.0 fields; `users.role` and `creator_requests` arrive with B09B,
    // until then every signed-in user is a plain USER with no Creator request.
    role: 'USER',
    creatorRequestStatus: null,
    providers,
    connected: { google: providers.includes('GOOGLE') },
    preferences: { theme: user.theme },
    csrfToken: session.csrfToken,
    lastAuthenticatedAt: session.lastAuthenticatedAt.toISOString(),
    reauthRequiredForDelete: sinceAuth > MELOFY_LIMITS.REAUTH_WINDOW_MS,
  };
}

/** Signs in a fixed local identity; any session the browser already had is revoked (rotation). */
export async function devDemoLogin(
  db: Database,
  slot: DevDemoSlot,
  previousToken: string | undefined,
): Promise<{ token: string; me: AuthMeDto }> {
  const identity = DEV_DEMO_USERS[slot];
  await ensureUser(db, identity);
  await revokeSessionToken(db, previousToken);
  const { token, context } = await createSession(db, identity.id);
  return { token, me: await buildAuthMe(db, context) };
}

export async function logout(db: DbClient, session: SessionContext): Promise<void> {
  await revokeSession(db, { id: session.sessionId });
}
