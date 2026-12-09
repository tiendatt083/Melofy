import type { UserRole } from '@melofy/shared';
import type { Express } from 'express';
import request from 'supertest';
import { type AppDependencies, createApp } from '../../src/app.js';
import { type AppConfig, loadConfig } from '../../src/config/env.js';
import type { Database } from '../../src/db/prisma.js';
import { createSession } from '../../src/features/auth/session.service.js';
import { createRecordingLogger } from '../helpers.js';
import { createUser } from './factories.js';

export const APP_URL = 'http://127.0.0.1:5173';

export function testConfig(overrides: Record<string, string> = {}): AppConfig {
  return loadConfig({ NODE_ENV: 'test', APP_URL, ...overrides });
}

export function testApp(
  db: Database,
  deps: Partial<Omit<AppDependencies, 'config' | 'db'>> = {},
): Express {
  return createApp({
    config: testConfig(),
    logger: createRecordingLogger().logger,
    db,
    ...deps,
  });
}

export interface Actor {
  userId: string;
  displayName: string;
  role: UserRole;
  cookie: string;
  csrf: string;
}

/** A signed-in user of the given role, with a real DB session (no HTTP round trip). */
export async function signIn(
  db: Database,
  role: UserRole = 'USER',
  displayName?: string,
): Promise<Actor> {
  const user = await createUser(db, { role, displayName });
  const { token, context } = await createSession(db, user.id);
  return {
    userId: user.id,
    displayName: user.displayName,
    role,
    cookie: `melofy_sid=${token}`,
    csrf: context.csrfToken,
  };
}

type Method = 'get' | 'post' | 'put' | 'patch' | 'delete';

/** Request as `actor` (or a Guest); mutations carry Origin + CSRF like the web app does. */
export function as(app: Express, actor: Actor | null, method: Method, path: string) {
  const req = request(app)[method](path);
  if (!actor) return req;
  req.set('Cookie', actor.cookie);
  if (method !== 'get') req.set('Origin', APP_URL).set('X-CSRF-Token', actor.csrf);
  return req;
}
