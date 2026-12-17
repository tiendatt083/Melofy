import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/env.js';

describe('loadConfig', () => {
  it('applies demo-first defaults when nothing is set', () => {
    expect(loadConfig({})).toEqual({
      NODE_ENV: 'development',
      HOST: '127.0.0.1',
      PORT: 3001,
      APP_URL: 'http://127.0.0.1:5173',
      JSON_BODY_LIMIT: '100kb',
      ENABLE_GOOGLE_AUTH: false,
      DEV_DEMO_AUTH: false,
      STORAGE_DRIVER: 'local',
      S3_REGION: 'auto',
      TRUST_PROXY: 0,
    });
  });

  it('parses explicit values and boolean flags', () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      PORT: '65535',
      DATABASE_URL: 'postgresql://localhost:5432/melofy_test',
      ENABLE_GOOGLE_AUTH: 'true',
      DEV_DEMO_AUTH: 'true',
    });

    expect(config.PORT).toBe(65_535);
    expect(config.DATABASE_URL).toBe('postgresql://localhost:5432/melofy_test');
    expect(config.ENABLE_GOOGLE_AUTH).toBe(true);
    expect(config.DEV_DEMO_AUTH).toBe(true);
  });

  it('parses ADMIN_EMAILS into a trimmed, lowercased list', () => {
    expect(loadConfig({ ADMIN_EMAILS: ' A@x.com, ,B@Y.com ' }).ADMIN_EMAILS).toEqual([
      'a@x.com',
      'b@y.com',
    ]);
    expect(loadConfig({}).ADMIN_EMAILS).toBeUndefined();
  });

  it('treats empty strings as unset', () => {
    const config = loadConfig({ DATABASE_URL: '', PORT: '', ENABLE_GOOGLE_AUTH: '' });

    expect(config.DATABASE_URL).toBeUndefined();
    expect(config.PORT).toBe(3001);
    expect(config.ENABLE_GOOGLE_AUTH).toBe(false);
  });

  it.each(['0', '65536', 'abc', '3001.5'])('rejects PORT=%s', (port) => {
    expect(() => loadConfig({ PORT: port })).toThrow(/^Invalid environment configuration: PORT$/);
  });

  it.each([
    ['NODE_ENV', 'staging'],
    ['APP_URL', 'javascript:alert(1)'],
    ['APP_URL', 'not a url'],
    ['JSON_BODY_LIMIT', '10gb'],
    ['ENABLE_GOOGLE_AUTH', 'yes'],
  ])('rejects %s=%s', (key, value) => {
    expect(() => loadConfig({ [key]: value })).toThrow(key);
  });

  it('never echoes invalid values in the error message', () => {
    const secretish = 'sk-live-should-never-appear';
    expect(() => loadConfig({ ENABLE_GOOGLE_AUTH: secretish, PORT: secretish })).toThrow(
      /^Invalid environment configuration: [A-Z_, ]+$/,
    );
  });

  it('requires every S3 setting when STORAGE_DRIVER=s3, naming keys only', () => {
    expect(() => loadConfig({ STORAGE_DRIVER: 's3', S3_BUCKET: 'b' })).toThrow(
      'Invalid environment configuration: S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, MEDIA_PUBLIC_BASE_URL',
    );
    const config = loadConfig({
      STORAGE_DRIVER: 's3',
      S3_BUCKET: 'b',
      S3_ACCESS_KEY_ID: 'k',
      S3_SECRET_ACCESS_KEY: 's',
      MEDIA_PUBLIC_BASE_URL: 'https://cdn.example.com',
    });
    expect(config.STORAGE_DRIVER).toBe('s3');
    expect(() => loadConfig({ MEDIA_PUBLIC_BASE_URL: 'http://cdn.example.com' })).toThrow(
      'MEDIA_PUBLIC_BASE_URL',
    );
  });

  const production = {
    NODE_ENV: 'production',
    APP_URL: 'https://melofy.example.com',
    DATABASE_URL: 'postgresql://u:p@db.example.com:5432/melofy',
  };

  it('forbids DEV_DEMO_AUTH in production', () => {
    expect(() => loadConfig({ ...production, DEV_DEMO_AUTH: 'true' })).toThrow('DEV_DEMO_AUTH');
    expect(loadConfig(production).DEV_DEMO_AUTH).toBe(false);
  });

  it('requires DATABASE_URL and an https APP_URL in production', () => {
    expect(() => loadConfig({ NODE_ENV: 'production' })).toThrow(
      'Invalid environment configuration: APP_URL, DATABASE_URL',
    );
    expect(() => loadConfig({ ...production, APP_URL: 'http://melofy.example.com' })).toThrow(
      /: APP_URL$/,
    );
    expect(loadConfig(production).APP_URL).toBe('https://melofy.example.com');
  });
});
