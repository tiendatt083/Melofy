import type {
  AuthMeDto,
  AuthProvidersDto,
  DemoHistoryItemDto,
  LikedTrackEntryDto,
  PlaylistDetailDto,
  ThemeMode,
} from '@melofy/shared';
import { findDemoTrackById } from '@melofy/shared';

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
  playlists: PlaylistDetailDto[];
  liked: LikedTrackEntryDto[];
  history: DemoHistoryItemDto[];
  theme: ThemeMode;
  faultRules: MockFaultRule[];
  simulatedDelayMs: number;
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
          track,
        })),
    },
  ];
}

function createInitialState(): MockApiState {
  return {
    providers: {
      googleEnabled: false,
      spotifyAuthEnabled: false,
      spotifyCatalogEnabled: false,
      devDemoAuthEnabled: true,
    },
    authenticatedUser: null,
    playlists: createInitialPlaylists(),
    liked: [],
    history: [],
    theme: 'SYSTEM',
    faultRules: [],
    simulatedDelayMs: 0,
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
    providers: user.providers ?? ['GOOGLE'],
    connected: user.connected ?? { google: true, spotify: false },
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
