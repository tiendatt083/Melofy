import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Prisma } from '../generated/prisma/client.js';
import type { DatabaseProbe } from '../features/health/health.service.js';

export type Database = PrismaClient;
/** Either the root client or an interactive transaction; repositories accept both. */
export type DbClient = PrismaClient | Prisma.TransactionClient;

const CONNECTION_TIMEOUT_MS = 5_000;
const PROBE_TIMEOUT_MS = 2_000;

/**
 * One client per process (created in server.ts / the serverless entry, injected into the app).
 * Pooling plan: node-postgres pool (default max 10) locally; in serverless production point
 * DATABASE_URL at the provider's pooled endpoint (e.g. Neon `-pooler`) so short-lived
 * instances do not exhaust Postgres connections.
 */
export function createPrismaClient(connectionString: string): Database {
  return new PrismaClient({
    adapter: new PrismaPg({ connectionString, connectionTimeoutMillis: CONNECTION_TIMEOUT_MS }),
  });
}

/** Readiness probe for /health: true when `SELECT 1` answers within the timeout. */
export function createDatabaseProbe(db: Database, timeoutMs = PROBE_TIMEOUT_MS): DatabaseProbe {
  return () => {
    const timeout = new Promise<boolean>((resolve) => {
      setTimeout(() => resolve(false), timeoutMs).unref();
    });
    const query = db.$queryRaw`SELECT 1`.then(() => true);
    return Promise.race([query, timeout]);
  };
}
