import { createApiClient, createTypedApiHelpers } from './apiClient.js';

export const apiClient = createApiClient();

export const api = createTypedApiHelpers(apiClient);

export {
  createApiClient,
  createTypedApiHelpers,
  type CreateApiClientOptions,
  type MelofyRequestConfig,
  type PaginatedResult,
} from './apiClient.js';
export {
  ApiClientError,
  isAbortError,
  normalizeAxiosError,
  type ApiClientErrorInit,
} from './apiError.js';
export {
  clearCsrfToken,
  getCsrfToken,
  notifyUnauthorized,
  setCsrfToken,
  setUnauthorizedHandler,
  type UnauthorizedHandler,
} from './csrfStore.js';
