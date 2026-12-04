export const MUSIC_SOURCES = ['demo', 'spotify'] as const;
export type MusicSource = (typeof MUSIC_SOURCES)[number];

export const AUTH_PROVIDERS = ['GOOGLE', 'SPOTIFY'] as const;
export type AuthProvider = (typeof AUTH_PROVIDERS)[number];

export const THEME_MODES = ['LIGHT', 'DARK', 'SYSTEM'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const SEARCH_TYPES = ['all', 'track', 'artist', 'album'] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];

export const TOP_ITEM_TYPES = ['tracks', 'artists'] as const;
export type TopItemType = (typeof TOP_ITEM_TYPES)[number];

export const TOP_TIME_RANGES = ['short_term', 'medium_term', 'long_term'] as const;
export type TopTimeRange = (typeof TOP_TIME_RANGES)[number];

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'MALFORMED_JSON',
  'PAYLOAD_TOO_LARGE',
  'INVALID_REORDER_PERMUTATION',
  'UNAUTHORIZED',
  'SESSION_EXPIRED',
  'CSRF_INVALID',
  'ORIGIN_FORBIDDEN',
  'REAUTH_REQUIRED',
  'SPOTIFY_FORBIDDEN',
  'SPOTIFY_SCOPE_MISSING',
  'FEATURE_DISABLED',
  'NOT_FOUND',
  'RESOURCE_NOT_FOUND',
  'PLAYLIST_NOT_FOUND',
  'TRACK_NOT_FOUND',
  'ALBUM_NOT_FOUND',
  'ARTIST_NOT_FOUND',
  'VERSION_CONFLICT',
  'TRACK_ALREADY_IN_PLAYLIST',
  'PROVIDER_ACCOUNT_CONFLICT',
  'LAST_AUTH_METHOD',
  'PLAYBACK_SESSION_CONFLICT',
  'PLAYLIST_LIMIT_REACHED',
  'TRACK_LIMIT_REACHED',
  'INVALID_DEMO_TRACK',
  'THRESHOLD_NOT_MET',
  'RATE_LIMITED',
  'SPOTIFY_QUOTA_EXCEEDED',
  'UPSTREAM_ERROR',
  'SERVICE_UNAVAILABLE',
  'INTERNAL_ERROR',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];
