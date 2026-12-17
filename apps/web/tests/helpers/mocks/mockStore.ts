import type {
  AdminUserDto,
  AlbumDto,
  ArtistDto,
  AuthMeDto,
  AuthProvidersDto,
  CreatorRequestDto,
  FollowedArtistEntryDto,
  LikedTrackEntryDto,
  PlaybackHistoryItemDto,
  PlaylistDetailDto,
  RecommendedTrackItemDto,
  ThemeMode,
  TrackDto,
} from '@melofy/shared';
import { DEMO_ALBUMS, DEMO_ARTISTS, DEMO_TRACKS, findDemoTrackById } from '@melofy/shared';

export interface MockFaultRule {
  method?: string;
  pathPrefix: string;
  status: number;
  code: string;
  message: string;
  retryAfter?: number;
  delayMs?: number;
  once?: boolean;
}

export interface MockApiState {
  providers: AuthProvidersDto;
  authenticatedUser: AuthMeDto | null;
  tracks: TrackDto[];
  artists: ArtistDto[];
  albums: AlbumDto[];
  guestPlaySessions: Set<string>;
  playlists: PlaylistDetailDto[];
  liked: LikedTrackEntryDto[];
  followedArtists: FollowedArtistEntryDto[];
  history: PlaybackHistoryItemDto[];
  creatorRequest: CreatorRequestDto | null;
  adminCreatorRequests: CreatorRequestDto[];
  adminUsers: AdminUserDto[];
  theme: ThemeMode;
  faultRules: MockFaultRule[];
  simulatedDelayMs: number;
  /** Fixed recommendation items; `null` derives them from the catalog (first co_listened, rest popular). */
  recommendations: RecommendedTrackItemDto[] | null;
}

function cloneTracks(): TrackDto[] {
  return DEMO_TRACKS.map((track) => ({ ...track }));
}

function createInitialPlaylists(): PlaylistDetailDto[] {
  const t1 = findDemoTrackById('demo-track-001');
  const t2 = findDemoTrackById('demo-track-007');
  const t3 = findDemoTrackById('demo-track-011');
  const now = '2026-12-04T00:00:00.000Z';

  return [
    {
      id: '11111111-1111-4111-8111-111111111111',
      name: 'Study Session',
      description: 'Focus mix for coding and reading.',
      version: 0,
      createdAt: now,
      updatedAt: now,
      tracks: [t1, t2, t3]
        .filter((t): t is NonNullable<typeof t> => Boolean(t))
        .map((track, index) => ({
          itemId: `22222222-2222-4222-8222-22222222220${index + 1}`,
          position: index,
          addedAt: now,
          track: { ...track },
        })),
    },
  ];
}

function createInitialState(): MockApiState {
  return {
    providers: {
      googleEnabled: false,
      devDemoAuthEnabled: true,
    },
    authenticatedUser: null,
    tracks: cloneTracks(),
    artists: DEMO_ARTISTS.map((artist) => ({ ...artist, status: artist.status ?? 'PUBLISHED' })),
    albums: DEMO_ALBUMS.map((album) => ({ ...album, status: album.status ?? 'PUBLISHED' })),
    guestPlaySessions: new Set<string>(),
    playlists: createInitialPlaylists(),
    liked: [],
    followedArtists: [],
    history: [],
    creatorRequest: null,
    adminCreatorRequests: [
      {
        id: '99999999-9999-4999-8999-999999999901',
        userId: '660e8400-e29b-41d4-a716-446655440001',
        stageName: 'Amber Echoes',
        bio: 'Acoustic & ambient instrumental songwriter.',
        portfolioUrl: 'https://amberechoes.example.com',
        status: 'PENDING',
        reviewedBy: null,
        reviewNote: null,
        createdAt: '2026-12-08T00:00:00.000Z',
        updatedAt: '2026-12-08T00:00:00.000Z',
      },
      {
        id: '99999999-9999-4999-8999-999999999902',
        userId: '660e8400-e29b-41d4-a716-446655440002',
        stageName: 'LoFi Harbor',
        bio: 'Warm chill-hop percussion and tape loops.',
        portfolioUrl: null,
        status: 'PENDING',
        reviewedBy: null,
        reviewNote: null,
        createdAt: '2026-12-07T00:00:00.000Z',
        updatedAt: '2026-12-07T00:00:00.000Z',
      },
    ],
    adminUsers: [
      {
        id: '880e8400-e29b-41d4-a716-446655440003',
        displayName: 'Melofy Admin',
        artistName: null,
        avatarUrl: null,
        role: 'ADMIN',
        createdAt: '2026-12-01T00:00:00.000Z',
        trackCount: 0,
        albumCount: 0,
      },
      {
        id: '660e8400-e29b-41d4-a716-446655440001',
        displayName: 'Amber Listener',
        artistName: 'Amber Echoes',
        avatarUrl: null,
        role: 'USER',
        createdAt: '2026-12-02T00:00:00.000Z',
        trackCount: 2,
        albumCount: 1,
      },
      {
        id: '660e8400-e29b-41d4-a716-446655440002',
        displayName: 'Harbor Beats',
        artistName: null,
        avatarUrl: null,
        role: 'USER',
        createdAt: '2026-12-03T00:00:00.000Z',
        trackCount: 0,
        albumCount: 0,
      },
    ],
    theme: 'SYSTEM',
    faultRules: [],
    simulatedDelayMs: 0,
    recommendations: null,
  };
}

let state: MockApiState = createInitialState();

export function getMockState(): MockApiState {
  return state;
}

export function resetMockApiState(): void {
  state = createInitialState();
}

export function setMockAuthenticatedUser(user: Partial<AuthMeDto> | null): AuthMeDto | null {
  if (!user) {
    state.authenticatedUser = null;
    return null;
  }
  const now = new Date().toISOString();
  state.authenticatedUser = {
    id: user.id ?? '550e8400-e29b-41d4-a716-446655440000',
    displayName: user.displayName ?? 'Melofy Demo User',
    avatarUrl: user.avatarUrl ?? null,
    role: user.role ?? 'USER',
    creatorRequestStatus: user.creatorRequestStatus ?? null,
    providers: user.providers ?? ['GOOGLE'],
    connected: user.connected ?? { google: true },
    preferences: user.preferences ?? { theme: state.theme },
    csrfToken: user.csrfToken ?? 'csrf_mock_session_token',
    lastAuthenticatedAt: user.lastAuthenticatedAt ?? now,
    reauthRequiredForDelete: user.reauthRequiredForDelete ?? false,
  };
  return state.authenticatedUser;
}

export function setMockProviders(providers: Partial<AuthProvidersDto>): void {
  state.providers = { ...state.providers, ...providers };
}

export function setMockSimulatedDelay(delayMs: number): void {
  state.simulatedDelayMs = Math.max(0, delayMs);
}

export function addMockFaultRule(rule: MockFaultRule): void {
  state.faultRules.push(rule);
}

export function clearMockFaultRules(): void {
  state.faultRules = [];
}
