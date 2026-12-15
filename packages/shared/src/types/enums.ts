export const AUTH_PROVIDERS = ['GOOGLE'] as const;
export type AuthProvider = (typeof AUTH_PROVIDERS)[number];

export const USER_ROLES = ['USER', 'CREATOR', 'ADMIN'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const TRACK_STATUSES = ['PUBLISHED', 'HIDDEN'] as const;
export type TrackStatus = (typeof TRACK_STATUSES)[number];

export const CREATOR_REQUEST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'] as const;
export type CreatorRequestStatus = (typeof CREATOR_REQUEST_STATUSES)[number];

export const THEME_MODES = ['LIGHT', 'DARK', 'SYSTEM'] as const;
export type ThemeMode = (typeof THEME_MODES)[number];

export const SEARCH_TYPES = ['all', 'track', 'artist', 'album'] as const;
export type SearchType = (typeof SEARCH_TYPES)[number];

export const TOP_ITEM_TYPES = ['tracks', 'artists'] as const;
export type TopItemType = (typeof TOP_ITEM_TYPES)[number];

export const TOP_TIME_RANGES = ['short_term', 'medium_term', 'long_term'] as const;
export type TopTimeRange = (typeof TOP_TIME_RANGES)[number];

/** Why a track was recommended. Shown to the user as-is (no inflated "AI" claims). */
export const RECOMMENDATION_REASONS = [
  'co_listened',
  'same_album',
  'same_artist',
  'popular',
] as const;
export type RecommendationReason = (typeof RECOMMENDATION_REASONS)[number];

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'MALFORMED_JSON',
  'PAYLOAD_TOO_LARGE',
  'INVALID_REORDER_PERMUTATION',
  'INVALID_MEDIA_FILE',
  'UNAUTHORIZED',
  'SESSION_EXPIRED',
  'FORBIDDEN',
  'CSRF_INVALID',
  'ORIGIN_FORBIDDEN',
  'REAUTH_REQUIRED',
  'FEATURE_DISABLED',
  'NOT_FOUND',
  'RESOURCE_NOT_FOUND',
  'PLAYLIST_NOT_FOUND',
  'TRACK_NOT_FOUND',
  'ALBUM_NOT_FOUND',
  'ARTIST_NOT_FOUND',
  'USER_NOT_FOUND',
  'VERSION_CONFLICT',
  'TRACK_ALREADY_IN_PLAYLIST',
  'PROVIDER_ACCOUNT_CONFLICT',
  'CREATOR_REQUEST_EXISTS',
  'CREATOR_REQUEST_RESOLVED',
  'PLAYBACK_SESSION_CONFLICT',
  'ADMIN_SELF_DEMOTION_FORBIDDEN',
  'SELF_FOLLOW_FORBIDDEN',
  'PLAYLIST_LIMIT_REACHED',
  'TRACK_LIMIT_REACHED',
  'INVALID_TRACK',
  'INVALID_ARTIST',
  'THRESHOLD_NOT_MET',
  'RATE_LIMITED',
  'UPSTREAM_ERROR',
  'SERVICE_UNAVAILABLE',
  'INTERNAL_ERROR',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];
