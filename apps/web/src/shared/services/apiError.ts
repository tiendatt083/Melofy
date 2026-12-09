import type { ApiError, ErrorDetail } from '@melofy/shared';
import axios from 'axios';

export interface ApiClientErrorInit {
  status: number;
  code: string;
  message: string;
  details?: ErrorDetail[];
  retryAfter?: number;
  requestId?: string;
  isAborted?: boolean;
  isTimeout?: boolean;
  cause?: unknown;
}

export class ApiClientError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: ErrorDetail[];
  readonly retryAfter?: number;
  readonly requestId?: string;
  readonly isAborted: boolean;
  readonly isTimeout: boolean;

  constructor(init: ApiClientErrorInit) {
    super(init.message, { cause: init.cause });
    this.name = 'ApiClientError';
    this.status = init.status;
    this.code = init.code;
    this.details = init.details;
    this.retryAfter = init.retryAfter;
    this.requestId = init.requestId;
    this.isAborted = Boolean(init.isAborted);
    this.isTimeout = Boolean(init.isTimeout);
  }
}

export function isAbortError(error: unknown): boolean {
  if (error instanceof ApiClientError) {
    return error.isAborted;
  }
  if (axios.isCancel(error)) {
    return true;
  }
  return error instanceof Error && error.name === 'AbortError';
}

function parseRetryAfterHeader(headers: unknown): number | undefined {
  if (!headers || typeof headers !== 'object') {
    return undefined;
  }
  const record = headers as Record<string, unknown>;
  const raw = record['retry-after'] ?? record['Retry-After'];
  if (typeof raw === 'number' && Number.isFinite(raw) && raw >= 0) {
    return Math.ceil(raw);
  }
  if (typeof raw === 'string') {
    const parsed = Number.parseInt(raw.trim(), 10);
    if (Number.isFinite(parsed) && parsed >= 0) {
      return parsed;
    }
  }
  return undefined;
}

function isApiErrorEnvelope(payload: unknown): payload is ApiError {
  if (!payload || typeof payload !== 'object') {
    return false;
  }
  const obj = payload as Record<string, unknown>;
  if (obj.success !== false || !obj.error || typeof obj.error !== 'object') {
    return false;
  }
  const errObj = obj.error as Record<string, unknown>;
  return typeof errObj.code === 'string' && typeof errObj.message === 'string';
}

export function normalizeAxiosError(error: unknown): ApiClientError {
  if (error instanceof ApiClientError) {
    return error;
  }

  if (axios.isCancel(error) || (error instanceof Error && error.name === 'AbortError')) {
    return new ApiClientError({
      status: 0,
      code: 'ABORTED',
      message: 'Request cancelled',
      isAborted: true,
      cause: error,
    });
  }

  if (axios.isAxiosError(error)) {
    if (error.code === 'ERR_CANCELED') {
      return new ApiClientError({
        status: 0,
        code: 'ABORTED',
        message: 'Request cancelled',
        isAborted: true,
        cause: error,
      });
    }

    if (error.code === 'ECONNABORTED' || error.code === 'ETIMEDOUT') {
      return new ApiClientError({
        status: 0,
        code: 'TIMEOUT',
        message: 'Request timed out',
        isTimeout: true,
        cause: error,
      });
    }

    const status = error.response?.status ?? 0;
    const responseData = error.response?.data;
    const headerRetryAfter = parseRetryAfterHeader(error.response?.headers);

    if (isApiErrorEnvelope(responseData)) {
      return new ApiClientError({
        status,
        code: responseData.error.code,
        message: responseData.error.message,
        details: responseData.error.details,
        retryAfter: responseData.error.retryAfter ?? headerRetryAfter,
        requestId: responseData.requestId,
        cause: error,
      });
    }

    if (status === 0) {
      return new ApiClientError({
        status: 0,
        code: 'NETWORK_ERROR',
        message: 'Unable to reach Melofy API server',
        cause: error,
      });
    }

    if (status === 413) {
      return new ApiClientError({
        status,
        code: 'PAYLOAD_TOO_LARGE',
        message: 'Uploaded file exceeds the maximum allowed size.',
        retryAfter: headerRetryAfter,
        cause: error,
      });
    }

    return new ApiClientError({
      status,
      code: status >= 500 ? 'UPSTREAM_ERROR' : 'HTTP_ERROR',
      message: error.message || `Request failed with status ${status}`,
      retryAfter: headerRetryAfter,
      cause: error,
    });
  }

  if (error instanceof Error) {
    return new ApiClientError({
      status: 0,
      code: 'UNKNOWN_ERROR',
      message: error.message,
      cause: error,
    });
  }

  return new ApiClientError({
    status: 0,
    code: 'UNKNOWN_ERROR',
    message: 'Unexpected client error',
    cause: error,
  });
}
