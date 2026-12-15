import { createApiClient, createTypedApiHelpers } from './apiClient.js';

const apiClient = createApiClient();

export const api = createTypedApiHelpers(apiClient);

export type { CreateApiClientOptions, MelofyRequestConfig, PaginatedResult } from './apiClient.js';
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
