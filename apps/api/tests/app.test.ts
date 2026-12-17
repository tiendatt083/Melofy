import { ErrorResponseSchema } from '@melofy/shared';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import type { DatabaseProbe } from '../src/features/health/health.service.js';
import { REQUEST_ID_PATTERN, createRecordingLogger } from './helpers.js';

function buildApp(env: NodeJS.ProcessEnv = {}, databaseProbe: DatabaseProbe | null = null) {
  const { logger, entries } = createRecordingLogger();
  const config = loadConfig({ NODE_ENV: 'test', ...env });
  return { app: createApp({ config, logger, databaseProbe }), entries };
}

describe('GET /api/v1/health', () => {
  it('reports ok with an unconfigured database when no probe is wired', async () => {
    const { app } = buildApp();

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^application\/json/);
    expect(res.headers['cache-control']).toBe('no-store');
    expect(res.headers['x-request-id']).toMatch(REQUEST_ID_PATTERN);
    expect(res.body).toEqual({
      success: true,
      data: {
        status: 'ok',
        readiness: { catalog: 'ready', database: 'unconfigured' },
        timestamp: expect.any(String),
      },
    });
    expect(new Date(res.body.data.timestamp).toISOString()).toBe(res.body.data.timestamp);
  });

  it.each<[string, DatabaseProbe, 'ok' | 'degraded', 'ready' | 'unavailable']>([
    ['probe succeeds', async () => true, 'ok', 'ready'],
    ['probe reports down', async () => false, 'degraded', 'unavailable'],
    [
      'probe throws',
      async () => {
        throw new Error('connect ECONNREFUSED postgres://melofy:s3cret@db:5432');
      },
      'degraded',
      'unavailable',
    ],
  ])('maps readiness when %s', async (_label, probe, status, database) => {
    const { app, entries } = buildApp({}, probe);

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.data.status).toBe(status);
    expect(res.body.data.readiness).toEqual({ catalog: 'ready', database });
    expect(res.text).not.toContain('s3cret');
    expect(entries).toHaveLength(0);
  });

  it('sets Helmet security headers and hides the framework', async () => {
    const { app } = buildApp();

    const res = await request(app).get('/api/v1/health');

    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['x-frame-options']).toBe('SAMEORIGIN');
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('issues a unique request id per request', async () => {
    const { app } = buildApp();

    const [first, second] = await Promise.all([
      request(app).get('/api/v1/health'),
      request(app).get('/api/v1/health'),
    ]);

    expect(first.headers['x-request-id']).not.toBe(second.headers['x-request-id']);
  });
});

describe('unknown routes', () => {
  it.each([
    ['GET', '/api/v1/does-not-exist'],
    ['POST', '/api/v1/health'],
    ['GET', '/'],
    ['DELETE', '/api/v2/health'],
  ])('%s %s returns the NOT_FOUND envelope', async (method, path) => {
    const { app, entries } = buildApp();

    const res = await request(app)[method.toLowerCase() as 'get' | 'post' | 'delete'](path);

    expect(res.status).toBe(404);
    expect(ErrorResponseSchema.safeParse(res.body).success).toBe(true);
    expect(res.body).toEqual({
      success: false,
      error: { code: 'NOT_FOUND', message: 'Route not found' },
      requestId: res.headers['x-request-id'],
    });
    expect(entries).toHaveLength(0);
  });
});

describe('JSON body handling', () => {
  it.each(['{"name":', "{'single':'quotes'}", '{"a":1}}'])(
    'rejects malformed JSON %j with MALFORMED_JSON and does not echo it',
    async (payload) => {
      const { app, entries } = buildApp();

      const res = await request(app)
        .post('/api/v1/health')
        .set('Content-Type', 'application/json')
        .send(payload);

      expect(res.status).toBe(400);
      expect(res.body.error).toEqual({
        code: 'MALFORMED_JSON',
        message: 'Request body is not valid JSON',
      });
      expect(res.body.requestId).toBe(res.headers['x-request-id']);
      expect(res.text).not.toContain(payload);
      expect(entries).toHaveLength(0);
    },
  );

  it('rejects a body over JSON_BODY_LIMIT with PAYLOAD_TOO_LARGE', async () => {
    const { app } = buildApp({ JSON_BODY_LIMIT: '1kb' });

    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send(JSON.stringify({ blob: 'x'.repeat(1025) }));

    expect(res.status).toBe(413);
    expect(res.body.error).toEqual({
      code: 'PAYLOAD_TOO_LARGE',
      message: 'Request body is too large',
    });
  });

  it('accepts a body exactly at JSON_BODY_LIMIT (falls through to routing)', async () => {
    const { app } = buildApp({ JSON_BODY_LIMIT: '1kb' });
    const prefix = '{"blob":"';
    const suffix = '"}';
    const body = `${prefix}${'x'.repeat(1024 - prefix.length - suffix.length)}${suffix}`;
    expect(Buffer.byteLength(body)).toBe(1024);

    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .send(body);

    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  it('rejects an unsupported body encoding with VALIDATION_ERROR', async () => {
    const { app } = buildApp();

    const res = await request(app)
      .post('/api/v1/health')
      .set('Content-Type', 'application/json')
      .set('Content-Encoding', 'compress')
      .send('{}');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('trust proxy', () => {
  type TrustFn = (address: string, hop: number) => boolean;

  it('trusts no proxy by default and exactly TRUST_PROXY hops when set', () => {
    const local = buildApp().app.get('trust proxy fn') as TrustFn;
    expect(local('10.0.0.1', 0)).toBe(false);

    // Behind Render/Railway: the platform proxy (hop 0) is trusted, a spoofed hop 1 is not.
    const behindProxy = buildApp({ TRUST_PROXY: '1' }).app.get('trust proxy fn') as TrustFn;
    expect(behindProxy('10.0.0.1', 0)).toBe(true);
    expect(behindProxy('203.0.113.7', 1)).toBe(false);
  });
});
