import { MELOFY_LIMITS } from '@melofy/shared';

let runtimeMockOverride: boolean | null = null;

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

export function setMockApiEnabled(enabled: boolean | null): void {
  if (isProductionBundle()) {
    runtimeMockOverride = false;
    return;
  }
  runtimeMockOverride = enabled;
}

export function isMockApiEnabled(envFlagOverride?: string): boolean {
  if (isProductionBundle()) {
    return false;
  }
  if (runtimeMockOverride !== null) {
    return runtimeMockOverride;
  }
  const flag = envFlagOverride ?? import.meta.env.VITE_USE_MOCK_API;
  return flag === 'true';
}
