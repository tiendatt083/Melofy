import type {
  AuthProvider,
  ErrorCode,
  MusicSource,
  SearchType,
  ThemeMode,
  TopTimeRange,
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
  };
  timestamp: string;
}

export interface AuthProvidersDto {
  googleEnabled: boolean;
  spotifyAuthEnabled: boolean;
  spotifyCatalogEnabled: boolean;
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
  providers: AuthProvider[];
  connected: {
    google: boolean;
    spotify: boolean;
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
  source: MusicSource;
  title: string;
  artistIds: string[];
  artistNames: string[];
  albumId: string;
  albumTitle: string;
  durationMs: number;
  coverUrl: string | null;
  externalUrl: string | null;
}

export interface AlbumDto {
  id: string;
  source: MusicSource;
  title: string;
  artistIds: string[];
  artistNames: string[];
  coverUrl: string | null;
  releaseDate: string | null;
  totalTracks: number | null;
  externalUrl: string | null;
}

export interface ArtistDto {
  id: string;
  source: MusicSource;
  name: string;
  coverUrl: string | null;
  externalUrl: string | null;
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
  source: MusicSource;
  hero: HomeHeroDto | null;
  sections: {
    discoverAlbums: AlbumDto[];
    freshPicks: TrackDto[];
    featuredArtists: ArtistDto[];
  };
  attribution: {
    provider: 'spotify';
    notice: string;
  } | null;
}

export interface SearchGroup<T> {
  items: T[];
  limit: number;
  offset: number;
  hasMore: boolean;
}

export interface SearchResponseDto {
  source: MusicSource;
  query: string;
  type: SearchType;
  tracks?: SearchGroup<TrackDto>;
  artists?: SearchGroup<ArtistDto>;
  albums?: SearchGroup<AlbumDto>;
}

export interface TopTrackItemDto {
  rank: number;
  timeRange: TopTimeRange;
  isSample: boolean;
  track: TrackDto;
}

export interface TopArtistItemDto {
  rank: number;
  timeRange: TopTimeRange;
  isSample: boolean;
  artist: ArtistDto;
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

export interface DemoHistoryItemDto {
  id: string;
  demoTrackId: string;
  playbackSessionId: string;
  playedAt: string;
  listenedMs: number;
  track: TrackDto;
}
