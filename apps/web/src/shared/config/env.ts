import { MELOFY_LIMITS } from '@melofy/shared';

export function getApiBaseUrl(overrideValue?: string): string {
  const candidate = (overrideValue ?? import.meta.env.VITE_API_BASE_URL ?? '').trim();
  if (!candidate) {
    return MELOFY_LIMITS.API_PREFIX;
  }
  if (candidate.startsWith('/') && !candidate.startsWith('//') && !/\s/.test(candidate)) {
    return candidate.replace(/\/+$/, '') || MELOFY_LIMITS.API_PREFIX;
  }
  return MELOFY_LIMITS.API_PREFIX;
}

export function isProductionBundle(): boolean {
  return Boolean(import.meta.env.PROD && !import.meta.env.VITEST);
}
