import { MELOFY_LIMITS } from '@melofy/shared';
import type { RequestHandler } from 'express';
import multer from 'multer';
import { AppError } from '../../lib/app-error.js';

const MAX_TEXT_FIELDS = 10;
const MAX_FIELD_BYTES = 2_000;

/**
 * Multipart parser for upload routes: files stay in memory (bounded by the audio limit, the
 * larger of the two) and are validated by signature before anything is stored. Only the named
 * file fields are accepted; any other file field is a 400.
 */
export function parseUpload(fields: ('audio' | 'cover' | 'avatar')[]): RequestHandler {
  const handler = multer({
    storage: multer.memoryStorage(),
    limits: {
      fileSize: MELOFY_LIMITS.MAX_AUDIO_SIZE_BYTES,
      files: fields.length,
      fields: MAX_TEXT_FIELDS,
      fieldSize: MAX_FIELD_BYTES,
      parts: MAX_TEXT_FIELDS + fields.length,
    },
  }).fields(fields.map((name) => ({ name, maxCount: 1 })));

  return (req, res, next) => {
    handler(req, res, (error: unknown) => {
      if (!error) return next();
      if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
          return next(new AppError(413, 'PAYLOAD_TOO_LARGE', 'Uploaded file is too large'));
        }
        return next(
          new AppError(400, 'VALIDATION_ERROR', 'Invalid multipart upload', [
            { path: error.field ?? 'file', message: error.code },
          ]),
        );
      }
      next(error);
    });
  };
}

export function uploadedFile(
  files: unknown,
  field: 'audio' | 'cover' | 'avatar',
): Express.Multer.File | undefined {
  const map = files as Record<string, Express.Multer.File[] | undefined> | undefined;
  return map?.[field]?.[0];
}
