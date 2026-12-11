export const MELOFY_LIMITS = {
  API_PREFIX: '/api/v1',
  CSRF_HEADER: 'X-CSRF-Token',
  SESSION_COOKIE_NAME: 'melofy_sid',
  SESSION_TTL_DAYS: 7,
  REAUTH_WINDOW_MS: 15 * 60 * 1000,
  OAUTH_TRANSACTION_TTL_MS: 10 * 60 * 1000,
  PLAYLIST_NAME_MIN: 1,
  PLAYLIST_NAME_MAX: 100,
  PLAYLIST_DESCRIPTION_MAX: 500,
  MAX_PLAYLISTS_PER_USER: 100,
  MAX_TRACKS_PER_PLAYLIST: 200,
  PAGINATION_DEFAULT_LIMIT: 20,
  PAGINATION_MAX_LIMIT: 100,
  TOP_ITEMS_MAX_LIMIT: 50,
  SEARCH_MIN_CHARS: 2,
  SEARCH_MAX_CHARS: 100,
  SEARCH_DEBOUNCE_MS: 400,
  RECOMMENDATIONS_DEFAULT_LIMIT: 10,
  RECOMMENDATIONS_MAX_LIMIT: 20,
  HISTORY_THRESHOLD_MAX_MS: 10_000,
  HISTORY_OVERAGE_TOLERANCE_MS: 5_000,
  HISTORY_RETENTION_DAYS: 90,
  RETURN_TO_MAX_LENGTH: 256,
  MAX_AUDIO_SIZE_BYTES: 15 * 1024 * 1024,
  MAX_COVER_SIZE_BYTES: 2 * 1024 * 1024,
  ALLOWED_AUDIO_MIME_TYPES: [
    'audio/mpeg',
    'audio/mp3',
    'audio/ogg',
    'audio/wav',
    'audio/x-wav',
  ] as const,
  ALLOWED_IMAGE_MIME_TYPES: ['image/jpeg', 'image/png', 'image/webp'] as const,
  DEMO_COVER_PATHS: [
    '/assets/covers/melofy-01.svg',
    '/assets/covers/melofy-02.svg',
    '/assets/covers/melofy-03.svg',
    '/assets/covers/melofy-04.svg',
    '/assets/covers/melofy-05.svg',
    '/assets/covers/melofy-06.svg',
    '/assets/covers/melofy-07.svg',
    '/assets/covers/melofy-08.svg',
  ],
} as const;

export function getHistoryThresholdMs(durationMs: number): number {
  if (!Number.isFinite(durationMs) || durationMs <= 0) {
    return MELOFY_LIMITS.HISTORY_THRESHOLD_MAX_MS;
  }
  return Math.min(MELOFY_LIMITS.HISTORY_THRESHOLD_MAX_MS, durationMs);
}

function hasControlChar(value: string): boolean {
  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export function isSafeReturnTo(value: string | undefined | null): value is string {
  if (!value || value.length > MELOFY_LIMITS.RETURN_TO_MAX_LENGTH) {
    return false;
  }
  if (!value.startsWith('/') || value.startsWith('//')) {
    return false;
  }
  if (value.includes('\\') || hasControlChar(value)) {
    return false;
  }
  return true;
}

export function sanitizeReturnTo(value: string | undefined | null): string {
  return isSafeReturnTo(value) ? value : '/';
}
