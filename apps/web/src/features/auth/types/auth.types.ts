import { sanitizeReturnTo } from '@melofy/shared';

export type OAuthProviderSlug = 'google';
export type OAuthIntent = 'login';

export interface SanitizedOAuthErrorInfo {
  code: string;
  title: string;
  description: string;
}

const PROTECTED_PATH_PREFIXES = [
  '/library',
  '/liked',
  '/playlist',
  '/recently-played',
  '/settings',
  '/studio',
  '/admin',
] as const;

const DISALLOWED_QUERY_PARAMS = [
  'token',
  'access_token',
  'refresh_token',
  'id_token',
  'csrf',
  'csrftoken',
  'secret',
  'session',
] as const;

const OAUTH_ERROR_MAP: Record<string, SanitizedOAuthErrorInfo> = {
  OAUTH_DENIED: {
    code: 'OAUTH_DENIED',
    title: 'Sign-in was canceled',
    description:
      'Access was denied at the identity provider. You can try again or continue browsing Melofy as a Guest.',
  },
  OAUTH_STATE_INVALID: {
    code: 'OAUTH_STATE_INVALID',
    title: 'Authentication session expired',
    description:
      'The sign-in verification state expired or did not match your browser session. Please start sign-in again.',
  },
  PROVIDER_ACCOUNT_CONFLICT: {
    code: 'PROVIDER_ACCOUNT_CONFLICT',
    title: 'Account already linked',
    description:
      'That external account is already linked to another Melofy profile. Sign in with that account or unlink it first.',
  },
  FEATURE_DISABLED: {
    code: 'FEATURE_DISABLED',
    title: 'Provider unavailable',
    description:
      'This sign-in provider is currently disabled on the server. Guest browsing remains available.',
  },
  RATE_LIMITED: {
    code: 'RATE_LIMITED',
    title: 'Too many authentication attempts',
    description: 'Please wait a moment before attempting to sign in again.',
  },
  SERVICE_UNAVAILABLE: {
    code: 'SERVICE_UNAVAILABLE',
    title: 'Authentication service unavailable',
    description: 'The backend authentication service is temporarily unavailable. Please try again.',
  },
};

const DEFAULT_OAUTH_ERROR: SanitizedOAuthErrorInfo = {
  code: 'AUTH_ERROR',
  title: 'Authentication could not be completed',
  description:
    'We could not verify your sign-in result. Please try again or continue browsing as a Guest.',
};

/**
 * Resolves only allowlisted OAuth error codes to safe, non-interpolated copy.
 */
export function getSanitizedOAuthError(
  rawCode: string | null | undefined,
): SanitizedOAuthErrorInfo {
  if (!rawCode) {
    return DEFAULT_OAUTH_ERROR;
  }
  const normalized = rawCode.trim().toUpperCase();
  return OAUTH_ERROR_MAP[normalized] ?? DEFAULT_OAUTH_ERROR;
}

/**
 * Strips any unexpected token-like query params so no credentials ever linger in browser history.
 */
export function stripSensitiveQueryParams(search: string): string | null {
  const params = new URLSearchParams(search);
  let modified = false;
  for (const key of Array.from(params.keys())) {
    if (
      DISALLOWED_QUERY_PARAMS.includes(
        key.toLowerCase() as (typeof DISALLOWED_QUERY_PARAMS)[number],
      )
    ) {
      params.delete(key);
      modified = true;
    }
  }
  if (!modified) {
    return null;
  }
  const nextQuery = params.toString();
  return nextQuery ? `?${nextQuery}` : '';
}

/**
 * Determines whether an authenticated-only path would bounce a guest back to /login.
 */
export function isProtectedAppPath(path: string): boolean {
  const pathname = path.split('?')[0] ?? '/';
  return PROTECTED_PATH_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );
}

/**
 * Resolves a safe guest navigation destination when continuing without signing in.
 */
export function getGuestDemoTarget(rawReturnTo: string | null | undefined): string {
  const safe = sanitizeReturnTo(rawReturnTo);
  return isProtectedAppPath(safe) ? '/' : safe;
}
