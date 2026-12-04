const LOCAL_HOSTS = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

/**
 * Destructive test setup (migrate, truncate) may only target a local `*_test` database.
 * The error names host and database only; credentials are never printed.
 */
export function assertSafeTestDatabaseUrl(raw: string | undefined): string {
  if (!raw) throw new Error('Integration tests need DATABASE_URL or TEST_DATABASE_URL');
  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new Error('Test database URL is not a valid URL');
  }
  const database = decodeURIComponent(url.pathname.replace(/^\//, ''));
  const isPostgres = url.protocol === 'postgres:' || url.protocol === 'postgresql:';
  if (!isPostgres || !LOCAL_HOSTS.has(url.hostname) || !database.endsWith('_test')) {
    throw new Error(
      `Refusing destructive test setup on host "${url.hostname}" database "${database}": ` +
        'a local *_test PostgreSQL database is required',
    );
  }
  return raw;
}
