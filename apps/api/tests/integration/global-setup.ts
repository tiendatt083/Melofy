import { execFileSync } from 'node:child_process';
import type { TestProject } from 'vitest/node';
import { assertSafeTestDatabaseUrl } from './db-guard.js';

/** Applies committed migrations to the disposable test database once per run. */
export default function setup(project: TestProject): void {
  const databaseUrl = assertSafeTestDatabaseUrl(project.config.env.DATABASE_URL);
  execFileSync(process.platform === 'win32' ? 'npx.cmd' : 'npx', ['prisma', 'migrate', 'deploy'], {
    // DIRECT_URL too: prisma.config.ts prefers it, so a dev .env value must not win here.
    env: { ...process.env, DATABASE_URL: databaseUrl, DIRECT_URL: databaseUrl },
    stdio: 'pipe',
    shell: process.platform === 'win32',
  });
}
