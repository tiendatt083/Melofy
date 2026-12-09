import { readFileSync } from 'node:fs';
import { mkdtemp, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MELOFY_LIMITS } from '@melofy/shared';
import express from 'express';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';
import { loadConfig } from '../src/config/env.js';
import { validateAudio, validateCover } from '../src/features/storage/media.validation.js';
import {
  LocalStorage,
  removeMedia,
  S3Storage,
  SEED_MEDIA_DIR,
} from '../src/features/storage/storage.service.js';
import { parseUpload, uploadedFile } from '../src/features/storage/upload.js';
import { createErrorHandler } from '../src/middleware/error-handler.js';
import { createRecordingLogger } from './helpers.js';

const SEED_FILE = join(SEED_MEDIA_DIR, 'demo-track-001.mp3');
// 1x1 transparent PNG.
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);
const HTML = Buffer.from('<!doctype html><script>alert(1)</script>'.padEnd(64, ' '));
const EXE = Buffer.concat([Buffer.from('MZ'), Buffer.alloc(62)]);

const mp3 = readFileSync(SEED_FILE);
let uploadRoot: string;

beforeAll(async () => {
  uploadRoot = await mkdtemp(join(tmpdir(), 'melofy-uploads-'));
});
afterAll(async () => {
  await rm(uploadRoot, { recursive: true, force: true });
});

const file = (buffer: Buffer, mimetype: string) => ({ buffer, mimetype, size: buffer.length });

describe('validateAudio', () => {
  it('accepts a real MP3 and reads its duration from the file', async () => {
    const audio = await validateAudio(file(mp3, 'audio/mpeg'));
    expect(audio).toMatchObject({ ext: 'mp3', contentType: 'audio/mpeg' });
    expect(audio.durationMs).toBeGreaterThan(19_000);
    expect(audio.durationMs).toBeLessThan(21_000);
  });

  it.each([
    ['HTML renamed to .mp3', HTML, 'audio/mpeg'],
    ['Windows executable', EXE, 'audio/mpeg'],
    ['MP3 bytes declared as WAV', mp3, 'audio/wav'],
    ['MP3 bytes declared as text', mp3, 'text/html'],
    [
      'ID3 header with no audio frames',
      Buffer.concat([Buffer.from('ID3'), Buffer.alloc(100)]),
      'audio/mpeg',
    ],
  ])('rejects %s with 400 INVALID_MEDIA_FILE', async (_label, buffer, mimetype) => {
    await expect(validateAudio(file(buffer, mimetype))).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_MEDIA_FILE',
    });
  });

  it('rejects an oversized audio file with 413', async () => {
    const big = {
      buffer: mp3,
      mimetype: 'audio/mpeg',
      size: MELOFY_LIMITS.MAX_AUDIO_SIZE_BYTES + 1,
    };
    await expect(validateAudio(big)).rejects.toMatchObject({ status: 413 });
  });
});

describe('validateCover', () => {
  it('accepts a PNG and rejects spoofed or oversized images', () => {
    expect(validateCover(file(PNG, 'image/png'))).toEqual({ ext: 'png', contentType: 'image/png' });
    expect(() => validateCover(file(PNG, 'image/jpeg'))).toThrow('Cover must be');
    expect(() => validateCover(file(HTML, 'image/png'))).toThrow('Cover must be');
    expect(() =>
      validateCover({ ...file(PNG, 'image/png'), size: MELOFY_LIMITS.MAX_COVER_SIZE_BYTES + 1 }),
    ).toThrow('too large');
  });
});

describe('LocalStorage', () => {
  it('writes under <root>/<kind>/<uuid>.<ext> and deletes only its own objects', async () => {
    const storage = new LocalStorage(uploadRoot);
    const stored = await storage.put('audio', mp3, 'mp3');
    expect(stored.key).toMatch(/^audio\/[0-9a-f-]{36}\.mp3$/);
    expect(stored.url).toBe(`/api/v1/media/uploads/${stored.key}`);
    expect((await stat(join(uploadRoot, stored.key))).size).toBe(mp3.length);

    await storage.deleteByUrl('/api/v1/media/seed/demo-track-001.mp3');
    await storage.deleteByUrl('/api/v1/media/uploads/../../package.json');
    await expect(stat(SEED_FILE)).resolves.toBeDefined();

    await storage.deleteByUrl(stored.url);
    await expect(stat(join(uploadRoot, stored.key))).rejects.toThrow();
  });

  it('removeMedia logs and swallows storage failures', async () => {
    const { logger, entries } = createRecordingLogger();
    const failing = {
      put: async () => ({ key: '', url: '' }),
      deleteByUrl: async () => {
        throw new Error('disk gone');
      },
    };
    await expect(removeMedia(failing, ['/a', null, '/a'], logger)).resolves.toBeUndefined();
    expect(entries).toEqual([
      { level: 'error', event: 'storage.delete_failed', fields: { errorName: 'Error' } },
    ]);
  });
});

describe('S3Storage', () => {
  it('puts with content type under a CDN URL and deletes only keys it owns', async () => {
    const sent: { name: string; input: Record<string, unknown> }[] = [];
    const client = {
      send: async (command: { constructor: { name: string }; input: object }) => {
        sent.push({
          name: command.constructor.name,
          input: command.input as Record<string, unknown>,
        });
        return {};
      },
    };
    const storage = new S3Storage({
      bucket: 'melofy-media',
      publicBaseUrl: 'https://cdn.example.com/',
      client: client as never,
    });

    const stored = await storage.put('covers', PNG, 'png', 'image/png');
    expect(stored.url).toBe(`https://cdn.example.com/${stored.key}`);
    expect(sent[0]).toMatchObject({
      name: 'PutObjectCommand',
      input: { Bucket: 'melofy-media', Key: stored.key, ContentType: 'image/png' },
    });

    await storage.deleteByUrl('https://evil.example.com/covers/x.png');
    await storage.deleteByUrl('https://cdn.example.com/secrets/config.json');
    await storage.deleteByUrl(stored.url);
    expect(sent.map((entry) => entry.name)).toEqual(['PutObjectCommand', 'DeleteObjectCommand']);
    expect(sent[1]!.input).toEqual({ Bucket: 'melofy-media', Key: stored.key });
  });
});

describe('media streaming', () => {
  const app = () =>
    createApp({
      config: loadConfig({ NODE_ENV: 'test' }),
      logger: createRecordingLogger().logger,
      storage: new LocalStorage(uploadRoot),
    });

  it('serves the full seed file with Accept-Ranges and nosniff', async () => {
    const res = await request(app()).get('/api/v1/media/seed/demo-track-001.mp3').buffer(true);
    expect(res.status).toBe(200);
    expect(res.headers['accept-ranges']).toBe('bytes');
    expect(res.headers['content-type']).toBe('audio/mpeg');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(Number(res.headers['content-length'])).toBe(mp3.length);
  });

  it('answers a Range request with 206 and the exact byte slice', async () => {
    const res = await request(app())
      .get('/api/v1/media/seed/demo-track-001.mp3')
      .set('Range', 'bytes=100-199')
      .buffer(true)
      .parse((response, done) => {
        const chunks: Buffer[] = [];
        response.on('data', (chunk: Buffer) => chunks.push(chunk));
        response.on('end', () => done(null, Buffer.concat(chunks)));
      });
    expect(res.status).toBe(206);
    expect(res.headers['content-range']).toBe(`bytes 100-199/${mp3.length}`);
    expect(res.headers['content-length']).toBe('100');
    expect(Buffer.compare(res.body as Buffer, mp3.subarray(100, 200))).toBe(0);
  });

  it('answers an unsatisfiable range with 416', async () => {
    const res = await request(app())
      .get('/api/v1/media/seed/demo-track-001.mp3')
      .set('Range', `bytes=${mp3.length + 10}-`);
    expect(res.status).toBe(416);
  });

  it.each([
    '/api/v1/media/seed/..%2F..%2Fpackage.json',
    '/api/v1/media/seed/%2e%2e%2fpackage.json',
    '/api/v1/media/seed/.env',
    '/api/v1/media/seed/README.md',
    '/api/v1/media/seed/missing.mp3',
    '/api/v1/media/uploads/secrets/x.mp3',
    '/api/v1/media/uploads/audio/..%2F..%2Fpackage.json',
  ])('rejects %s with 404 without leaking files', async (path) => {
    const res = await request(app()).get(path);
    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
  });

  it('streams a locally uploaded file with Range support', async () => {
    const stored = await new LocalStorage(uploadRoot).put('audio', mp3, 'mp3');
    const res = await request(app()).get(stored.url).set('Range', 'bytes=0-9');
    expect(res.status).toBe(206);
    expect(res.headers['content-range']).toBe(`bytes 0-9/${mp3.length}`);
  });
});

describe('parseUpload', () => {
  function uploadApp() {
    const app = express();
    app.post('/upload', parseUpload(['audio', 'cover']), async (req, res) => {
      const audio = uploadedFile(req.files, 'audio');
      const cover = uploadedFile(req.files, 'cover');
      const checked = audio ? await validateAudio(audio) : null;
      if (cover) validateCover(cover);
      res.json({ title: req.body.title, durationMs: checked?.durationMs ?? null });
    });
    app.use(createErrorHandler({ logger: createRecordingLogger().logger, logStack: false }));
    return app;
  }

  it('accepts a valid MP3 + cover with text fields', async () => {
    const res = await request(uploadApp())
      .post('/upload')
      .field('title', 'Song')
      .attach('audio', mp3, { filename: 'song.mp3', contentType: 'audio/mpeg' })
      .attach('cover', PNG, { filename: 'cover.png', contentType: 'image/png' });
    expect(res.status).toBe(200);
    expect(res.body.title).toBe('Song');
    expect(res.body.durationMs).toBeGreaterThan(19_000);
  });

  it('rejects a spoofed upload, an unexpected file field and an oversized file', async () => {
    const spoofed = await request(uploadApp())
      .post('/upload')
      .attach('audio', HTML, { filename: 'song.mp3', contentType: 'audio/mpeg' });
    expect(spoofed.status).toBe(400);
    expect(spoofed.body.error.code).toBe('INVALID_MEDIA_FILE');

    const extra = await request(uploadApp())
      .post('/upload')
      .attach('script', HTML, { filename: 'x.html', contentType: 'text/html' });
    expect(extra.status).toBe(400);
    expect(extra.body.error.code).toBe('VALIDATION_ERROR');

    const huge = await request(uploadApp())
      .post('/upload')
      .attach('audio', Buffer.alloc(MELOFY_LIMITS.MAX_AUDIO_SIZE_BYTES + 1), {
        filename: 'big.mp3',
        contentType: 'audio/mpeg',
      });
    expect(huge.status).toBe(413);
    expect(huge.body.error.code).toBe('PAYLOAD_TOO_LARGE');
  });
});
