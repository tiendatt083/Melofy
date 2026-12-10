import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { type AppConfig, loadConfig } from '../src/config/env.js';
import { deriveCsrfToken, sessionCookieOptions } from '../src/features/auth/session.service.js';
import { readCookie } from '../src/middleware/auth.js';
import { createRecordingLogger } from './helpers.js';

function appWith(config: AppConfig) {
  return createApp({ config, logger: createRecordingLogger().logger, db: null });
}

describe('GET /api/v1/auth/providers', () => {
  it('reports flags with no-store and needs no database', async () => {
    const res = await request(appWith(loadConfig({ NODE_ENV: 'test', DEV_DEMO_AUTH: 'true' }))).get(
      '/api/v1/auth/providers',
    );

    expect(res.status).toBe(200);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.body).toEqual({
      success: true,
      data: { googleEnabled: false, devDemoAuthEnabled: true },
    });
  });

  const google = {
    GOOGLE_CLIENT_ID: 'client.apps.googleusercontent.com',
    GOOGLE_CLIENT_SECRET: 'test-secret',
    GOOGLE_REDIRECT_URI: 'http://127.0.0.1:5173/api/v1/auth/google/callback',
  };

  it.each([
    ['flag on, credentials absent', { ENABLE_GOOGLE_AUTH: 'true' }, false],
    ['credentials set, flag off', { ...google, ENABLE_GOOGLE_AUTH: 'false' }, false],
    [
      'flag on, secret missing',
      { ...google, ENABLE_GOOGLE_AUTH: 'true', GOOGLE_CLIENT_SECRET: '' },
      false,
    ],
    ['flag on, all credentials', { ...google, ENABLE_GOOGLE_AUTH: 'true' }, true],
  ])('googleEnabled with %s is %s', async (_name, env, expected) => {
    const res = await request(appWith(loadConfig({ NODE_ENV: 'test', ...env }))).get(
      '/api/v1/auth/providers',
    );
    expect(res.body.data.googleEnabled).toBe(expected);
  });
});

describe('GET /api/v1/auth/google when disabled', () => {
  it('start answers 503 FEATURE_DISABLED without touching the database', async () => {
    const res = await request(appWith(loadConfig({ NODE_ENV: 'test' }))).get('/api/v1/auth/google');
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('FEATURE_DISABLED');
    expect(res.headers['cache-control']).toBe('no-store');
  });

  it('callback redirects to the web result page with FEATURE_DISABLED and clears the binding', async () => {
    const res = await request(appWith(loadConfig({ NODE_ENV: 'test' }))).get(
      '/api/v1/auth/google/callback?code=x&state=y',
    );
    expect(res.status).toBe(302);
    expect(res.headers.location).toBe(
      'http://127.0.0.1:5173/auth/result?status=error&code=FEATURE_DISABLED',
    );
    const cookies = ([] as string[]).concat(res.headers['set-cookie'] ?? []);
    expect(cookies.some((c) => c.startsWith('melofy_oauth=;'))).toBe(true);
  });
});

describe('POST /api/v1/auth/dev-demo guard', () => {
  it('is a plain 404 when DEV_DEMO_AUTH is off', async () => {
    const res = await request(appWith(loadConfig({ NODE_ENV: 'development' }))).post(
      '/api/v1/auth/dev-demo',
    );
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('stays 404 in production even if the flag slipped past config validation', async () => {
    const forced: AppConfig = {
      ...loadConfig({}),
      NODE_ENV: 'production',
      DEV_DEMO_AUTH: true,
    };
    const app = appWith(forced);

    expect((await request(app).post('/api/v1/auth/dev-demo')).status).toBe(404);
    const providers = await request(app).get('/api/v1/auth/providers');
    expect(providers.body.data.devDemoAuthEnabled).toBe(false);
  });

  it('answers 503 when enabled but no database is configured', async () => {
    const res = await request(
      appWith(loadConfig({ NODE_ENV: 'test', DEV_DEMO_AUTH: 'true' })),
    ).post('/api/v1/auth/dev-demo');
    expect(res.status).toBe(503);
    expect(res.body.error.code).toBe('SERVICE_UNAVAILABLE');
  });
});

describe('session-protected routes without a database', () => {
  it('GET /auth/me answers 503, not a crash', async () => {
    const res = await request(appWith(loadConfig({ NODE_ENV: 'test' }))).get('/api/v1/auth/me');
    expect(res.status).toBe(503);
    expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('session helpers', () => {
  it('cookie is HttpOnly, Lax, host-only, path /, Secure only in production', () => {
    expect(sessionCookieOptions(true)).toEqual({
      httpOnly: true,
      sameSite: 'lax',
      secure: true,
      path: '/',
    });
    expect(sessionCookieOptions(false).secure).toBe(false);
    expect(sessionCookieOptions(true)).not.toHaveProperty('domain');
  });

  it('CSRF token is stable per session token and differs across tokens', () => {
    const a = 'a'.repeat(43);
    const b = 'b'.repeat(43);
    expect(deriveCsrfToken(a)).toBe(deriveCsrfToken(a));
    expect(deriveCsrfToken(a)).not.toBe(deriveCsrfToken(b));
    expect(deriveCsrfToken(a)).not.toContain(a);
  });

  it('readCookie finds one cookie among many and ignores look-alikes', () => {
    const header = 'xmelofy_sid=evil; melofy_sid=abc=; theme=dark';
    expect(readCookie(header, 'melofy_sid')).toBe('abc=');
    expect(readCookie(header, 'missing')).toBeUndefined();
    expect(readCookie(undefined, 'melofy_sid')).toBeUndefined();
  });
});
