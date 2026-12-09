import { type RequestHandler, type Response, Router } from 'express';
import type { Database } from '../../db/prisma.js';
import { AppError } from '../../lib/app-error.js';
import { LOCAL_MEDIA_PREFIX, SEED_MEDIA_DIR } from './storage.service.js';

// Media extensions only: nothing else in the folder (README, dotfiles) is ever served.
const SAFE_FILE = /^[A-Za-z0-9][A-Za-z0-9_-]{0,100}\.(mp3|ogg|wav|jpg|png|webp)$/;
const SEED_MAX_AGE = 24 * 60 * 60 * 1000;
const UPLOAD_MAX_AGE = 365 * 24 * 60 * 60 * 1000;

function mediaNotFound(): AppError {
  return new AppError(404, 'RESOURCE_NOT_FOUND', 'Media not found');
}

/**
 * `res.sendFile` with a fixed root: Range (206/416), ETag, Content-Type by extension and
 * traversal protection come from `send`. Names are also allow-listed before touching disk.
 */
function sendMedia(
  res: Response,
  root: string,
  file: string,
  maxAge: number,
  next: (error?: unknown) => void,
): void {
  if (!SAFE_FILE.test(file)) return next(mediaNotFound());
  res.sendFile(
    file,
    { root, dotfiles: 'deny', acceptRanges: true, maxAge, immutable: maxAge === UPLOAD_MAX_AGE },
    (error?: Error & { status?: number; statusCode?: number }) => {
      if (!error) return;
      if (res.headersSent) return;
      const status = error.status ?? error.statusCode;
      next(
        status === 416
          ? new AppError(416, 'VALIDATION_ERROR', 'Range not satisfiable')
          : mediaNotFound(),
      );
    },
  );
}

/** Mounted at `/api/v1/media`. Public; streams self-hosted audio and covers. */
export function createMediaRouter(db: Database | null, uploadRoot: string | null): Router {
  const router = Router();

  const seed: RequestHandler = (req, res, next) => {
    sendMedia(res, SEED_MEDIA_DIR, String(req.params.file), SEED_MAX_AGE, next);
  };

  const uploaded: RequestHandler = (req, res, next) => {
    if (!uploadRoot) return next(mediaNotFound());
    const kind = String(req.params.kind);
    if (kind !== 'audio' && kind !== 'covers') return next(mediaNotFound());
    sendMedia(res, `${uploadRoot}/${kind}`, String(req.params.file), UPLOAD_MAX_AGE, next);
  };

  /** Stable per-track audio URL: streams local files, redirects to the CDN for S3 objects. */
  const trackAudio: RequestHandler = async (req, res, next) => {
    const id = String(req.params.id);
    if (!db || id.length > 64) return next(mediaNotFound());
    const track = await db.track.findUnique({
      where: { id },
      select: { audioUrl: true, status: true },
    });
    if (!track || track.status !== 'PUBLISHED') return next(mediaNotFound());
    const { audioUrl } = track;
    if (audioUrl.startsWith('https://')) return res.redirect(302, audioUrl);
    if (audioUrl.startsWith('/api/v1/media/seed/')) {
      return sendMedia(
        res,
        SEED_MEDIA_DIR,
        audioUrl.slice('/api/v1/media/seed/'.length),
        SEED_MAX_AGE,
        next,
      );
    }
    if (uploadRoot && audioUrl.startsWith(`${LOCAL_MEDIA_PREFIX}audio/`)) {
      const file = audioUrl.slice(`${LOCAL_MEDIA_PREFIX}audio/`.length);
      return sendMedia(res, `${uploadRoot}/audio`, file, UPLOAD_MAX_AGE, next);
    }
    next(mediaNotFound());
  };

  router.get('/seed/:file', seed);
  router.get('/uploads/:kind/:file', uploaded);
  router.get('/tracks/:id', trackAudio);
  return router;
}
