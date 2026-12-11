import type { AuthMeDto, AuthProvidersDto } from '@melofy/shared';
import { sanitizeReturnTo } from '@melofy/shared';
import { getApiBaseUrl } from '../../../shared/config/env.js';
import { api } from '../../../shared/services/index.js';
import type { OAuthProviderSlug } from '../types/auth.types.js';

export function getAuthProviders(signal?: AbortSignal): Promise<AuthProvidersDto> {
  return api.get<AuthProvidersDto>('/auth/providers', {
    signal,
    skipAuthRedirect: true,
  });
}

export function getAuthMe(signal?: AbortSignal): Promise<AuthMeDto> {
  return api.get<AuthMeDto>('/auth/me', {
    signal,
    skipAuthRedirect: true,
  });
}

export type DevDemoUserSlot = 'primary' | 'secondary' | 'creator' | 'admin';

export function loginWithDevDemo(userSlot: DevDemoUserSlot = 'primary'): Promise<AuthMeDto> {
  return api.post<AuthMeDto>('/auth/dev-demo', { userSlot }, { skipAuthRedirect: true });
}

export function logoutSession(): Promise<void> {
  return api.post<void>('/auth/logout', {}, { skipAuthRedirect: true });
}

export function buildOAuthStartUrl(provider: OAuthProviderSlug, returnTo?: string | null): string {
  const safeReturnTo = sanitizeReturnTo(returnTo);
  const base = getApiBaseUrl();
  return `${base}/auth/${provider}?returnTo=${encodeURIComponent(safeReturnTo)}`;
}
