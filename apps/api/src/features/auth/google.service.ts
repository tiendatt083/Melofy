import { createCipheriv, createDecipheriv, createHash, hkdfSync, randomBytes } from 'node:crypto';
import { MELOFY_LIMITS, sanitizeReturnTo } from '@melofy/shared';
import { jwtVerify } from 'jose';
import { z } from 'zod';
import type { GoogleOAuthConfig } from '../../config/env.js';
import type { Database } from '../../db/prisma.js';
import {
  consumeGoogleLoginTransaction,
  findOrCreateGoogleUser,
  insertGoogleLoginTransaction,
  promoteToAdmin,
} from '../../repositories/oauth.repository.js';
import { GOOGLE_AUTHORIZATION_ENDPOINT, type GoogleOidcClient } from './google.client.js';
import { createSession, hashToken, revokeSessionToken, safeEqual } from './session.service.js';

/** Codes the web `/auth/result` page knows how to explain (A14 allowlist; others show a generic message). */
export type OAuthResultCode =
  | 'OAUTH_DENIED'
  | 'OAUTH_STATE_INVALID'
  | 'FEATURE_DISABLED'
  | 'SERVICE_UNAVAILABLE'
  | 'AUTH_ERROR';

export class OAuthFlowError extends Error {
  constructor(
    readonly code: OAuthResultCode,
    readonly reason: string,
  ) {
    super(reason);
    this.name = 'OAuthFlowError';
  }
}

const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];
const DEFAULT_DISPLAY_NAME = 'Melofy listener';
const MAX_DISPLAY_NAME_LENGTH = 100;
const MAX_CODE_LENGTH = 2048;
// state, PKCE verifier, nonce and browser binding: 32 random bytes in base64url (43 chars).
const RANDOM_TOKEN_PATTERN = /^[A-Za-z0-9_-]{43}$/;

const googleClaimsSchema = z.object({
  sub: z.string().min(1).max(255),
  nonce: z.string().min(1),
  name: z.string().trim().min(1).optional().catch(undefined),
  email: z.string().optional().catch(undefined),
  email_verified: z.boolean().optional().catch(undefined),
  picture: z
    .url({ protocol: /^https$/ })
    .optional()
    .catch(undefined),
});

function randomToken(): string {
  return randomBytes(32).toString('base64url');
}

function asRandomToken(value: unknown): string | null {
  return typeof value === 'string' && RANDOM_TOKEN_PATTERN.test(value) ? value : null;
}

/**
 * The PKCE verifier is stored AES-256-GCM encrypted under a key derived from the browser
 * binding cookie, which the DB only knows as a hash. A DB leak alone cannot replay a login,
 * and no extra server secret is needed.
 */
function bindingKey(binding: string): Buffer {
  return Buffer.from(hkdfSync('sha256', binding, '', 'melofy-oauth-pkce-v1', 32));
}

export function sealVerifier(verifier: string, binding: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', bindingKey(binding), iv);
  const encrypted = Buffer.concat([cipher.update(verifier, 'utf8'), cipher.final()]);
  return [iv, encrypted, cipher.getAuthTag()].map((part) => part.toString('base64url')).join('.');
}

export function openVerifier(sealed: string, binding: string): string {
  const [iv, encrypted, tag] = sealed.split('.').map((part) => Buffer.from(part, 'base64url'));
  if (!iv || !encrypted || !tag) throw new Error('Malformed sealed verifier');
  const decipher = createDecipheriv('aes-256-gcm', bindingKey(binding), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([decipher.update(encrypted), decipher.final()]).toString('utf8');
}

/** Creates a single-use login transaction and the Google authorization URL to redirect to. */
export async function startGoogleLogin(
  db: Database,
  google: GoogleOAuthConfig,
  returnTo: unknown,
  now = new Date(),
): Promise<{ authorizationUrl: string; binding: string }> {
  const state = randomToken();
  const binding = randomToken();
  const verifier = randomToken();
  const nonce = randomToken();
  await insertGoogleLoginTransaction(
    db,
    {
      stateHash: hashToken(state),
      browserBindingHash: hashToken(binding),
      codeVerifierEncrypted: sealVerifier(verifier, binding),
      nonce,
      returnTo: sanitizeReturnTo(typeof returnTo === 'string' ? returnTo : undefined),
      expiresAt: new Date(now.getTime() + MELOFY_LIMITS.OAUTH_TRANSACTION_TTL_MS),
    },
    now,
  );
  const url = new URL(GOOGLE_AUTHORIZATION_ENDPOINT);
  url.search = new URLSearchParams({
    client_id: google.clientId,
    redirect_uri: google.redirectUri,
    response_type: 'code',
    // Identity is `sub`; accounts are never merged by email. `email` is requested only to
    // match ADMIN_EMAILS and is never stored.
    scope: google.adminEmails.length > 0 ? 'openid profile email' : 'openid profile',
    state,
    nonce,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
    prompt: 'select_account',
  }).toString();
  return { authorizationUrl: url.toString(), binding };
}

async function verifiedProfile(
  client: GoogleOidcClient,
  google: GoogleOAuthConfig,
  input: { code: string; codeVerifier: string; nonce: string },
): Promise<{ sub: string; displayName: string; avatarUrl: string | null; isAdmin: boolean }> {
  let idToken: string;
  try {
    idToken = await client.exchangeCode({ ...input, config: google });
  } catch (error) {
    throw new OAuthFlowError('AUTH_ERROR', `token exchange: ${(error as Error).message}`);
  }
  let claims: z.infer<typeof googleClaimsSchema>;
  try {
    // Verifies signature, issuer, audience, exp/nbf/iat; algorithm pinned to Google's RS256.
    const { payload } = await jwtVerify(idToken, client.keys, {
      issuer: GOOGLE_ISSUERS,
      audience: google.clientId,
      algorithms: ['RS256'],
    });
    claims = googleClaimsSchema.parse(payload);
  } catch (error) {
    throw new OAuthFlowError('AUTH_ERROR', `id token: ${(error as Error).name}`);
  }
  if (!safeEqual(claims.nonce, input.nonce)) {
    throw new OAuthFlowError('AUTH_ERROR', 'id token: nonce mismatch');
  }
  return {
    sub: claims.sub,
    displayName: claims.name?.slice(0, MAX_DISPLAY_NAME_LENGTH) ?? DEFAULT_DISPLAY_NAME,
    avatarUrl: claims.picture ?? null,
    isAdmin:
      claims.email_verified === true &&
      claims.email !== undefined &&
      google.adminEmails.includes(claims.email.trim().toLowerCase()),
  };
}

export interface GoogleCallbackInput {
  code: unknown;
  state: unknown;
  error: unknown;
  binding: string | undefined;
  previousSessionToken: string | undefined;
}

/**
 * Completes the callback: consumes the state (once, unexpired, same browser), exchanges the
 * code, verifies the ID token and nonce, finds or creates the user by `sub`, then rotates
 * the session. Every failure is an `OAuthFlowError` or an infrastructure error.
 */
export async function completeGoogleLogin(
  db: Database,
  google: GoogleOAuthConfig,
  client: GoogleOidcClient,
  input: GoogleCallbackInput,
  now = new Date(),
): Promise<{ token: string; returnTo: string }> {
  const state = asRandomToken(input.state);
  const binding = asRandomToken(input.binding);
  if (!state || !binding) {
    throw new OAuthFlowError('OAUTH_STATE_INVALID', 'missing state or binding');
  }

  const transaction = await consumeGoogleLoginTransaction(
    db,
    { stateHash: hashToken(state), browserBindingHash: hashToken(binding) },
    now,
  );
  if (!transaction?.nonce) {
    throw new OAuthFlowError('OAUTH_STATE_INVALID', 'unknown, replayed, expired or foreign state');
  }
  if (input.error !== undefined) {
    const denied = input.error === 'access_denied';
    throw new OAuthFlowError(denied ? 'OAUTH_DENIED' : 'AUTH_ERROR', 'provider returned error');
  }
  if (typeof input.code !== 'string' || !input.code || input.code.length > MAX_CODE_LENGTH) {
    throw new OAuthFlowError('AUTH_ERROR', 'missing or invalid code');
  }
  let codeVerifier: string;
  try {
    codeVerifier = openVerifier(transaction.codeVerifierEncrypted, binding);
  } catch {
    throw new OAuthFlowError('OAUTH_STATE_INVALID', 'verifier could not be opened');
  }

  const profile = await verifiedProfile(client, google, {
    code: input.code,
    codeVerifier,
    nonce: transaction.nonce,
  });
  const userId = await findOrCreateGoogleUser(db, profile);
  if (profile.isAdmin) await promoteToAdmin(db, userId);
  await revokeSessionToken(db, input.previousSessionToken);
  const { token } = await createSession(db, userId, now);
  return { token, returnTo: transaction.returnTo };
}
