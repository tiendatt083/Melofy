import pg from 'pg';
import { assertSafeTestDatabaseUrl } from './db-guard.js';

export function createTestPool(): pg.Pool {
  return new pg.Pool({ connectionString: assertSafeTestDatabaseUrl(process.env.DATABASE_URL) });
}

/** Empties every table. Users cascade to all dependents; LOGIN transactions have no user. */
export async function truncateAll(pool: pg.Pool): Promise<void> {
  assertSafeTestDatabaseUrl(process.env.DATABASE_URL);
  await pool.query('TRUNCATE TABLE users, oauth_transactions RESTART IDENTITY CASCADE');
}

/** PostgreSQL SQLSTATE of a failed query, e.g. 23505 unique, 23503 FK, 23514 check. */
export async function sqlState(promise: Promise<unknown>): Promise<string> {
  try {
    await promise;
  } catch (error) {
    if (error instanceof Error && 'code' in error && typeof error.code === 'string') {
      return error.code;
    }
    throw error;
  }
  throw new Error('Expected the query to fail');
}
