import { randomUUID } from 'node:crypto';
import type { StorageService } from '../../src/features/storage/storage.service.js';

/** In-memory storage that records every put/delete (S3-like https URLs). */
export function createFakeStorage(): StorageService & { puts: string[]; deletes: string[] } {
  const puts: string[] = [];
  const deletes: string[] = [];
  return {
    puts,
    deletes,
    async put(kind, _body, ext) {
      const key = `${kind}/${randomUUID()}.${ext}`;
      const url = `https://cdn.test/${key}`;
      puts.push(url);
      return { key, url };
    },
    async deleteByUrl(url) {
      deletes.push(url);
    },
  };
}
