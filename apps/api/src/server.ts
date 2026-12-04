import { createApp } from './app.js';
import { type AppConfig, loadConfig } from './config/env.js';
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

const server = createApp({ config }).listen(config.PORT, config.HOST, (error) => {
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
  server.close(() => process.exit(0));
}

process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
