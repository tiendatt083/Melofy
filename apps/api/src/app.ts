import express, { type Express } from 'express';
import helmet from 'helmet';
import type { AppConfig } from './config/env.js';
import type { Database } from './db/prisma.js';
import { createAdminRouter } from './features/admin/admin.routes.js';
import { createAuthRouter } from './features/auth/auth.routes.js';
import { createGoogleOidcClient } from './features/auth/google.client.js';
import type { DatabaseProbe } from './features/health/health.service.js';
import { createHealthRouter } from './features/health/health.routes.js';
import { createMusicRouter } from './features/music/music.routes.js';
import { createCreatorRequestsRouter } from './features/creator/creator-requests.routes.js';
import { createStudioRouter } from './features/creator/studio.routes.js';
import { createHistoryRouter } from './features/history/history.routes.js';
import { createLibraryRouter } from './features/library/library.routes.js';
import { createPlaylistsRouter } from './features/playlists/playlists.routes.js';
import { createPreferencesRouter } from './features/preferences/preferences.routes.js';
import { createRecommendationsRouter } from './features/recommendations/recommendations.routes.js';
import { createMediaRouter } from './features/storage/media.routes.js';
import { createUsersRouter } from './features/users/users.routes.js';
import { createStorage, LocalStorage } from './features/storage/storage.service.js';
import { consoleLogger } from './lib/logger.js';
import { createErrorHandler } from './middleware/error-handler.js';
import { notFoundHandler } from './middleware/not-found.js';
import { requestId } from './middleware/request-id.js';

const API_PREFIX = '/api/v1';

interface AppDependencies {
  config: AppConfig;
  db?: Database | null;
  databaseProbe?: DatabaseProbe | null;
}

export function createApp({ config, db = null, databaseProbe = null }: AppDependencies): Express {
  const logger = consoleLogger;
  const googleClient = createGoogleOidcClient();
  const storage = createStorage(config);
  const app = express();
  app.disable('x-powered-by');
  // Behind N proxies, req.ip (rate limits) is the real client and `Secure` cookies work.
  app.set('trust proxy', config.TRUST_PROXY);

  app.use(requestId);
  app.use(helmet());
  app.use(express.json({ limit: config.JSON_BODY_LIMIT }));

  app.use(API_PREFIX, createHealthRouter(databaseProbe));
  app.use(`${API_PREFIX}/auth`, createAuthRouter(config, db, { googleClient, logger }));
  app.use(`${API_PREFIX}/music`, createMusicRouter(db));
  app.use(
    `${API_PREFIX}/media`,
    createMediaRouter(db, storage instanceof LocalStorage ? storage.root : null),
  );

  const deps = { config, db, storage, logger };
  app.use(`${API_PREFIX}/users`, createUsersRouter(deps));
  app.use(`${API_PREFIX}/creator-requests`, createCreatorRequestsRouter(deps));
  app.use(`${API_PREFIX}/creator`, createStudioRouter(deps));
  app.use(`${API_PREFIX}/admin`, createAdminRouter(deps));
  app.use(`${API_PREFIX}/playlists`, createPlaylistsRouter(deps));
  app.use(`${API_PREFIX}/library`, createLibraryRouter(deps));
  app.use(`${API_PREFIX}/history`, createHistoryRouter(deps));
  app.use(`${API_PREFIX}/preferences`, createPreferencesRouter(deps));
  app.use(`${API_PREFIX}/recommendations`, createRecommendationsRouter(deps));

  app.use(notFoundHandler);
  app.use(createErrorHandler({ logger, logStack: config.NODE_ENV === 'development' }));
  return app;
}
