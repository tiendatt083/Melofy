import type { ApiSuccess, HealthDto } from '@melofy/shared';
import type { RequestHandler } from 'express';
import { type DatabaseProbe, getHealth } from './health.service.js';

export function createHealthController(databaseProbe: DatabaseProbe | null): RequestHandler {
  return async (_req, res) => {
    const body: ApiSuccess<HealthDto> = { success: true, data: await getHealth(databaseProbe) };
    res.setHeader('Cache-Control', 'no-store');
    res.json(body);
  };
}
