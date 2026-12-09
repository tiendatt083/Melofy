import type { Express } from 'express';
import request, { type Response } from 'supertest';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../../src/app.js';
import { type AppConfig, loadConfig } from '../../src/config/env.js';
import { hashToken } from '../../src/features/auth/session.service.js';
import { DEV_DEMO_SECONDARY_USER, DEV_DEMO_USER } from '../../src/lib/dev-identity.js';
import { createRecordingLogger, type LogEntry } from '../helpers.js';
import { createTestDb, resetDb } from './factories.js';

const db = createTestDb();
const APP_URL = 'http://127.0.0.1:5173';
const config: AppConfig = loadConfig({ NODE_ENV: 'test', DEV_DEMO_AUTH: 'true', APP_URL });
let app: Express;
let logs: LogEntry[];

beforeEach(async () => {
  await resetDb(db);
  const recording = createRecordingLogger();
  logs = recording.entries;
  app = createApp({ config, logger: recording.logger, db });
});
afterAll(async () => {
  await db.$disconnect();
});

function sessionCookie(res: Response): string {
  const header = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
  const cookie = header.find((value) => value.startsWith('melofy_sid='));
  if (!cookie) throw new Error('no melofy_sid cookie set');
  return cookie;
}

function tokenOf(res: Response): string {
  return sessionCookie(res).split(';')[0]!.slice('melofy_sid='.length);
}

async function login(slot?: 'primary' | 'secondary', cookie?: string) {
  const req = request(app).post('/api/v1/auth/dev-demo');
  if (cookie) req.set('Cookie', cookie);
  const res = await (slot ? req.send({ userSlot: slot }) : req);
  expect(res.status).toBe(200);
  const token = tokenOf(res);
  return { res, token, cookie: `melofy_sid=${token}`, csrf: res.body.data.csrfToken as string };
}

function logout(cookie: string, csrf?: string, origin: string | null = APP_URL) {
  const req = request(app).post('/api/v1/auth/logout').set('Cookie', cookie);
  if (origin) req.set('Origin', origin);
  if (csrf) req.set('X-CSRF-Token', csrf);
  return req;
}

describe('POST /auth/dev-demo', () => {
  it('creates the demo user, sets a hardened cookie and returns AuthMeDto', async () => {
    const { res, token } = await login();

    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data).toMatchObject({
      id: DEV_DEMO_USER.id,
      displayName: DEV_DEMO_USER.displayName,
      avatarUrl: null,
      role: 'USER',
      creatorRequestStatus: null,
      providers: [],
      connected: { google: false },
      preferences: { theme: 'SYSTEM' },
      reauthRequiredForDelete: false,
    });
    expect(res.body.data.csrfToken).toMatch(/^[A-Za-z0-9_-]{43}$/);

    const cookie = sessionCookie(res);
    expect(cookie).toMatch(/; HttpOnly/);
    expect(cookie).toMatch(/; SameSite=Lax/);
    expect(cookie).toMatch(/; Path=\//);
    expect(cookie).toMatch(/; Max-Age=604800/);
    expect(cookie).not.toMatch(/Secure|Domain/i);
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('stores only the SHA-256 hash and never echoes or logs the token', async () => {
    const { res, token } = await login();

    const rows = await db.session.findMany();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.tokenHash).toBe(hashToken(token));
    expect(JSON.stringify(rows)).not.toContain(token);
    expect(JSON.stringify(res.body)).not.toContain(token);
    expect(JSON.stringify(logs)).not.toContain(token);
    expect(rows[0]!.expiresAt.getTime() - rows[0]!.createdAt.getTime()).toBeCloseTo(
      7 * 24 * 60 * 60 * 1000,
      -3,
    );
  });

  it('secondary slot is a different, isolated user', async () => {
    const primary = await login('primary');
    const secondary = await login('secondary');

    expect(secondary.res.body.data.id).toBe(DEV_DEMO_SECONDARY_USER.id);
    const me = await request(app).get('/api/v1/auth/me').set('Cookie', primary.cookie);
    expect(me.body.data.id).toBe(DEV_DEMO_USER.id);
  });

  it('rejects unknown fields and bad slots with 400', async () => {
    for (const body of [{ userSlot: 'root' }, { userSlot: 'primary', userId: 'x' }]) {
      const res = await request(app).post('/api/v1/auth/dev-demo').send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.code).toBe('VALIDATION_ERROR');
    }
    expect(await db.session.count()).toBe(0);
  });

  it.each([
    ['user', 'USER'],
    ['creator', 'CREATOR'],
    ['admin', 'ADMIN'],
  ] as const)('slot %s signs in with role %s', async (slot, role) => {
    const res = await request(app).post('/api/v1/auth/dev-demo').send({ userSlot: slot });
    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe(role);
    const me = await request(app)
      .get('/api/v1/auth/me')
      .set('Cookie', `melofy_sid=${tokenOf(res)}`);
    expect(me.body.data).toMatchObject({ role, creatorRequestStatus: null });
  });

  it('AuthMe reflects the latest creator request and role changes immediately', async () => {
    const { cookie } = await login();
    await db.creatorRequest.create({
      data: { userId: DEV_DEMO_USER.id, stageName: 'Stage', bio: 'Some long bio' },
    });
    await db.user.update({ where: { id: DEV_DEMO_USER.id }, data: { role: 'CREATOR' } });
    const me = await request(app).get('/api/v1/auth/me').set('Cookie', cookie);
    expect(me.body.data).toMatchObject({ role: 'CREATOR', creatorRequestStatus: 'PENDING' });
  });

  it('rotates: logging in again revokes the previous session and issues new tokens', async () => {
    const first = await login();
    const second = await login(undefined, first.cookie);

    expect(second.token).not.toBe(first.token);
    expect(second.csrf).not.toBe(first.csrf);
    const old = await request(app).get('/api/v1/auth/me').set('Cookie', first.cookie);
    expect(old.status).toBe(401);
    const fresh = await request(app).get('/api/v1/auth/me').set('Cookie', second.cookie);
    expect(fresh.status).toBe(200);
  });
});

describe('GET /auth/me', () => {
  it('returns the user and the same CSRF token for the session', async () => {
    const { cookie, csrf } = await login();
    const res = await request(app).get('/api/v1/auth/me').set('Cookie', cookie);

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body.data.csrfToken).toBe(csrf);
  });

  it.each([
    ['no cookie', undefined],
    ['malformed token', 'melofy_sid=not-a-token'],
    ['unknown well-formed token', `melofy_sid=${'x'.repeat(43)}`],
  ])('401 UNAUTHORIZED for %s', async (_label, cookie) => {
    const req = request(app).get('/api/v1/auth/me');
    if (cookie) req.set('Cookie', cookie);
    const res = await req;

    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
    expect(res.headers['cache-control']).toBe('no-store');
    if (cookie)
      expect(String(res.headers['set-cookie'])).toMatch(/melofy_sid=;.*Expires=Thu, 01 Jan 1970/);
  });

  it('401 SESSION_EXPIRED once expiresAt has passed', async () => {
    const { token, cookie } = await login();
    await db.session.update({
      where: { tokenHash: hashToken(token) },
      data: { expiresAt: new Date(Date.now() - 1_000) },
    });

    const res = await request(app).get('/api/v1/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('SESSION_EXPIRED');
  });

  it('401 UNAUTHORIZED for a revoked session', async () => {
    const { token, cookie } = await login();
    await db.session.update({
      where: { tokenHash: hashToken(token) },
      data: { revokedAt: new Date() },
    });

    const res = await request(app).get('/api/v1/auth/me').set('Cookie', cookie);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('flags re-auth for delete after 15 minutes', async () => {
    const { token, cookie } = await login();
    await db.session.update({
      where: { tokenHash: hashToken(token) },
      data: { lastAuthenticatedAt: new Date(Date.now() - 16 * 60 * 1000) },
    });

    const res = await request(app).get('/api/v1/auth/me').set('Cookie', cookie);
    expect(res.body.data.reauthRequiredForDelete).toBe(true);
  });
});

describe('POST /auth/logout (session + CSRF)', () => {
  it('401 without a session', async () => {
    const res = await request(app).post('/api/v1/auth/logout').set('Origin', APP_URL);
    expect(res.status).toBe(401);
  });

  it.each([
    ['missing CSRF header', undefined],
    ['wrong CSRF header', 'x'.repeat(43)],
  ])('403 CSRF_INVALID for %s', async (_label, header) => {
    const { cookie } = await login();
    const res = await logout(cookie, header);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it("rejects another session's CSRF token", async () => {
    const mine = await login('primary');
    const theirs = await login('secondary');
    const res = await logout(mine.cookie, theirs.csrf);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it.each([
    ['foreign Origin', 'https://evil.example'],
    ['look-alike Origin', 'http://127.0.0.1:5173.evil.example'],
    ['missing Origin and Referer', null],
  ])('403 ORIGIN_FORBIDDEN for %s', async (_label, origin) => {
    const { cookie, csrf } = await login();
    const res = await logout(cookie, csrf, origin);
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('ORIGIN_FORBIDDEN');
  });

  it('accepts a same-origin Referer when Origin is absent', async () => {
    const { cookie, csrf } = await login();
    const res = await logout(cookie, csrf, null).set('Referer', `${APP_URL}/settings`);
    expect(res.status).toBe(204);
  });

  it('rejects a non-JSON body', async () => {
    const { cookie, csrf } = await login();
    const res = await logout(cookie, csrf).set('Content-Type', 'text/plain').send('hi');
    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('CSRF_INVALID');
  });

  it('204: revokes in DB, clears the cookie, and the old cookie stops working', async () => {
    const { token, cookie, csrf } = await login();

    const res = await logout(cookie, csrf);

    expect(res.status).toBe(204);
    expect(res.text).toBe('');
    expect(String(res.headers['set-cookie'])).toMatch(
      /melofy_sid=;.*Path=\/;.*Expires=Thu, 01 Jan 1970.*HttpOnly.*SameSite=Lax/,
    );
    const row = await db.session.findUnique({ where: { tokenHash: hashToken(token) } });
    expect(row?.revokedAt).toBeInstanceOf(Date);
    const after = await request(app).get('/api/v1/auth/me').set('Cookie', cookie);
    expect(after.status).toBe(401);
    expect((await logout(cookie, csrf)).status).toBe(401);
  });
});
