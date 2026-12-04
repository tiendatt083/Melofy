import { Router } from 'express';
import { createHealthController } from './health.controller.js';
import type { DatabaseProbe } from './health.service.js';

export function createHealthRouter(databaseProbe: DatabaseProbe | null): Router {
  const router = Router();
  router.get('/health', createHealthController(databaseProbe));
  return router;
}
