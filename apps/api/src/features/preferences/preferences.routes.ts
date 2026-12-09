import { PreferencesPatchSchema, type PreferencesDto } from '@melofy/shared';
import { type RequestHandler, Router } from 'express';
import type { FeatureDeps } from '../../lib/deps.js';
import { noStore, ok } from '../../lib/http.js';
import { createGuards, requireDb, sessionOf } from '../../middleware/auth.js';

/** Mounted at `/api/v1/preferences`. */
export function createPreferencesRouter({ config, db }: FeatureDeps): Router {
  const router = Router();
  const guard = createGuards(config, db);

  const read: RequestHandler = async (_req, res) => {
    const row = await requireDb(db).userPreferences.findUnique({
      where: { userId: sessionOf(res).userId },
    });
    // ponytail: a missing row reads as the schema default; PATCH creates it.
    const dto: PreferencesDto = row
      ? { theme: row.theme, updatedAt: row.updatedAt.toISOString() }
      : { theme: 'SYSTEM' };
    res.json(ok(dto));
  };
  const update: RequestHandler = async (req, res) => {
    const { theme } = PreferencesPatchSchema.parse(req.body ?? {});
    const userId = sessionOf(res).userId;
    const row = await requireDb(db).userPreferences.upsert({
      where: { userId },
      create: { userId, theme },
      update: { theme },
    });
    res.json(ok<PreferencesDto>({ theme: row.theme, updatedAt: row.updatedAt.toISOString() }));
  };

  router.use(noStore, guard.session);
  router.get('/', read);
  router.patch('/', guard.csrf, update);
  return router;
}
