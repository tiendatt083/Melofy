import type { ApiError } from '@melofy/shared';
import type { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';
import { mapDatabaseError } from '../db/errors.js';
import { AppError } from '../lib/app-error.js';
import type { Logger } from '../lib/logger.js';

interface ErrorHandlerOptions {
  logger: Logger;
  /** Include error message + stack in server logs. Enable only in local development. */
  logStack: boolean;
}

interface BodyParserError {
  type: string;
  status: number;
}

function isBodyParserError(error: unknown): error is BodyParserError {
  return (
    typeof error === 'object' &&
    error !== null &&
    typeof (error as Partial<BodyParserError>).type === 'string' &&
    typeof (error as Partial<BodyParserError>).status === 'number'
  );
}

function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const databaseError = mapDatabaseError(error);
  if (databaseError) return databaseError;
  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => ({
      path: issue.path.join('.'),
      message: issue.message,
    }));
    return new AppError(400, 'VALIDATION_ERROR', 'Request validation failed', details);
  }
  if (isBodyParserError(error)) {
    if (error.type === 'entity.parse.failed') {
      return new AppError(400, 'MALFORMED_JSON', 'Request body is not valid JSON');
    }
    if (error.type === 'entity.too.large') {
      return new AppError(413, 'PAYLOAD_TOO_LARGE', 'Request body is too large');
    }
    if (error.status >= 400 && error.status < 500) {
      return new AppError(400, 'VALIDATION_ERROR', 'Request body could not be read');
    }
  }
  return new AppError(500, 'INTERNAL_ERROR', 'An unexpected error occurred');
}

/** Converts every error into the contract error envelope. Never echoes internal messages. */
export function createErrorHandler({ logger, logStack }: ErrorHandlerOptions): ErrorRequestHandler {
  return (error: unknown, req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    const appError = toAppError(error);
    const requestId = res.locals.requestId;

    // 5xx and DB outages are operational signals; expected 4xx are not logged.
    if (appError.status >= 500) {
      // Query strings and bodies are never logged: they may carry OAuth codes or tokens.
      logger.error('request.failed', {
        requestId,
        method: req.method,
        path: req.path,
        errorName: error instanceof Error ? error.name : typeof error,
        stack: logStack && error instanceof Error ? error.stack : undefined,
      });
    }

    const body: ApiError = {
      success: false,
      error: {
        code: appError.code,
        message: appError.message,
        ...(appError.details ? { details: appError.details } : {}),
        ...(appError.retryAfter !== undefined ? { retryAfter: appError.retryAfter } : {}),
      },
      requestId,
    };
    if (appError.retryAfter !== undefined)
      res.setHeader('Retry-After', String(appError.retryAfter));
    res.status(appError.status).json(body);
  };
}
