import type { ApiClientError } from './apiError.js';

let inMemoryCsrfToken: string | null = null;

export type UnauthorizedHandler = (context: { url: string; error: ApiClientError }) => void;

let unauthorizedHandler: UnauthorizedHandler | null = null;

export function setCsrfToken(token: string | null): void {
  inMemoryCsrfToken = token && token.trim().length > 0 ? token.trim() : null;
}

export function getCsrfToken(): string | null {
  return inMemoryCsrfToken;
}

export function clearCsrfToken(): void {
  inMemoryCsrfToken = null;
}

export function setUnauthorizedHandler(handler: UnauthorizedHandler | null): void {
  unauthorizedHandler = handler;
}

export function notifyUnauthorized(url: string, error: ApiClientError): void {
  unauthorizedHandler?.({ url, error });
}
