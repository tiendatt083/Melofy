import express from 'express';
import request from 'supertest';
import { afterAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { isUniqueViolation, mapDatabaseError } from '../src/db/errors.js';
import { requireOwned } from '../src/db/ownership.js';
import { createDatabaseProbe, createPrismaClient } from '../src/db/prisma.js';
import { Prisma } from '../src/generated/prisma/client.js';
import { createErrorHandler } from '../src/middleware/error-handler.js';
import { requestId } from '../src/middleware/request-id.js';
import { createRecordingLogger } from './helpers.js';

function knownError(code: string, meta?: Record<string, unknown>) {
  return new Prisma.PrismaClientKnownRequestError(`Invalid invocation at /secret/path.ts ${code}`, {
    code,
    clientVersion: '7.10.1',
    meta,
  });
}

describe('mapDatabaseError', () => {
  it.each(['P1000', 'P1001', 'P1002', 'P1017', 'P2024'])('maps %s to 503', (code) => {
    expect(mapDatabaseError(knownError(code))).toMatchObject({
      status: 503,
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database is unavailable',
    });
  });

  it('maps a raw-query failure whose driver cause is DatabaseNotReachable to 503', () => {
    const error = knownError('P2010', {
      driverAdapterError: { cause: { kind: 'DatabaseNotReachable', host: '10.0.0.5' } },
    });
    expect(mapDatabaseError(error)?.status).toBe(503);
  });

  it('maps P2025 to a generic 404', () => {
    expect(mapDatabaseError(knownError('P2025'))).toMatchObject({
      status: 404,
      code: 'RESOURCE_NOT_FOUND',
    });
  });

  it.each(['P2002', 'P2003', 'P2039'])('leaves constraint violation %s to services', (code) => {
    expect(mapDatabaseError(knownError(code))).toBeNull();
  });

  it('ignores non-Prisma errors', () => {
    expect(mapDatabaseError(new Error('boom'))).toBeNull();
    expect(mapDatabaseError('boom')).toBeNull();
  });
});

describe('isUniqueViolation', () => {
  const error = knownError('P2002', {
    driverAdapterError: { cause: { constraint: { index: 'sessions_token_hash_key' } } },
  });

  it('matches any or one specific constraint', () => {
    expect(isUniqueViolation(error)).toBe(true);
    expect(isUniqueViolation(error, 'sessions_token_hash_key')).toBe(true);
    expect(isUniqueViolation(error, 'users_pkey')).toBe(false);
    expect(isUniqueViolation(knownError('P2003'))).toBe(false);
  });
});

describe('requireOwned', () => {
  const row = { id: 'p1', userId: 'alice' };

  it('returns rows owned by the caller', () => {
    expect(requireOwned(row, 'alice')).toBe(row);
  });

  it('reports foreign and missing rows identically', () => {
    const foreign = () => requireOwned(row, 'bob', 'PLAYLIST_NOT_FOUND');
    const missing = () => requireOwned(null, 'bob', 'PLAYLIST_NOT_FOUND');
    expect(foreign).toThrow('Resource not found');
    expect(missing).toThrow('Resource not found');
    for (const attempt of [foreign, missing]) {
      try {
        attempt();
      } catch (error) {
        expect(error).toMatchObject({ status: 404, code: 'PLAYLIST_NOT_FOUND' });
      }
    }
  });
});

describe('database unavailable', () => {
  // Nothing listens on port 1: real connection failure without needing Docker.
  const unreachableUrl = 'postgresql://melofy:hunter2@127.0.0.1:1/melofy_dev';
  const db = createPrismaClient(unreachableUrl);

  afterAll(async () => {
    await db.$disconnect();
  });

  it('health reports degraded without leaking the connection string', async () => {
    const app = createApp({
      config: loadConfig({ NODE_ENV: 'test' }),
      logger: createRecordingLogger().logger,
      db,
      databaseProbe: createDatabaseProbe(db, 1_500),
    });

    const res = await request(app).get('/api/v1/health');

    expect(res.status).toBe(200);
    expect(res.body.data).toMatchObject({
      status: 'degraded',
      readiness: { catalog: 'ready', database: 'unavailable' },
    });
    expect(res.text).not.toContain('hunter2');
    expect(res.text).not.toContain('127.0.0.1:1');
  });

  it('a failing query becomes 503 SERVICE_UNAVAILABLE without leaking details', async () => {
    const { logger, entries } = createRecordingLogger();
    const app = express();
    app.use(requestId);
    app.get('/users', async (_req, res) => {
      res.json(await db.user.findMany());
    });
    app.use(createErrorHandler({ logger, logStack: false }));

    const res = await request(app).get('/users');

    expect(res.status).toBe(503);
    expect(res.body.error).toEqual({
      code: 'SERVICE_UNAVAILABLE',
      message: 'Database is unavailable',
    });
    expect(res.text).not.toMatch(/hunter2|127\.0\.0\.1|melofy_dev|prisma/i);
    expect(JSON.stringify(entries)).not.toMatch(/hunter2|127\.0\.0\.1:1/);
    expect(entries[0]?.fields.errorName).toBe('PrismaClientKnownRequestError');
  });
});
