import { createApp } from './app.js';
import { type AppConfig, loadConfig } from './config/env.js';
import { createDatabaseProbe, createPrismaClient } from './db/prisma.js';
import { consoleLogger } from './lib/logger.js';

let config: AppConfig;
try {
  config = loadConfig();
} catch (error) {
  // loadConfig messages contain variable names only, never values.
  consoleLogger.error('config.invalid', {
    message: error instanceof Error ? error.message : 'Invalid environment configuration',
  });
  process.exit(1);
}

const db = config.DATABASE_URL ? createPrismaClient(config.DATABASE_URL) : null;
const app = createApp({ config, db, databaseProbe: db ? createDatabaseProbe(db) : null });

const server = app.listen(config.PORT, config.HOST, (error) => {
  if (error) {
    consoleLogger.error('server.listen_failed', { errorName: error.name, port: config.PORT });
    process.exit(1);
  }
  consoleLogger.info('server.listening', {
    url: `http://${config.HOST}:${config.PORT}`,
    nodeEnv: config.NODE_ENV,
  });
});

function shutdown(signal: NodeJS.Signals): void {
  consoleLogger.info('server.shutdown', { signal });
  server.close(() => {
    void (db ? db.$disconnect() : Promise.resolve()).finally(() => process.exit(0));
  });
}

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
