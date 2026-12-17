import { randomUUID } from 'node:crypto';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { DeleteObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import type { AppConfig } from '../../config/env.js';
import type { Logger } from '../../lib/logger.js';

export type MediaKind = 'audio' | 'covers';

export interface StoredObject {
  /** Bucket/disk key, e.g. `audio/<uuid>.mp3`. */
  key: string;
  /** Value written to `tracks.audio_url` / `cover_url`: relative API path or https CDN URL. */
  url: string;
}

export interface StorageService {
  put(kind: MediaKind, body: Buffer, ext: string, contentType: string): Promise<StoredObject>;
  /** Deletes an object this service created; any other URL (seed, external) is ignored. */
  deleteByUrl(url: string): Promise<void>;
}

/** Keys we generate: `<kind>/<uuid>.<ext>`. Anything else is never deleted or served. */
const KEY_PATTERN = /^(audio|covers)\/[0-9a-f-]{36}\.[a-z0-9]{2,5}$/;

export const LOCAL_MEDIA_PREFIX = '/api/v1/media/uploads/';
export const DEFAULT_UPLOAD_DIR = fileURLToPath(new URL('../../../uploads', import.meta.url));
export const SEED_MEDIA_DIR = fileURLToPath(new URL('../../../storage/seed', import.meta.url));

function newKey(kind: MediaKind, ext: string): string {
  return `${kind}/${randomUUID()}.${ext}`;
}

export function isManagedKey(key: string): boolean {
  return KEY_PATTERN.test(key);
}

export class LocalStorage implements StorageService {
  readonly root: string;

  constructor(root: string = DEFAULT_UPLOAD_DIR) {
    this.root = resolve(root);
  }

  async put(kind: MediaKind, body: Buffer, ext: string): Promise<StoredObject> {
    const key = newKey(kind, ext);
    const file = join(this.root, key);
    await mkdir(dirname(file), { recursive: true });
    await writeFile(file, body, { flag: 'wx' });
    return { key, url: `${LOCAL_MEDIA_PREFIX}${key}` };
  }

  async deleteByUrl(url: string): Promise<void> {
    if (!url.startsWith(LOCAL_MEDIA_PREFIX)) return;
    const key = url.slice(LOCAL_MEDIA_PREFIX.length);
    if (!isManagedKey(key)) return;
    await rm(join(this.root, key), { force: true });
  }
}

export interface S3StorageOptions {
  bucket: string;
  publicBaseUrl: string;
  client: Pick<S3Client, 'send'>;
}

export class S3Storage implements StorageService {
  private readonly bucket: string;
  private readonly baseUrl: string;
  private readonly client: Pick<S3Client, 'send'>;

  constructor({ bucket, publicBaseUrl, client }: S3StorageOptions) {
    this.bucket = bucket;
    this.baseUrl = publicBaseUrl.replace(/\/+$/, '');
    this.client = client;
  }

  async put(
    kind: MediaKind,
    body: Buffer,
    ext: string,
    contentType: string,
  ): Promise<StoredObject> {
    const key = newKey(kind, ext);
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: 'public, max-age=31536000, immutable',
      }),
    );
    return { key, url: `${this.baseUrl}/${key}` };
  }

  async deleteByUrl(url: string): Promise<void> {
    if (!url.startsWith(`${this.baseUrl}/`)) return;
    const key = url.slice(this.baseUrl.length + 1);
    if (!isManagedKey(key)) return;
    await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
  }
}

export function createStorage(config: AppConfig): StorageService {
  if (config.STORAGE_DRIVER === 'local') {
    return new LocalStorage(config.UPLOAD_DIR ?? DEFAULT_UPLOAD_DIR);
  }
  // loadConfig guarantees these are set when STORAGE_DRIVER=s3.
  const client = new S3Client({
    region: config.S3_REGION,
    endpoint: config.S3_ENDPOINT,
    forcePathStyle: Boolean(config.S3_ENDPOINT),
    credentials: {
      accessKeyId: config.S3_ACCESS_KEY_ID ?? '',
      secretAccessKey: config.S3_SECRET_ACCESS_KEY ?? '',
    },
  });
  return new S3Storage({
    bucket: config.S3_BUCKET ?? '',
    publicBaseUrl: config.MEDIA_PUBLIC_BASE_URL ?? '',
    client,
  });
}

/**
 * Best-effort cleanup after a DB commit (or after a failed insert): a storage failure must not
 * undo a committed delete, so it is logged (by name only) and swallowed.
 */
export async function removeMedia(
  storage: StorageService,
  urls: (string | null | undefined)[],
  logger: Logger,
): Promise<void> {
  for (const url of new Set(urls)) {
    if (!url) continue;
    try {
      await storage.deleteByUrl(url);
    } catch (error) {
      logger.error('storage.delete_failed', { errorName: (error as Error).name });
    }
  }
}
