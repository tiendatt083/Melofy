import type { Request, Response } from 'express';
import { describe, expect, it, vi } from 'vitest';
import type { SessionContext } from '../src/features/auth/session.service.js';
import { AppError } from '../src/lib/app-error.js';
import { requireRole } from '../src/middleware/auth.js';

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
