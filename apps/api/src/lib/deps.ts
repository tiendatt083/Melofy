import type { AppConfig } from '../config/env.js';
import type { Database } from '../db/prisma.js';
import type { StorageService } from '../features/storage/storage.service.js';
import type { Logger } from './logger.js';

/** What every feature router receives from `createApp`. */
export interface FeatureDeps {
  config: AppConfig;
  db: Database | null;
  storage: StorageService;
  logger: Logger;
}
