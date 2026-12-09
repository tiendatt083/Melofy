import type { ErrorCode, ErrorDetail } from '@melofy/shared';

/** Expected, client-safe failure. `message` is returned to the client verbatim. */
export class AppError extends Error {
  readonly status: number;
  readonly code: ErrorCode;
  readonly details: ErrorDetail[] | undefined;
  /** Seconds; sent as `error.retryAfter` and the `Retry-After` header (429). */
  readonly retryAfter: number | undefined;

  constructor(
    status: number,
    code: ErrorCode,
    message: string,
    details?: ErrorDetail[],
    retryAfter?: number,
  ) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.retryAfter = retryAfter;
  }
}
