import express, { type RequestHandler } from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { AppError } from '../src/lib/app-error.js';
import { createErrorHandler } from '../src/middleware/error-handler.js';
import { requestId } from '../src/middleware/request-id.js';
import { REQUEST_ID_PATTERN, createRecordingLogger } from './helpers.js';

const SECRET = 'postgres://melofy:hunter2@db:5432/melofy';

function buildApp(handler: RequestHandler, logStack = false) {
  const { logger, entries } = createRecordingLogger();
  const app = express();
  app.use(requestId);
  app.get('/boom', handler);
  app.use(createErrorHandler({ logger, logStack }));
  return { app, entries };
}

describe('centralized error handler', () => {
  it.each<[string, RequestHandler]>([
    [
      'sync throw',
      () => {
        throw new Error(`connection failed: ${SECRET}`);
      },
    ],
    ['async rejection', async () => Promise.reject(new TypeError(`bad ${SECRET}`))],
    [
      'non-Error throw',
      () => {
        throw SECRET;
      },
    ],
  ])('turns an unexpected %s into a generic 500 without leaking it', async (_label, handler) => {
    const { app, entries } = buildApp(handler);

    const res = await request(app).get('/boom?code=oauth-code-123');

    expect(res.status).toBe(500);
    expect(res.body).toEqual({
      success: false,
      error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred' },
      requestId: res.headers['x-request-id'],
    });
    expect(res.body.requestId).toMatch(REQUEST_ID_PATTERN);
    expect(res.text).not.toContain('hunter2');
    expect(res.text).not.toMatch(/at .+\.ts:\d+/);

    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      level: 'error',
      event: 'request.failed',
      fields: { requestId: res.body.requestId, method: 'GET', path: '/boom' },
    });
    const logged = JSON.stringify(entries);
    expect(logged).not.toContain('hunter2');
    expect(logged).not.toContain('oauth-code-123');
  });

  it('includes the stack in logs only when logStack is enabled', async () => {
    const { app, entries } = buildApp(() => {
      throw new Error('local debugging detail');
    }, true);

    const res = await request(app).get('/boom');

    expect(res.status).toBe(500);
    expect(res.text).not.toContain('local debugging detail');
    expect(entries[0]?.fields.stack).toContain('local debugging detail');
  });

  it('passes AppError status, code, message and details through', async () => {
    const { app, entries } = buildApp(() => {
      throw new AppError(409, 'VERSION_CONFLICT', 'Playlist version is stale', [
        { path: 'version', message: 'Expected 3' },
      ]);
    });

    const res = await request(app).get('/boom');

    expect(res.status).toBe(409);
    expect(res.body.error).toEqual({
      code: 'VERSION_CONFLICT',
      message: 'Playlist version is stale',
      details: [{ path: 'version', message: 'Expected 3' }],
    });
    expect(entries).toHaveLength(0);
  });

  it('maps ZodError to VALIDATION_ERROR with field details', async () => {
    const schema = z.object({ name: z.string(), limit: z.number().int().max(100) }).strict();
    const { app } = buildApp(() => {
      schema.parse({ limit: 101, extra: true });
    });

    const res = await request(app).get('/boom');

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(res.body.error.message).toBe('Request validation failed');
    const paths = (res.body.error.details as { path: string }[]).map((detail) => detail.path);
    expect(paths).toEqual(expect.arrayContaining(['name', 'limit', '']));
  });
});
