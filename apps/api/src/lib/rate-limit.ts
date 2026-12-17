import type { RequestHandler } from 'express';
import { AppError } from './app-error.js';

export interface RateLimitOptions {
  windowMs: number;
  max: number;
  now?: () => number;
}

const SWEEP_THRESHOLD = 10_000;

/**
 * Fixed-window limiter keyed by client IP (`req.ip`, so `trust proxy` must be set behind a proxy).
 * ponytail: in-memory per instance; a multi-instance deployment needs a shared store (Redis)
 * to make the limit global.
 */
export function rateLimit({ windowMs, max, now = Date.now }: RateLimitOptions): RequestHandler {
  const windows = new Map<string, { count: number; resetAt: number }>();
  return (req, _res, next) => {
    const time = now();
    if (windows.size > SWEEP_THRESHOLD) {
      for (const [key, entry] of windows) if (entry.resetAt <= time) windows.delete(key);
    }
    const key = req.ip ?? 'unknown';
    const current = windows.get(key);
    const entry =
      current && current.resetAt > time
        ? { count: current.count + 1, resetAt: current.resetAt }
        : { count: 1, resetAt: time + windowMs };
    windows.set(key, entry);
    if (entry.count > max) {
      const retryAfter = Math.max(1, Math.ceil((entry.resetAt - time) / 1000));
      throw new AppError(429, 'RATE_LIMITED', 'Too many requests', undefined, retryAfter);
    }
    next();
  };
}
