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
      ENABLE_SPOTIFY_AUTH: false,
      ENABLE_SPOTIFY_CATALOG: false,
      DEV_DEMO_AUTH: false,
    });
  });

  it('parses explicit values and boolean flags', () => {
    const config = loadConfig({
      NODE_ENV: 'test',
      PORT: '65535',
      DATABASE_URL: 'postgresql://localhost:5432/melofy_test',
      ENABLE_SPOTIFY_CATALOG: 'true',
      DEV_DEMO_AUTH: 'true',
    });

    expect(config.PORT).toBe(65_535);
    expect(config.DATABASE_URL).toBe('postgresql://localhost:5432/melofy_test');
    expect(config.ENABLE_SPOTIFY_CATALOG).toBe(true);
    expect(config.DEV_DEMO_AUTH).toBe(true);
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
    expect(() => loadConfig({ ENABLE_SPOTIFY_AUTH: secretish, PORT: secretish })).toThrow(
      /^Invalid environment configuration: [A-Z_, ]+$/,
    );
  });

  it('forbids DEV_DEMO_AUTH in production', () => {
    expect(() => loadConfig({ NODE_ENV: 'production', DEV_DEMO_AUTH: 'true' })).toThrow(
      'DEV_DEMO_AUTH',
    );
    expect(loadConfig({ NODE_ENV: 'production' }).DEV_DEMO_AUTH).toBe(false);
  });
});
