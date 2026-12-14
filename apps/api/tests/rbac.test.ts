import type { Request, Response } from 'express';
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import type { Database } from '../src/db/prisma.js';
import { deriveCsrfToken, type SessionContext } from '../src/features/auth/session.service.js';
import { AppError } from '../src/lib/app-error.js';
import { requireRole } from '../src/middleware/auth.js';
import { createRecordingLogger } from './helpers.js';

function run(role: SessionContext['role'] | null, allowed: Parameters<typeof requireRole>) {
  const auth: SessionContext | undefined = role
    ? {
        sessionId: 's',
        userId: 'u',
        csrfToken: 'c',
        lastAuthenticatedAt: new Date(),
        role,
      }
    : undefined;
  const res = { locals: { auth } } as unknown as Response;
  const next = vi.fn();
  requireRole(...allowed)({} as Request, res, next);
  return next;
}

describe('requireRole', () => {
  it('passes an allowed role through', () => {
    expect(run('ADMIN', ['ADMIN'])).toHaveBeenCalledOnce();
    expect(run('CREATOR', ['CREATOR', 'ADMIN'])).toHaveBeenCalledOnce();
  });

  it('answers 403 FORBIDDEN for a role outside the list', () => {
    for (const [role, allowed] of [
      ['USER', ['CREATOR', 'ADMIN']],
      ['CREATOR', ['ADMIN']],
    ] as const) {
      try {
        run(role, [...allowed]);
        expect.unreachable();
      } catch (error) {
        expect(error).toBeInstanceOf(AppError);
        expect(error).toMatchObject({ status: 403, code: 'FORBIDDEN' });
      }
    }
  });

  it('is a programming error to run it before requireSession', () => {
    expect(() => run(null, ['USER'])).toThrow('requireSession must run before this handler');
  });
});

describe('Admin metadata edit prohibition on /api/v1/creator/*', () => {
  it.each([
    ['artist metadata', '/api/v1/creator/artists/artist-1', { name: 'Hacked Artist' }],
    ['album metadata', '/api/v1/creator/albums/album-1', { title: 'Hacked Album' }],
    ['track metadata', '/api/v1/creator/tracks/track-1', { title: 'Hacked Track' }],
  ])('returns 403 FORBIDDEN when ADMIN tries to PATCH %s', async (_label, path, body) => {
    const config = loadConfig({ NODE_ENV: 'test', APP_URL: 'http://127.0.0.1:5173' });
    const token = 'a'.repeat(43);
    const csrf = deriveCsrfToken(token);
    const fakeDb = {
      session: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'session-admin-1',
          userId: 'user-admin-1',
          expiresAt: new Date(Date.now() + 60_000),
          revokedAt: null,
          lastAuthenticatedAt: new Date(),
          user: { role: 'ADMIN' },
        }),
      },
    } as unknown as Database;

    const app = createApp({ config, logger: createRecordingLogger().logger, db: fakeDb });
    const res = await request(app)
      .patch(path)
      .set('Cookie', `melofy_sid=${token}`)
      .set('Origin', config.APP_URL)
      .set('X-CSRF-Token', csrf)
      .send(body);

    expect(res.status).toBe(403);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });
});
