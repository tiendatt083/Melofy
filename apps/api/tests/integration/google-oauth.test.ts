import { createHash } from 'node:crypto';
import type { Express } from 'express';
import {
  createLocalJWKSet,
  exportJWK,
  generateKeyPair,
  type JWTPayload,
  type JWTVerifyGetKey,
  SignJWT,
} from 'jose';
import request, { type Response } from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { type AppConfig, loadConfig } from '../../src/config/env.js';
import type { GoogleOidcClient } from '../../src/features/auth/google.client.js';
import { findOrCreateGoogleUser } from '../../src/repositories/oauth.repository.js';
import { createRecordingLogger, type LogEntry } from '../helpers.js';
import { createTestDb, resetDb } from './factories.js';

const db = createTestDb();
const APP_URL = 'http://127.0.0.1:5173';
const CLIENT_ID = 'melofy-test.apps.googleusercontent.com';
const REDIRECT_URI = `${APP_URL}/api/v1/auth/google/callback`;
const RESULT = `${APP_URL}/auth/result`;
const config: AppConfig = loadConfig({
  NODE_ENV: 'test',
  APP_URL,
  ENABLE_GOOGLE_AUTH: 'true',
  GOOGLE_CLIENT_ID: CLIENT_ID,
  GOOGLE_CLIENT_SECRET: 'test-only-secret',
  GOOGLE_REDIRECT_URI: REDIRECT_URI,
});

type KeyPair = Awaited<ReturnType<typeof generateKeyPair>>;
let googleKey: KeyPair;
let attackerKey: KeyPair;
let keys: JWTVerifyGetKey;

/** Fake Google: the test decides what ID token the next code exchange returns. */
interface FakeGoogle extends GoogleOidcClient {
  exchanges: { code: string; codeVerifier: string }[];
  nextIdToken: () => Promise<string>;
}
let google: FakeGoogle;
let app: Express;
let logs: LogEntry[];

beforeAll(async () => {
  googleKey = await generateKeyPair('RS256');
  attackerKey = await generateKeyPair('RS256');
  keys = createLocalJWKSet({
    keys: [{ ...(await exportJWK(googleKey.publicKey)), kid: 'google-1', alg: 'RS256' }],
  });
});

beforeEach(async () => {
  await resetDb(db);
  const recording = createRecordingLogger();
  logs = recording.entries;
  google = {
    keys,
    exchanges: [],
    nextIdToken: () => Promise.reject(new Error('no token configured')),
    async exchangeCode({ code, codeVerifier }) {
      google.exchanges.push({ code, codeVerifier });
      return google.nextIdToken();
    },
  };
  app = createApp({ config, logger: recording.logger, db, googleClient: google });
});
afterAll(async () => {
  await db.$disconnect();
});

function signIdToken(
  claims: JWTPayload,
  options: { key?: KeyPair; expiresIn?: string | number; kid?: string } = {},
): Promise<string> {
  return new SignJWT({ name: 'Mai Listener', ...claims })
    .setProtectedHeader({ alg: 'RS256', kid: options.kid ?? 'google-1' })
    .setIssuedAt()
    .setExpirationTime(options.expiresIn ?? '5m')
    .sign((options.key ?? googleKey).privateKey);
}

function setCookies(res: Response): string[] {
  return ([] as string[]).concat(res.headers['set-cookie'] ?? []);
}

function cookieValue(res: Response, name: string): string | undefined {
  const cookie = setCookies(res).find((value) => value.startsWith(`${name}=`));
  return cookie?.split(';')[0]!.slice(name.length + 1);
}

interface Started {
  state: string;
  nonce: string;
  codeChallenge: string;
  binding: string;
  location: URL;
  res: Response;
}

async function start(returnTo?: string): Promise<Started> {
  const req = request(app).get('/api/v1/auth/google');
  const res = await (returnTo === undefined ? req : req.query({ returnTo }));
  expect(res.status).toBe(302);
  const location = new URL(res.headers.location as string);
  const binding = cookieValue(res, 'melofy_oauth');
  if (!binding) throw new Error('no binding cookie');
  return {
    state: location.searchParams.get('state')!,
    nonce: location.searchParams.get('nonce')!,
    codeChallenge: location.searchParams.get('code_challenge')!,
    binding,
    location,
    res,
  };
}

function callback(query: Record<string, string>, cookies: Record<string, string | undefined> = {}) {
  const req = request(app).get('/api/v1/auth/google/callback').query(query);
  const header = Object.entries(cookies)
    .filter(([, value]) => value !== undefined)
    .map(([name, value]) => `${name}=${value}`)
    .join('; ');
  return header ? req.set('Cookie', header) : req;
}

function resultOf(res: Response): URLSearchParams {
  expect(res.status).toBe(302);
  const location = new URL(res.headers.location as string);
  expect(`${location.origin}${location.pathname}`).toBe(RESULT);
  return location.searchParams;
}

/** Full happy-path login for `sub`; returns the session cookie value. */
async function loginAs(sub: string, claims: JWTPayload = {}, previousSid?: string) {
  const flow = await start('/library');
  google.nextIdToken = () =>
    signIdToken({
      iss: 'https://accounts.google.com',
      aud: CLIENT_ID,
      sub,
      nonce: flow.nonce,
      ...claims,
    });
  const res = await callback(
    { state: flow.state, code: `code-${sub}` },
    { melofy_oauth: flow.binding, melofy_sid: previousSid },
  );
  return { res, flow, sid: cookieValue(res, 'melofy_sid') };
}

describe('GET /auth/google (start)', () => {
  it('redirects to Google with PKCE S256, state, nonce and a scoped HttpOnly binding cookie', async () => {
    const flow = await start('/library');

    expect(flow.res.headers['cache-control']).toBe('no-store');
    expect(`${flow.location.origin}${flow.location.pathname}`).toBe(
      'https://accounts.google.com/o/oauth2/v2/auth',
    );
    const params = flow.location.searchParams;
    expect(params.get('client_id')).toBe(CLIENT_ID);
    expect(params.get('redirect_uri')).toBe(REDIRECT_URI);
    expect(params.get('response_type')).toBe('code');
    expect(params.get('scope')).toBe('openid profile');
    expect(params.get('code_challenge_method')).toBe('S256');
    expect(flow.state).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(flow.nonce).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(flow.codeChallenge).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const cookie = setCookies(flow.res).find((c) => c.startsWith('melofy_oauth='))!;
    expect(cookie).toMatch(/; HttpOnly/);
    expect(cookie).toMatch(/; SameSite=Lax/);
    expect(cookie).toMatch(/; Path=\/api\/v1\/auth\/google/);
    expect(cookie).toMatch(/; Max-Age=600/);

    const [row] = await db.oAuthTransaction.findMany();
    expect(row).toMatchObject({ provider: 'GOOGLE', intent: 'LOGIN', returnTo: '/library' });
    // Only hashes / ciphertext are stored: neither state, binding nor verifier in clear.
    const stored = JSON.stringify(row);
    expect(stored).not.toContain(flow.state);
    expect(stored).not.toContain(flow.binding);
    expect(row!.expiresAt.getTime() - row!.createdAt.getTime()).toBeCloseTo(600_000, -3);
  });

  it.each([
    ['protocol-relative', '//evil.example/steal'],
    ['absolute URL', 'https://evil.example/'],
    ['backslash', '/\\evil.example'],
    ['too long', `/${'a'.repeat(300)}`],
  ])('sanitizes %s returnTo to "/"', async (_label, returnTo) => {
    await start(returnTo);
    const [row] = await db.oAuthTransaction.findMany();
    expect(row!.returnTo).toBe('/');
  });
});

describe('GET /auth/google/callback', () => {
  it('happy path: creates the user by sub, sets a session and redirects with the safe returnTo', async () => {
    const { res, flow, sid } = await loginAs('google-sub-1', {
      picture: 'https://lh3.googleusercontent.com/a/avatar.png',
    });

    expect(resultOf(res).toString()).toBe('status=success&returnTo=%2Flibrary');
    expect(sid).toMatch(/^[A-Za-z0-9_-]{43}$/);
    expect(setCookies(res).some((c) => c.startsWith('melofy_oauth=;'))).toBe(true);
    // The PKCE verifier handed to Google matches the challenge sent at start.
    const verifier = google.exchanges[0]!.codeVerifier;
    expect(createHash('sha256').update(verifier).digest('base64url')).toBe(flow.codeChallenge);
    expect(google.exchanges[0]!.code).toBe('code-google-sub-1');

    const me = await request(app).get('/api/v1/auth/me').set('Cookie', `melofy_sid=${sid}`);
    expect(me.status).toBe(200);
    expect(me.body.data).toMatchObject({
      displayName: 'Mai Listener',
      avatarUrl: 'https://lh3.googleusercontent.com/a/avatar.png',
      role: 'USER',
      creatorRequestStatus: null,
      providers: ['GOOGLE'],
      connected: { google: true },
      preferences: { theme: 'SYSTEM' },
    });
    const account = await db.oAuthAccount.findFirstOrThrow();
    expect(account).toMatchObject({ provider: 'GOOGLE', providerUserId: 'google-sub-1' });
    expect(await db.userPreferences.count()).toBe(1);
    expect((await db.oAuthTransaction.findFirstOrThrow()).consumedAt).not.toBeNull();
  });

  it('returning user signs into the same account and the previous session is rotated out', async () => {
    const first = await loginAs('google-sub-1');
    const second = await loginAs('google-sub-1', {}, first.sid);

    expect(await db.user.count()).toBe(1);
    expect(second.sid).not.toBe(first.sid);
    const old = await request(app).get('/api/v1/auth/me').set('Cookie', `melofy_sid=${first.sid}`);
    expect(old.status).toBe(401);
  });

  it('never merges by email: two subs with the same email and name are two users', async () => {
    await loginAs('google-sub-1', { email: 'same@example.com', email_verified: true });
    await loginAs('google-sub-2', { email: 'same@example.com', email_verified: true });
    expect(await db.user.count()).toBe(2);
    expect(await db.oAuthAccount.count()).toBe(2);
  });

  it('falls back to a default name and drops non-https avatars', async () => {
    const { sid } = await loginAs('google-sub-3', {
      name: '   ',
      picture: 'http://insecure/a.png',
    });
    const me = await request(app).get('/api/v1/auth/me').set('Cookie', `melofy_sid=${sid}`);
    expect(me.body.data).toMatchObject({ displayName: 'Melofy listener', avatarUrl: null });
  });

  it('denied consent redirects OAUTH_DENIED and burns the state', async () => {
    const flow = await start();
    const denied = await callback(
      { state: flow.state, error: 'access_denied' },
      { melofy_oauth: flow.binding },
    );
    expect(resultOf(denied).toString()).toBe('status=error&code=OAUTH_DENIED');
    expect(cookieValue(denied, 'melofy_sid')).toBeUndefined();

    const retry = await callback(
      { state: flow.state, code: 'late' },
      { melofy_oauth: flow.binding },
    );
    expect(resultOf(retry).get('code')).toBe('OAUTH_STATE_INVALID');
    expect(google.exchanges).toHaveLength(0);
  });

  it('other provider errors redirect the generic AUTH_ERROR', async () => {
    const flow = await start();
    const res = await callback(
      { state: flow.state, error: 'server_error' },
      { melofy_oauth: flow.binding },
    );
    expect(resultOf(res).get('code')).toBe('AUTH_ERROR');
  });

  it('replaying a used state is rejected', async () => {
    const { flow } = await loginAs('google-sub-1');
    const replay = await callback(
      { state: flow.state, code: 'again' },
      { melofy_oauth: flow.binding },
    );
    expect(resultOf(replay).get('code')).toBe('OAUTH_STATE_INVALID');
    expect(await db.session.count()).toBe(1);
  });

  it('a different browser (binding mismatch) is rejected and does not burn the real state', async () => {
    const victim = await start();
    const attacker = await start();
    const hijack = await callback(
      { state: victim.state, code: 'stolen' },
      { melofy_oauth: attacker.binding },
    );
    expect(resultOf(hijack).get('code')).toBe('OAUTH_STATE_INVALID');
    expect(google.exchanges).toHaveLength(0);

    google.nextIdToken = () =>
      signIdToken({
        iss: 'https://accounts.google.com',
        aud: CLIENT_ID,
        sub: 's',
        nonce: victim.nonce,
      });
    const legit = await callback(
      { state: victim.state, code: 'ok' },
      { melofy_oauth: victim.binding },
    );
    expect(resultOf(legit).get('status')).toBe('success');
  });

  it.each([
    ['missing binding cookie', (f: Started) => [{ state: f.state, code: 'c' }, {}]],
    ['missing state', (f: Started) => [{ code: 'c' }, { melofy_oauth: f.binding }]],
    ['malformed state', (f: Started) => [{ state: 'x', code: 'c' }, { melofy_oauth: f.binding }]],
    [
      'unknown state',
      (f: Started) => [{ state: 'A'.repeat(43), code: 'c' }, { melofy_oauth: f.binding }],
    ],
  ] as const)('%s is OAUTH_STATE_INVALID', async (_label, build) => {
    const flow = await start();
    const [query, cookies] = build(flow) as [Record<string, string>, Record<string, string>];
    const res = await callback(query, cookies);
    expect(resultOf(res).get('code')).toBe('OAUTH_STATE_INVALID');
    expect(google.exchanges).toHaveLength(0);
  });

  it('an expired transaction is rejected', async () => {
    const flow = await start();
    await db.oAuthTransaction.updateMany({ data: { expiresAt: new Date(Date.now() - 1000) } });
    const res = await callback({ state: flow.state, code: 'c' }, { melofy_oauth: flow.binding });
    expect(resultOf(res).get('code')).toBe('OAUTH_STATE_INVALID');
  });

  it('a missing code after a valid state is AUTH_ERROR', async () => {
    const flow = await start();
    const res = await callback({ state: flow.state }, { melofy_oauth: flow.binding });
    expect(resultOf(res).get('code')).toBe('AUTH_ERROR');
    expect(google.exchanges).toHaveLength(0);
  });

  const valid = { iss: 'https://accounts.google.com', aud: CLIENT_ID, sub: 'google-sub-1' };
  it.each([
    ['wrong nonce', (nonce: string) => signIdToken({ ...valid, nonce: `${nonce}x` })],
    ['missing nonce', () => signIdToken({ ...valid })],
    ['wrong audience', (nonce: string) => signIdToken({ ...valid, aud: 'other-client', nonce })],
    [
      'wrong issuer',
      (nonce: string) => signIdToken({ ...valid, iss: 'https://evil.example', nonce }),
    ],
    ['expired token', (nonce: string) => signIdToken({ ...valid, nonce }, { expiresIn: '-1m' })],
    [
      'foreign signing key',
      (nonce: string) => signIdToken({ ...valid, nonce }, { key: attackerKey }),
    ],
    ['missing sub', (nonce: string) => signIdToken({ ...valid, sub: undefined, nonce })],
    [
      'unsigned alg=none token',
      async (nonce: string) => {
        const encode = (v: object) => Buffer.from(JSON.stringify(v)).toString('base64url');
        const now = Math.floor(Date.now() / 1000);
        return `${encode({ alg: 'none' })}.${encode({ ...valid, nonce, iat: now, exp: now + 60 })}.`;
      },
    ],
    [
      'token exchange failure',
      () => Promise.reject(new Error('Google token exchange failed with 400')),
    ],
  ])('%s is AUTH_ERROR with no user, session or secret in logs', async (_label, makeToken) => {
    const flow = await start();
    google.nextIdToken = () => makeToken(flow.nonce);
    const res = await callback(
      { state: flow.state, code: 'secret-code-value' },
      { melofy_oauth: flow.binding },
    );

    expect(resultOf(res).toString()).toBe('status=error&code=AUTH_ERROR');
    expect(cookieValue(res, 'melofy_sid')).toBeUndefined();
    expect(await db.user.count()).toBe(0);
    expect(await db.session.count()).toBe(0);
    const logged = JSON.stringify(logs);
    expect(logged).toContain('auth.google.rejected');
    for (const secret of ['secret-code-value', flow.state, flow.binding, flow.nonce]) {
      expect(logged).not.toContain(secret);
    }
  });

  it('a database outage on callback redirects SERVICE_UNAVAILABLE', async () => {
    const offline = createApp({
      config,
      logger: createRecordingLogger().logger,
      db: null,
      googleClient: google,
    });
    const res = await request(offline)
      .get('/api/v1/auth/google/callback')
      .query({ state: 'A'.repeat(43), code: 'c' });
    expect(resultOf(res).get('code')).toBe('SERVICE_UNAVAILABLE');
  });
});

describe('findOrCreateGoogleUser', () => {
  it('concurrent first logins for one sub end with one user and one account', async () => {
    const profile = { sub: 'race-sub', displayName: 'Racer', avatarUrl: null };
    const ids = await Promise.all(
      Array.from({ length: 5 }, () => findOrCreateGoogleUser(db, profile)),
    );

    expect(new Set(ids).size).toBe(1);
    expect(await db.oAuthAccount.count()).toBe(1);
    // Losing transactions roll back completely: no orphan users or preferences.
    expect(await db.user.count()).toBe(1);
    expect(await db.userPreferences.count()).toBe(1);
  });
});

describe('ADMIN_EMAILS', () => {
  const ADMIN = 'Boss@Example.com';

  function useAdminEmails(list: string): void {
    app = createApp({
      config: loadConfig({
        NODE_ENV: 'test',
        APP_URL,
        ENABLE_GOOGLE_AUTH: 'true',
        GOOGLE_CLIENT_ID: CLIENT_ID,
        GOOGLE_CLIENT_SECRET: 'test-only-secret',
        GOOGLE_REDIRECT_URI: REDIRECT_URI,
        ADMIN_EMAILS: list,
      }),
      logger: createRecordingLogger().logger,
      db,
      googleClient: google,
    });
  }

  async function roleOf(sid: string | undefined): Promise<string> {
    const me = await request(app).get('/api/v1/auth/me').set('Cookie', `melofy_sid=${sid}`);
    return me.body.data.role as string;
  }

  it('requests the email scope only when an allowlist is configured', async () => {
    useAdminEmails('boss@example.com');
    expect((await start()).location.searchParams.get('scope')).toBe('openid profile email');
  });

  it('promotes a verified allowlisted email, case-insensitively', async () => {
    useAdminEmails(' other@example.com , boss@EXAMPLE.com ');
    const { sid } = await loginAs('admin-sub', { email: ADMIN, email_verified: true });
    expect(await roleOf(sid)).toBe('ADMIN');
  });

  it('promotes an existing USER on their next login', async () => {
    const first = await loginAs('admin-sub');
    expect(await roleOf(first.sid)).toBe('USER');

    useAdminEmails('boss@example.com');
    const second = await loginAs('admin-sub', { email: ADMIN, email_verified: true }, first.sid);
    expect(await roleOf(second.sid)).toBe('ADMIN');
    expect(await db.user.count()).toBe(1);
  });

  it.each([
    ['unverified email', { email: ADMIN, email_verified: false }],
    ['missing email_verified', { email: ADMIN }],
    ['email not on the list', { email: 'rando@example.com', email_verified: true }],
    ['no email claim', {}],
  ])('does not promote on %s', async (_label, claims) => {
    useAdminEmails('boss@example.com');
    const { sid } = await loginAs('user-sub', claims);
    expect(await roleOf(sid)).toBe('USER');
  });

  it('never promotes when ADMIN_EMAILS is unset', async () => {
    const { sid } = await loginAs('admin-sub', { email: ADMIN, email_verified: true });
    expect(await roleOf(sid)).toBe('USER');
  });
});
