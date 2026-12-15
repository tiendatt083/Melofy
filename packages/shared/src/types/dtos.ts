import type {
  AuthProvider,
  CreatorRequestStatus,
  ErrorCode,
  RecommendationReason,
  SearchType,
  ThemeMode,
  TopTimeRange,
  TrackStatus,
  UserRole,
} from './enums.js';

export interface PaginationMeta {
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface ApiSuccess<T> {
  success: true;
  data: T;
}

export interface ApiPaginated<T> {
  success: true;
  data: T[];
  pagination: PaginationMeta;
}

export interface ErrorDetail {
  path: string;
  message: string;
}

export interface ApiError {
  success: false;
  error: {
    code: ErrorCode | (string & {});
    message: string;
    details?: ErrorDetail[];
    retryAfter?: number;
  };
  requestId: string;
}

export interface HealthDto {
  status: 'ok' | 'degraded';
  readiness: {
    catalog: 'ready';
    database: 'ready' | 'unconfigured' | 'unavailable';
    storage?: 'ready' | 'unavailable';
  };
  timestamp: string;
}

export interface AuthProvidersDto {
  googleEnabled: boolean;
  devDemoAuthEnabled: boolean;
}

export interface PreferencesDto {
  theme: ThemeMode;
  updatedAt?: string;
}

export interface AuthMeDto {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  role: UserRole;
  creatorRequestStatus: CreatorRequestStatus | null;
  providers: AuthProvider[];
  connected: {
    google: boolean;
  };
  preferences: {
    theme: ThemeMode;
  };
  csrfToken: string;
  lastAuthenticatedAt: string;
  reauthRequiredForDelete: boolean;
}

export interface TrackDto {
  id: string;
  title: string;
  artistIds: string[];
  artistNames: string[];
  albumId: string | null;
  albumTitle: string | null;
  trackNumber: number;
  durationMs: number;
  audioUrl: string | null;
  coverUrl: string | null;
  playCount: number;
  status: TrackStatus;
  ownerUserId?: string | null;
  createdAt: string;
}

export interface AlbumDto {
  id: string;
  title: string;
  artistIds: string[];
  artistNames: string[];
  coverUrl: string | null;
  releaseDate: string | null;
  totalTracks: number | null;
  status?: TrackStatus;
  ownerUserId?: string | null;
}

export interface ArtistDto {
  id: string;
  name: string;
  bio?: string | null;
  coverUrl: string | null;
  status?: TrackStatus;
  ownerUserId?: string | null;
  followerCount?: number;
}

export interface HomeHeroDto {
  eyebrow: string;
  title: string;
  subtitle: string;
  ctaLabel: string;
  ctaHref: string;
  featuredAlbumId: string;
}

export interface HomeResponseDto {
  hero: HomeHeroDto | null;
  sections: {
    discoverAlbums: AlbumDto[];
    freshPicks: TrackDto[];
    featuredArtists: ArtistDto[];
  };
}

export interface SearchGroup<T> {
  items: T[];
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface SearchResponseDto {
  query: string;
  type: SearchType;
  tracks?: SearchGroup<TrackDto>;
  artists?: SearchGroup<ArtistDto>;
  albums?: SearchGroup<AlbumDto>;
}

export interface TopTrackItemDto {
  rank: number;
  timeRange: TopTimeRange;
  periodPlayCount: number;
  track: TrackDto;
}

export interface TopArtistItemDto {
  rank: number;
  timeRange: TopTimeRange;
  totalPlayCount: number;
  artist: ArtistDto;
}

export interface RecommendedTrackItemDto {
  track: TrackDto;
  reason: RecommendationReason;
  /**
   * 0–1. Cosine similarity for `co_listened` (weighted mean over seeds for `for-you`);
   * always 0 for fallback reasons. An ordering hint only: never display it as a percentage.
   */
  score: number;
}

export interface GuestPlayResultDto {
  trackId: string;
  playCount: number;
  counted: boolean;
}

export interface PlaylistSummaryDto {
  id: string;
  name: string;
  description: string | null;
  trackCount: number;
  coverUrl: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
}

export interface PlaylistTrackItemDto {
  itemId: string;
  position: number;
  addedAt: string;
  track: TrackDto;
}

export interface PlaylistDetailDto {
  id: string;
  name: string;
  description: string | null;
  version: number;
  createdAt: string;
  updatedAt: string;
  tracks: PlaylistTrackItemDto[];
}

export interface LikedTrackEntryDto {
  id: string;
  likedAt: string;
  track: TrackDto;
}

export interface ArtistFollowStateDto {
  following: boolean;
  artistId: string;
  followerCount: number;
  followedAt: string | null;
}

export interface FollowedArtistEntryDto {
  id: string;
  followedAt: string;
  artist: ArtistDto;
}

export interface PlaybackHistoryItemDto {
  id: string;
  trackId: string;
  playbackSessionId: string;
  playedAt: string;
  listenedMs: number;
  track: TrackDto;
}

export interface CreatorRequestDto {
  id: string;
  userId: string;
  stageName: string;
  bio: string;
  portfolioUrl: string | null;
  status: CreatorRequestStatus;
  reviewedBy: string | null;
  reviewNote: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminTrackModerationDto extends TrackDto {
  ownerDisplayName: string | null;
}

export interface AdminArtistSummaryDto extends ArtistDto {
  status: TrackStatus;
  albumCount: number;
  trackCount: number;
  ownerDisplayName: string | null;
}

export interface AdminArtistDetailDto {
  artist: AdminArtistSummaryDto;
  albums: AlbumDto[];
  tracks: TrackDto[];
}

export interface AdminAlbumSummaryDto extends AlbumDto {
  status: TrackStatus;
  ownerDisplayName: string | null;
}

export interface AdminAlbumDetailDto {
  album: AdminAlbumSummaryDto;
  tracks: TrackDto[];
}

export interface AdminUserDto {
  id: string;
  displayName: string;
  artistName?: string | null;
  avatarUrl: string | null;
  role: UserRole;
  createdAt: string;
  trackCount: number;
  albumCount: number;
}

export interface AdminUserDetailDto {
  user: AdminUserDto;
  artists: ArtistDto[];
  albums: AlbumDto[];
  tracks: TrackDto[];
  playlistCount: number;
  likedTrackCount: number;
  followingCount: number;
  latestCreatorRequest: CreatorRequestDto | null;
}
