import { createRemoteJWKSet, type JWTVerifyGetKey } from 'jose';
import { z } from 'zod';
import type { GoogleOAuthConfig } from '../../config/env.js';

export const GOOGLE_AUTHORIZATION_ENDPOINT = 'https://accounts.google.com/o/oauth2/v2/auth';
const GOOGLE_TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const GOOGLE_JWKS_URI = 'https://www.googleapis.com/oauth2/v3/certs';
const TOKEN_EXCHANGE_TIMEOUT_MS = 10_000;

const tokenResponseSchema = z.object({ id_token: z.string().min(1) });

/** Network edge of the Google OIDC flow; tests replace it with a local signer. */
export interface GoogleOidcClient {
  /** Exchanges the authorization code (with its PKCE verifier) for a raw ID token. */
  exchangeCode(input: {
    code: string;
    codeVerifier: string;
    config: GoogleOAuthConfig;
  }): Promise<string>;
  /** Google's signing keys, used by `jwtVerify`. */
  keys: JWTVerifyGetKey;
}

export function createGoogleOidcClient(): GoogleOidcClient {
  return {
    // Cached and refreshed by jose; nothing is fetched until the first callback.
    keys: createRemoteJWKSet(new URL(GOOGLE_JWKS_URI)),
    async exchangeCode({ code, codeVerifier, config }) {
      const response = await fetch(GOOGLE_TOKEN_ENDPOINT, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          grant_type: 'authorization_code',
          code,
          code_verifier: codeVerifier,
          client_id: config.clientId,
          client_secret: config.clientSecret,
          redirect_uri: config.redirectUri,
        }),
        signal: AbortSignal.timeout(TOKEN_EXCHANGE_TIMEOUT_MS),
      });
      // Status only: the body may echo the code and must never reach logs.
      if (!response.ok) throw new Error(`Google token exchange failed with ${response.status}`);
      return tokenResponseSchema.parse(await response.json()).id_token;
    },
  };
}
