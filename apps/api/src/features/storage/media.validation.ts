import { MELOFY_LIMITS } from '@melofy/shared';
import { parseBuffer } from 'music-metadata';
import { AppError } from '../../lib/app-error.js';

export interface DetectedMedia {
  ext: string;
  contentType: string;
}

const MAX_DURATION_MS = 30 * 60 * 1000;

function ascii(buffer: Buffer, start: number, end: number): string {
  return buffer.subarray(start, end).toString('latin1');
}

/** Audio type from the file signature alone; the declared MIME type is never trusted. */
export function sniffAudio(buffer: Buffer): DetectedMedia | null {
  if (buffer.length < 12) return null;
  if (ascii(buffer, 0, 3) === 'ID3' || (buffer[0] === 0xff && (buffer[1]! & 0xe0) === 0xe0)) {
    return { ext: 'mp3', contentType: 'audio/mpeg' };
  }
  if (ascii(buffer, 0, 4) === 'OggS') return { ext: 'ogg', contentType: 'audio/ogg' };
  if (ascii(buffer, 0, 4) === 'RIFF' && ascii(buffer, 8, 12) === 'WAVE') {
    return { ext: 'wav', contentType: 'audio/wav' };
  }
  return null;
}

export function sniffImage(buffer: Buffer): DetectedMedia | null {
  if (buffer.length < 12) return null;
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { ext: 'jpg', contentType: 'image/jpeg' };
  }
  if (buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { ext: 'png', contentType: 'image/png' };
  }
  if (ascii(buffer, 0, 4) === 'RIFF' && ascii(buffer, 8, 12) === 'WEBP') {
    return { ext: 'webp', contentType: 'image/webp' };
  }
  return null;
}

const AUDIO_FAMILY: Record<string, string> = {
  'audio/mpeg': 'audio/mpeg',
  'audio/mp3': 'audio/mpeg',
  'audio/ogg': 'audio/ogg',
  'audio/wav': 'audio/wav',
  'audio/x-wav': 'audio/wav',
};

function invalid(field: string, message: string): AppError {
  return new AppError(400, 'INVALID_MEDIA_FILE', message, [{ path: field, message }]);
}

export interface UploadedFile {
  buffer: Buffer;
  mimetype: string;
  size: number;
}

export interface ValidatedAudio extends DetectedMedia {
  durationMs: number;
}

/** Declared MIME, magic bytes and a decodable duration must all agree. */
export async function validateAudio(file: UploadedFile, field = 'audio'): Promise<ValidatedAudio> {
  if (file.size > MELOFY_LIMITS.MAX_AUDIO_SIZE_BYTES) {
    throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'Audio file is too large');
  }
  const declared = AUDIO_FAMILY[file.mimetype];
  const detected = sniffAudio(file.buffer);
  if (!declared || !detected || detected.contentType !== declared) {
    throw invalid(field, 'File must be an MP3, OGG or WAV audio file');
  }
  let seconds: number | undefined;
  try {
    const metadata = await parseBuffer(
      file.buffer,
      { mimeType: detected.contentType, size: file.size },
      { duration: true, skipCovers: true },
    );
    seconds = metadata.format.duration;
  } catch {
    seconds = undefined;
  }
  const durationMs = seconds ? Math.round(seconds * 1000) : 0;
  if (durationMs <= 0 || durationMs > MAX_DURATION_MS) {
    throw invalid(field, 'Audio duration could not be read or is out of range');
  }
  return { ...detected, durationMs };
}

export function validateCover(file: UploadedFile, field = 'cover'): DetectedMedia {
  if (file.size > MELOFY_LIMITS.MAX_COVER_SIZE_BYTES) {
    throw new AppError(413, 'PAYLOAD_TOO_LARGE', 'Cover image is too large');
  }
  const detected = sniffImage(file.buffer);
  const allowed: readonly string[] = MELOFY_LIMITS.ALLOWED_IMAGE_MIME_TYPES;
  if (!detected || !allowed.includes(file.mimetype) || detected.contentType !== file.mimetype) {
    throw invalid(field, 'Cover must be a JPEG, PNG or WebP image');
  }
  return detected;
}
