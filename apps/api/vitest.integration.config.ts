import { defineConfig } from 'vitest/config';

// Local compose test database (DEC-003). Override with TEST_DATABASE_URL.
const LOCAL_TEST_DATABASE_URL = 'postgresql://melofy:melofy_local_only@127.0.0.1:5433/melofy_test';

export default defineConfig({
  test: {
    include: ['tests/integration/**/*.test.ts'],
    globalSetup: ['tests/integration/global-setup.ts'],
    // One shared database: run files serially so per-test truncation cannot race.
    fileParallelism: false,
    hookTimeout: 60_000,
    env: {
      NODE_ENV: 'test',
      DATABASE_URL: process.env.TEST_DATABASE_URL ?? LOCAL_TEST_DATABASE_URL,
    },
  },
});
