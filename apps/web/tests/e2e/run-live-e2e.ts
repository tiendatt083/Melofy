import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '../../../..');
const API_DIR = path.join(REPO_ROOT, 'apps/api');
const WEB_DIR = path.join(REPO_ROOT, 'apps/web');

const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

function assertSafeTestDatabaseUrl(raw: string | undefined): string {
  if (!raw) throw new Error('TEST_DATABASE_URL is required');
  const url = new URL(raw);
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  const isPostgres = url.protocol === 'postgres:' || url.protocol === 'postgresql:';
  if (!isPostgres || !LOCAL_HOSTS.has(url.hostname) || !database.endsWith('_test')) {
    throw new Error(
      `Refusing live test run on host "${url.hostname}" database "${database}": a local *_test PostgreSQL database is required`,
    );
  }
  return raw;
}

const TEST_DB_URL = assertSafeTestDatabaseUrl(
  process.env.TEST_DATABASE_URL ??
    'postgresql://melofy:melofy_local_only@127.0.0.1:5432/melofy_test',
);

const API_PORT = process.env.MELOFY_LIVE_API_PORT ?? '3101';
const WEB_PORT = process.env.MELOFY_WEB_PORT ?? '5174';

function waitForUrl(url: string, maxRetries = 60): Promise<number | undefined> {
  return new Promise((resolve, reject) => {
    const attempt = (left: number) => {
      http
        .get(url, (res) => {
          res.resume();
          resolve(res.statusCode);
        })
        .on('error', (err) => {
          if (left <= 0) {
            reject(err);
          } else {
            setTimeout(() => attempt(left - 1), 250);
          }
        });
    };
    attempt(maxRetries);
  });
}

function killTree(pid: number | undefined): void {
  if (!pid) return;
  if (process.platform === 'win32') {
    try {
      execFileSync('taskkill', ['/pid', String(pid), '/T', '/F'], { stdio: 'ignore' });
    } catch {
      // ignore cleanup failures
    }
  } else {
    try {
      process.kill(pid, 'SIGTERM');
    } catch {
      // ignore cleanup failures
    }
  }
}

async function main(): Promise<void> {
  const uploadDir = mkdtempSync(path.join(tmpdir(), 'melofy-live-e2e-'));

  execFileSync('npx', ['prisma', 'migrate', 'deploy'], {
    cwd: API_DIR,
    env: { ...process.env, DATABASE_URL: TEST_DB_URL },
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  execFileSync('npx', ['tsx', 'tests/integration/reset-db.ts'], {
    cwd: API_DIR,
    env: { ...process.env, NODE_ENV: 'test', DATABASE_URL: TEST_DB_URL },
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });
  execFileSync('npx', ['prisma', 'db', 'seed'], {
    cwd: API_DIR,
    env: { ...process.env, NODE_ENV: 'test', DATABASE_URL: TEST_DB_URL },
    stdio: 'inherit',
    shell: process.platform === 'win32',
  });

  const apiProc = spawn('node', ['dist/server.js'], {
    cwd: API_DIR,
    env: {
      ...process.env,
      NODE_ENV: 'development',
      HOST: '127.0.0.1',
      PORT: API_PORT,
      APP_URL: `http://127.0.0.1:${WEB_PORT}`,
      DATABASE_URL: TEST_DB_URL,
      DEV_DEMO_AUTH: 'true',
      ENABLE_GOOGLE_AUTH: 'false',
      STORAGE_DRIVER: 'local',
      UPLOAD_DIR: uploadDir,
    },
    stdio: 'inherit',
  });

  const webProc = spawn(
    'npx',
    ['vite', '--host', '127.0.0.1', '--port', WEB_PORT, '--bypass-lock'],
    {
      cwd: WEB_DIR,
      env: {
        ...process.env,
        MELOFY_WEB_PORT: WEB_PORT,
        MELOFY_API_PROXY_TARGET: `http://127.0.0.1:${API_PORT}`,
      },
      stdio: 'inherit',
      shell: process.platform === 'win32',
    },
  );

  try {
    await waitForUrl(`http://127.0.0.1:${API_PORT}/api/v1/health`);
    await waitForUrl(`http://127.0.0.1:${WEB_PORT}/`);

    execFileSync('npx', ['playwright', 'test', '--config=playwright.live.config.ts'], {
      cwd: WEB_DIR,
      env: {
        ...process.env,
        MELOFY_LIVE_E2E: 'true',
        MELOFY_WEB_PORT: WEB_PORT,
      },
      stdio: 'inherit',
      shell: process.platform === 'win32',
    });
  } finally {
    killTree(webProc.pid);
    killTree(apiProc.pid);
    rmSync(uploadDir, { recursive: true, force: true });
  }
}

main().catch((err: unknown) => {
  console.error(err);
  process.exit(1);
});
