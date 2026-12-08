import { Router } from 'express';
import type { AppConfig } from '../../config/env.js';
import type { Database } from '../../db/prisma.js';
import { requireCsrf, requireSession } from '../../middleware/auth.js';
import { type AuthControllerDeps, createAuthController } from './auth.controller.js';
import { isDevDemoAuthEnabled } from './auth.service.js';

/** Mounted at `/api/v1/auth`. Every response, errors included, is `Cache-Control: no-store`. */
export function createAuthRouter(
  config: AppConfig,
  db: Database | null,
  deps: AuthControllerDeps,
): Router {
  const router = Router();
  const controller = createAuthController(config, db, deps);
  const session = requireSession(db, config.NODE_ENV === 'production');
  const csrf = requireCsrf(config.APP_URL);

  router.use((_req, res, next) => {
    res.setHeader('Cache-Control', 'no-store');
    next();
  });
  router.get('/providers', controller.providers);
  router.get('/google', controller.googleStart);
  router.get('/google/callback', controller.googleCallback);
  // Not registered at all when disabled, so it answers the same 404 as any unknown route.
  if (isDevDemoAuthEnabled(config)) router.post('/dev-demo', controller.devDemo);
  router.get('/me', session, controller.me);
  router.post('/logout', session, csrf, controller.signOut);
  return router;
}
