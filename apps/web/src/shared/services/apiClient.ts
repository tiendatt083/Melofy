import type { ApiPaginated, ApiSuccess, PaginationMeta } from '@melofy/shared';
import { MELOFY_LIMITS } from '@melofy/shared';
import axios, {
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosInstance,
  type AxiosRequestConfig,
} from 'axios';
import { getApiBaseUrl, isMockApiEnabled } from '../config/env.js';
import { normalizeAxiosError } from './apiError.js';
import { getCsrfToken, notifyUnauthorized } from './csrfStore.js';

export interface MelofyRequestConfig extends AxiosRequestConfig {
  skipAuthRedirect?: boolean;
}

declare module 'axios' {
  export interface AxiosRequestConfig {
    skipAuthRedirect?: boolean;
  }
}

const MUTATION_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

function isAuthProbeUrl(url: string | undefined): boolean {
  if (!url) return false;
  const clean = url.split('?')[0] ?? '';
  return clean === '/auth/me' || clean.endsWith('/api/v1/auth/me');
}

export interface CreateApiClientOptions {
  baseURL?: string;
  timeoutMs?: number;
  mockAdapter?: AxiosAdapter;
  useMock?: () => boolean;
}

export function createApiClient(options: CreateApiClientOptions = {}): AxiosInstance {
  const client = axios.create({
    baseURL: options.baseURL ?? getApiBaseUrl(),
    timeout: options.timeoutMs ?? 10_000,
    withCredentials: true,
    headers: {
      Accept: 'application/json',
    },
  });

  const shouldUseMock = options.useMock ?? (() => isMockApiEnabled());

  client.interceptors.request.use((config) => {
    const method = (config.method ?? 'GET').toUpperCase();
    const headers = AxiosHeaders.from(config.headers);

    if (MUTATION_METHODS.has(method)) {
      const csrfToken = getCsrfToken();
      if (csrfToken) {
        headers.set(MELOFY_LIMITS.CSRF_HEADER, csrfToken);
      }
      if (config.data !== undefined && !headers.hasContentType()) {
        headers.setContentType('application/json');
      }
    }

    config.headers = headers;

    if (shouldUseMock() && options.mockAdapter) {
      config.adapter = options.mockAdapter;
    }

    return config;
  });

  client.interceptors.response.use(
    (response) => response,
    (error: unknown) => {
      const normalized = normalizeAxiosError(error);
      const reqConfig = axios.isAxiosError(error) ? error.config : undefined;
      const reqUrl = reqConfig?.url ?? '';
      const skipAuthRedirect = Boolean(reqConfig?.skipAuthRedirect) || isAuthProbeUrl(reqUrl);

      if (normalized.status === 401 && !skipAuthRedirect) {
        notifyUnauthorized(reqUrl, normalized);
      }

      return Promise.reject(normalized);
    },
  );

  return client;
}

export interface PaginatedResult<T> {
  items: T[];
  pagination: PaginationMeta;
}

export function createTypedApiHelpers(client: AxiosInstance) {
  return {
    async get<T>(url: string, config?: MelofyRequestConfig): Promise<T> {
      const res = await client.get<ApiSuccess<T>>(url, config);
      return res.data.data;
    },
    async getPaginated<T>(url: string, config?: MelofyRequestConfig): Promise<PaginatedResult<T>> {
      const res = await client.get<ApiPaginated<T>>(url, config);
      return {
        items: res.data.data,
        pagination: res.data.pagination,
      };
    },
    async post<T>(url: string, body?: unknown, config?: MelofyRequestConfig): Promise<T> {
      const res = await client.post<ApiSuccess<T>>(url, body, config);
      if (res.status === 204) {
        return undefined as T;
      }
      return res.data.data;
    },
    async put<T>(url: string, body?: unknown, config?: MelofyRequestConfig): Promise<T> {
      const res = await client.put<ApiSuccess<T>>(url, body, config);
      if (res.status === 204) {
        return undefined as T;
      }
      return res.data.data;
    },
    async patch<T>(url: string, body?: unknown, config?: MelofyRequestConfig): Promise<T> {
      const res = await client.patch<ApiSuccess<T>>(url, body, config);
      if (res.status === 204) {
        return undefined as T;
      }
      return res.data.data;
    },
    async delete<T = void>(
      url: string,
      config?: MelofyRequestConfig,
    ): Promise<{ data: T; headers: Record<string, string | undefined> }> {
      const res = await client.delete<ApiSuccess<T>>(url, config);
      const rawHeaders = res.headers as Record<string, unknown>;
      const playlistVersion =
        typeof rawHeaders['x-playlist-version'] === 'string'
          ? rawHeaders['x-playlist-version']
          : undefined;
      return {
        data: res.status === 204 ? (undefined as T) : res.data.data,
        headers: {
          'x-playlist-version': playlistVersion,
        },
      };
    },
  };
}
