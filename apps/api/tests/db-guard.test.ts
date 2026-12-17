import { describe, expect, it } from 'vitest';
import { assertSafeTestDatabaseUrl } from './integration/db-guard.js';

describe('assertSafeTestDatabaseUrl', () => {
  it.each([
    'postgresql://melofy:pw@127.0.0.1:5433/melofy_test',
    'postgres://u@localhost/app_test',
    'postgresql://u@[::1]:5432/x_test',
  ])('accepts local *_test database %s', (url) => {
    expect(assertSafeTestDatabaseUrl(url)).toBe(url);
  });

  it.each([
    ['dev database', 'postgresql://melofy:pw@127.0.0.1:5433/melofy_dev'],
    ['remote host', 'postgresql://melofy:pw@db.neon.tech/melofy_test'],
    ['test as prefix only', 'postgresql://u@localhost/test_melofy'],
    ['non-postgres scheme', 'mysql://u@localhost/melofy_test'],
  ])('rejects %s', (_label, url) => {
    expect(() => assertSafeTestDatabaseUrl(url)).toThrow(/Refusing destructive test setup/);
  });

  it('rejects missing or malformed URLs', () => {
    expect(() => assertSafeTestDatabaseUrl(undefined)).toThrow(/need DATABASE_URL/);
    expect(() => assertSafeTestDatabaseUrl('not a url')).toThrow(/not a valid URL/);
  });

  it('never includes credentials in the refusal message', () => {
    expect(() =>
      assertSafeTestDatabaseUrl('postgresql://melofy:hunter2@prod.example.com/melofy'),
    ).toThrow(/^(?!.*hunter2).*$/);
  });
});
