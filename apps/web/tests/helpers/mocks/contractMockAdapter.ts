import type {
  AdminAlbumDetailDto,
  AdminAlbumSummaryDto,
  AdminArtistDetailDto,
  AdminArtistSummaryDto,
  AdminTrackModerationDto,
  AdminUserDetailDto,
  AlbumDto,
  ApiError,
  ArtistDto,
  CreatorRequestDto,
  HomeResponseDto,
  PlaylistDetailDto,
  PlaylistSummaryDto,
  RecommendedTrackItemDto,
  SearchResponseDto,
  TopArtistItemDto,
  TopTimeRange,
  TopTrackItemDto,
  TrackDto,
} from '@melofy/shared';
import {
  AdminAlbumVisibilitySchema,
  AdminArtistVisibilitySchema,
  AdminTrackVisibilitySchema,
  AdminUserRolePatchSchema,
  CreatorAlbumUpsertSchema,
  CreatorArtistUpsertSchema,
  CreatorRequestCreateSchema,
  CreatorRequestReviewSchema,
  CreatorTrackPatchSchema,
  DEMO_ALBUMS,
  DEMO_ARTISTS,
  DEMO_HOME_FEATURED,
  DeleteAccountSchema,
  GuestPlayEventSchema,
  HistoryCreateSchema,
  MELOFY_LIMITS,
  PlaylistAddTrackSchema,
  PlaylistCreateSchema,
  PlaylistPatchSchema,
  PlaylistReorderSchema,
  PreferencesPatchSchema,
  RecommendationsQuerySchema,
  findDemoAlbumById,
  findDemoArtistById,
  getHistoryThresholdMs,
} from '@melofy/shared';
import {
  AxiosError,
  AxiosHeaders,
  type AxiosAdapter,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from 'axios';
import { getMockState, setMockAuthenticatedUser } from './mockStore.js';

let requestCounter = 0;
let uuidCounter = 1;

function nextRequestId(): string {
  requestCounter += 1;
  return `req_mock_${String(requestCounter).padStart(4, '0')}`;
}

function nextMockUuid(): string {
  const hex = String(uuidCounter++).padStart(12, '0');
  return `33333333-3333-4333-8333-${hex}`;
}

function buildErrorResponse(
  config: InternalAxiosRequestConfig,
  status: number,
  code: string,
  message: string,
  extra?: { details?: Array<{ path: string; message: string }>; retryAfter?: number },
): AxiosError<ApiError> {
  const payload: ApiError = {
    success: false,
    error: {
      code,
      message,
      ...(extra?.details ? { details: extra.details } : {}),
      ...(extra?.retryAfter !== undefined ? { retryAfter: extra.retryAfter } : {}),
    },
    requestId: nextRequestId(),
  };

  const headers = new AxiosHeaders({ 'content-type': 'application/json' });
  if (extra?.retryAfter !== undefined) {
    headers.set('Retry-After', String(extra.retryAfter));
  }

  const response: AxiosResponse<ApiError> = {
    data: payload,
    status,
    statusText: String(status),
    headers,
    config,
  };

  return new AxiosError<ApiError>(message, String(status), config, undefined, response);
}

function buildSuccessResponse<T>(
  config: InternalAxiosRequestConfig,
  status: number,
  data: T,
  extraHeaders?: Record<string, string>,
): AxiosResponse<T> {
  const headers = new AxiosHeaders({ 'content-type': 'application/json', ...extraHeaders });
  return {
    data,
    status,
    statusText: String(status),
    headers,
    config,
  };
}

function normalizePath(config: InternalAxiosRequestConfig): string {
  const rawUrl = config.url ?? '/';
  const pathname = rawUrl.split('?')[0] ?? '/';
  return pathname.startsWith('/api/v1') ? pathname.slice('/api/v1'.length) || '/' : pathname;
}

function getQueryParams(config: InternalAxiosRequestConfig): URLSearchParams {
  const params = new URLSearchParams();
  const rawUrl = config.url ?? '';
  const qIndex = rawUrl.indexOf('?');
  if (qIndex >= 0) {
    const fromUrl = new URLSearchParams(rawUrl.slice(qIndex + 1));
    fromUrl.forEach((v, k) => params.set(k, v));
  }
  if (config.params && typeof config.params === 'object') {
    for (const [k, v] of Object.entries(config.params as Record<string, unknown>)) {
      if (v !== undefined && v !== null) {
        params.set(k, String(v));
      }
    }
  }
  return params;
}

function parseBody(config: InternalAxiosRequestConfig): unknown {
  if (typeof config.data === 'string') {
    try {
      return JSON.parse(config.data);
    } catch {
      return Symbol.for('MALFORMED_JSON');
    }
  }
  return config.data;
}

function waitWithSignalAndTimeout(
  delayMs: number,
  config: InternalAxiosRequestConfig,
): Promise<void> {
  const signal = config.signal;
  if (signal?.aborted) {
    return Promise.reject(new AxiosError('Request aborted', 'ERR_CANCELED', config));
  }

  const timeout = config.timeout ?? 0;
  if (delayMs <= 0 && timeout <= 0) {
    return Promise.resolve();
  }

  const effectiveWait = delayMs;
  if (timeout > 0 && effectiveWait > timeout) {
    return new Promise((_resolve, reject) => {
      const timer = setTimeout(() => {
        reject(new AxiosError(`timeout of ${timeout}ms exceeded`, 'ECONNABORTED', config));
      }, timeout);
      signal?.addEventListener?.(
        'abort',
        () => {
          clearTimeout(timer);
          reject(new AxiosError('Request aborted', 'ERR_CANCELED', config));
        },
        { once: true },
      );
    });
  }

  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => resolve(), effectiveWait);
    signal?.addEventListener?.(
      'abort',
      () => {
        clearTimeout(timer);
        reject(new AxiosError('Request aborted', 'ERR_CANCELED', config));
      },
      { once: true },
    );
  });
}

function parseLimitOffset(
  params: URLSearchParams,
  defaultLimit: number = MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT,
  maxLimit: number = MELOFY_LIMITS.PAGINATION_MAX_LIMIT,
): { limit: number; offset: number } | null {
  const rawLimit = params.get('limit');
  const rawOffset = params.get('offset');
  const limit = rawLimit !== null ? Number(rawLimit) : defaultLimit;
  const offset = rawOffset !== null ? Number(rawOffset) : 0;
  if (!Number.isInteger(limit) || limit < 1 || limit > maxLimit) {
    return null;
  }
  if (!Number.isInteger(offset) || offset < 0) {
    return null;
  }
  return { limit, offset };
}

function clonePlaylist(playlist: PlaylistDetailDto): PlaylistDetailDto {
  return {
    ...playlist,
    tracks: playlist.tracks.map((item) => ({
      ...item,
      track: { ...item.track },
    })),
  };
}

function paginate<T>(items: readonly T[], limit: number, offset: number) {
  const sliced = items.slice(offset, offset + limit);
  return {
    items: sliced,
    limit,
    offset,
    hasMore: offset + sliced.length < items.length,
  };
}

/** Fixed items when a test set them; otherwise PUBLISHED tracks by plays, minus `skipIds`. */
function mockRecommendations(
  skipIds: ReadonlySet<string>,
  limit: number,
): RecommendedTrackItemDto[] {
  const state = getMockState();
  if (state.recommendations) return state.recommendations.slice(0, limit);
  return state.tracks
    .filter((track) => track.status === 'PUBLISHED' && !skipIds.has(track.id))
    .sort((a, b) => b.playCount - a.playCount)
    .slice(0, limit)
    .map((track, index) => ({
      track,
      reason: index === 0 ? 'co_listened' : 'popular',
      score: index === 0 ? 0.8 : 0,
    }));
}

function requireAuth(
  config: InternalAxiosRequestConfig,
  method: string,
): AxiosError<ApiError> | null {
  const state = getMockState();
  if (!state.authenticatedUser) {
    return buildErrorResponse(config, 401, 'UNAUTHORIZED', 'Authentication required');
  }
  if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
    const headers = AxiosHeaders.from(config.headers);
    const csrf = headers.get(MELOFY_LIMITS.CSRF_HEADER);
    if (csrf !== state.authenticatedUser.csrfToken) {
      return buildErrorResponse(config, 403, 'CSRF_INVALID', 'Invalid CSRF token');
    }
  }
  return null;
}

function readFormFields(body: unknown): Record<string, unknown> {
  if (body instanceof FormData) {
    const out: Record<string, unknown> = {};
    body.forEach((value, key) => {
      if (typeof value === 'string') {
        out[key] = value;
      } else {
        out[key] = value;
      }
    });
    return out;
  }
  return (body && typeof body === 'object' ? body : {}) as Record<string, unknown>;
}

function getCreatorScopeUserId(): string | null {
  const user = getMockState().authenticatedUser;
  if (!user) return null;
  return user.role === 'ADMIN' ? null : user.id;
}

export const contractMockAdapter: AxiosAdapter = async (config) => {
  const state = getMockState();
  const method = (config.method ?? 'GET').toUpperCase();
  const path = normalizePath(config);
  const params = getQueryParams(config);

  const matchingFaultIdx = state.faultRules.findIndex(
    (rule) =>
      path.startsWith(rule.pathPrefix) && (!rule.method || rule.method.toUpperCase() === method),
  );
  const matchingFault = matchingFaultIdx >= 0 ? state.faultRules[matchingFaultIdx] : undefined;
  if (matchingFault?.once && matchingFaultIdx >= 0) {
    state.faultRules.splice(matchingFaultIdx, 1);
  }

  const delay = matchingFault?.delayMs ?? state.simulatedDelayMs;
  await waitWithSignalAndTimeout(delay, config);

  if (matchingFault) {
    throw buildErrorResponse(
      config,
      matchingFault.status,
      matchingFault.code,
      matchingFault.message,
      matchingFault.retryAfter !== undefined ? { retryAfter: matchingFault.retryAfter } : undefined,
    );
  }

  const parsedBody = parseBody(config);
  if (parsedBody === Symbol.for('MALFORMED_JSON')) {
    throw buildErrorResponse(config, 400, 'MALFORMED_JSON', 'Malformed JSON body');
  }

  // --- System & Auth ---
  if (method === 'GET' && path === '/health') {
    return buildSuccessResponse(config, 200, {
      success: true,
      data: {
        status: 'ok',
        readiness: { catalog: 'ready', database: 'ready' },
        timestamp: new Date().toISOString(),
      },
    });
  }

  if (method === 'GET' && path === '/auth/providers') {
    return buildSuccessResponse(config, 200, {
      success: true,
      data: state.providers,
    });
  }

  if (method === 'POST' && path === '/auth/dev-demo') {
    if (!state.providers.devDemoAuthEnabled || (import.meta.env.PROD && !import.meta.env.VITEST)) {
      throw buildErrorResponse(config, 404, 'NOT_FOUND', 'Route not found');
    }
    const body =
      (parsedBody as { userSlot?: 'primary' | 'secondary' | 'creator' | 'admin' } | undefined) ??
      {};
    const user =
      body.userSlot === 'secondary'
        ? setMockAuthenticatedUser({
            id: '660e8400-e29b-41d4-a716-446655440001',
            displayName: 'Secondary Demo User',
            role: 'USER',
            csrfToken: 'csrf_mock_secondary_token',
          })
        : body.userSlot === 'creator'
          ? setMockAuthenticatedUser({
              id: '770e8400-e29b-41d4-a716-446655440002',
              displayName: 'Melofy Creator',
              role: 'CREATOR',
              csrfToken: 'csrf_mock_creator_token',
            })
          : body.userSlot === 'admin'
            ? setMockAuthenticatedUser({
                id: '880e8400-e29b-41d4-a716-446655440003',
                displayName: 'Melofy Admin',
                role: 'ADMIN',
                csrfToken: 'csrf_mock_admin_token',
              })
            : setMockAuthenticatedUser({ role: 'USER' });
    return buildSuccessResponse(config, 200, { success: true, data: user });
  }

  if (method === 'GET' && path === '/auth/me') {
    if (!state.authenticatedUser) {
      throw buildErrorResponse(config, 401, 'UNAUTHORIZED', 'Authentication required');
    }
    return buildSuccessResponse(config, 200, {
      success: true,
      data: state.authenticatedUser,
    });
  }

  if (method === 'POST' && path === '/auth/logout') {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    state.authenticatedUser = null;
    return buildSuccessResponse(config, 204, undefined);
  }

  if (method === 'DELETE' && path === '/users/me') {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    const parsed = DeleteAccountSchema.safeParse(parsedBody);
    if (!parsed.success) {
      throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Confirmation text must be DELETE');
    }
    if (state.authenticatedUser?.reauthRequiredForDelete) {
      throw buildErrorResponse(config, 403, 'REAUTH_REQUIRED', 'Recent re-authentication required');
    }
    state.authenticatedUser = null;
    state.playlists = [];
    state.liked = [];
    state.history = [];
    state.creatorRequest = null;
    return buildSuccessResponse(config, 204, undefined);
  }

  // --- Music Catalog ---
  const findTrack = (id: string) => state.tracks.find((item) => item.id === id);

  if (method === 'GET' && path === '/music/home') {
    const homeData: HomeResponseDto = {
      hero: {
        eyebrow: 'FIND YOUR FREQUENCY',
        title: 'Music for every mood.',
        subtitle: 'Curate your own sound space.',
        ctaLabel: 'Explore collections',
        ctaHref: '/search',
        featuredAlbumId: DEMO_HOME_FEATURED.featuredAlbumId,
      },
      sections: {
        discoverAlbums: DEMO_HOME_FEATURED.discoverAlbumIds
          .map((id) => findDemoAlbumById(id))
          .filter((item): item is AlbumDto => Boolean(item)),
        freshPicks: DEMO_HOME_FEATURED.freshPickTrackIds
          .map((id) => findTrack(id))
          .filter((item): item is TrackDto => Boolean(item)),
        featuredArtists: DEMO_HOME_FEATURED.featuredArtistIds
          .map((id) => findDemoArtistById(id))
          .filter((item): item is ArtistDto => Boolean(item)),
      },
    };
    return buildSuccessResponse(config, 200, { success: true, data: homeData });
  }

  if (method === 'GET' && path === '/music/search') {
    const q = (params.get('q') ?? '').trim();
    const type = (params.get('type') ?? 'all') as 'all' | 'track' | 'artist' | 'album';
    if (q.length < MELOFY_LIMITS.SEARCH_MIN_CHARS || q.length > MELOFY_LIMITS.SEARCH_MAX_CHARS) {
      throw buildErrorResponse(
        config,
        400,
        'VALIDATION_ERROR',
        'Query q must be between 2 and 100 characters',
        { details: [{ path: 'q', message: 'Minimum 2 characters required' }] },
      );
    }
    const paging = parseLimitOffset(params, MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT, 100);
    if (!paging) {
      throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination parameters');
    }
    const term = q.toLowerCase();
    const tracksOffset = Number(params.get('tracksOffset') ?? paging.offset);
    const artistsOffset = Number(params.get('artistsOffset') ?? paging.offset);
    const albumsOffset = Number(params.get('albumsOffset') ?? paging.offset);

    const matchedTracks = state.tracks.filter(
      (t) =>
        t.status === 'PUBLISHED' &&
        (t.title.toLowerCase().includes(term) ||
          t.artistNames.some((n) => n.toLowerCase().includes(term)) ||
          (t.albumTitle ?? '').toLowerCase().includes(term)),
    );
    const matchedArtists = DEMO_ARTISTS.filter((a) => a.name.toLowerCase().includes(term));
    const matchedAlbums = DEMO_ALBUMS.filter(
      (a) =>
        a.title.toLowerCase().includes(term) ||
        a.artistNames.some((n) => n.toLowerCase().includes(term)),
    );

    const payload: SearchResponseDto = {
      query: q,
      type,
      ...(type === 'all' || type === 'track'
        ? { tracks: paginate(matchedTracks, paging.limit, tracksOffset) }
        : {}),
      ...(type === 'all' || type === 'artist'
        ? { artists: paginate(matchedArtists, paging.limit, artistsOffset) }
        : {}),
      ...(type === 'all' || type === 'album'
        ? { albums: paginate(matchedAlbums, paging.limit, albumsOffset) }
        : {}),
    };
    return buildSuccessResponse(config, 200, { success: true, data: payload });
  }

  if (method === 'POST' && path.startsWith('/music/tracks/') && path.endsWith('/play')) {
    const rawId = path.slice('/music/tracks/'.length, -'/play'.length);
    const id = decodeURIComponent(rawId);
    const parsed = GuestPlayEventSchema.safeParse(parsedBody);
    if (!parsed.success) {
      throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid guest play event');
    }
    const track = findTrack(id);
    if (!track || track.status !== 'PUBLISHED') {
      throw buildErrorResponse(config, 404, 'RESOURCE_NOT_FOUND', 'Track not found');
    }
    const dedupeKey = `${track.id}::${parsed.data.playbackSessionId}`;
    let counted = false;
    if (!state.guestPlaySessions.has(dedupeKey)) {
      state.guestPlaySessions.add(dedupeKey);
      track.playCount += 1;
      counted = true;
    }
    return buildSuccessResponse(config, 200, {
      success: true,
      data: {
        trackId: track.id,
        counted,
        playCount: track.playCount,
      },
    });
  }

  if (method === 'GET' && path.startsWith('/music/tracks/') && path.endsWith('/similar')) {
    const id = decodeURIComponent(path.slice('/music/tracks/'.length, -'/similar'.length));
    const query = RecommendationsQuerySchema.safeParse(Object.fromEntries(params));
    if (!query.success) throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid limit');
    const seed = findTrack(id);
    if (!seed || seed.status !== 'PUBLISHED') {
      throw buildErrorResponse(config, 404, 'TRACK_NOT_FOUND', 'Track not found');
    }
    return buildSuccessResponse(config, 200, {
      success: true,
      data: mockRecommendations(new Set([seed.id]), query.data.limit),
    });
  }

  if (method === 'GET' && path === '/recommendations/for-you') {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    const query = RecommendationsQuerySchema.safeParse(Object.fromEntries(params));
    if (!query.success) throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid limit');
    const liked = new Set(state.liked.map((entry) => entry.track.id));
    return buildSuccessResponse(config, 200, {
      success: true,
      data: mockRecommendations(liked, query.data.limit),
    });
  }

  if (method === 'GET' && path.startsWith('/music/tracks/')) {
    const id = decodeURIComponent(path.slice('/music/tracks/'.length));
    const track = findTrack(id);
    if (!track) {
      throw buildErrorResponse(config, 404, 'TRACK_NOT_FOUND', 'Track not found');
    }
    return buildSuccessResponse(config, 200, { success: true, data: track });
  }

  if (method === 'GET' && path.startsWith('/music/artists/')) {
    const rest = path.slice('/music/artists/'.length);
    if (rest.endsWith('/albums')) {
      const id = decodeURIComponent(rest.slice(0, -'/albums'.length));
      const artist =
        state.artists.find((a) => a.id === id && a.status !== 'HIDDEN') ?? findDemoArtistById(id);
      if (!artist) {
        throw buildErrorResponse(config, 404, 'ARTIST_NOT_FOUND', 'Artist not found');
      }
      const paging = parseLimitOffset(params);
      if (!paging) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination');
      }
      const albums = state.albums.filter(
        (a) => a.status !== 'HIDDEN' && a.artistIds.includes(artist.id),
      );
      const page = paginate(albums, paging.limit, paging.offset);
      return buildSuccessResponse(config, 200, {
        success: true,
        data: page.items,
        pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
      });
    }
    const id = decodeURIComponent(rest);
    const artist =
      state.artists.find((a) => a.id === id && a.status !== 'HIDDEN') ?? findDemoArtistById(id);
    if (!artist) {
      throw buildErrorResponse(config, 404, 'ARTIST_NOT_FOUND', 'Artist not found');
    }
    const followBonus = state.followedArtists.filter(
      (entry) => entry.artist.id === artist.id,
    ).length;
    return buildSuccessResponse(config, 200, {
      success: true,
      data: {
        ...artist,
        followerCount: (artist.followerCount ?? 0) + followBonus,
      },
    });
  }

  if (method === 'GET' && path === '/music/albums') {
    const paging = parseLimitOffset(params);
    if (!paging) {
      throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination');
    }
    const q = (params.get('q') ?? '').trim().toLowerCase();
    const visible = state.albums.filter((album) => {
      if (album.status === 'HIDDEN') return false;
      const hasTrack = state.tracks.some((t) => t.albumId === album.id && t.status === 'PUBLISHED');
      if (!hasTrack) return false;
      if (!q) return true;
      return (
        album.title.toLowerCase().includes(q) ||
        album.artistNames.some((name) => name.toLowerCase().includes(q))
      );
    });
    const page = paginate(visible, paging.limit, paging.offset);
    return buildSuccessResponse(config, 200, {
      success: true,
      data: page.items,
      pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
    });
  }

  if (method === 'GET' && path === '/music/artists') {
    const paging = parseLimitOffset(params);
    if (!paging) {
      throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination');
    }
    const q = (params.get('q') ?? '').trim().toLowerCase();
    const visible = state.artists.filter((artist) => {
      if (artist.status === 'HIDDEN') return false;
      if (!q) return true;
      return artist.name.toLowerCase().includes(q);
    });
    const page = paginate(visible, paging.limit, paging.offset);
    return buildSuccessResponse(config, 200, {
      success: true,
      data: page.items,
      pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
    });
  }

  if (method === 'GET' && path.startsWith('/music/albums/')) {
    const rest = path.slice('/music/albums/'.length);
    if (rest.endsWith('/tracks')) {
      const id = decodeURIComponent(rest.slice(0, -'/tracks'.length));
      const album = findDemoAlbumById(id);
      if (!album) {
        throw buildErrorResponse(config, 404, 'ALBUM_NOT_FOUND', 'Album not found');
      }
      const paging = parseLimitOffset(params);
      if (!paging) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination');
      }
      const tracks = state.tracks.filter((t) => t.albumId === album.id && t.status === 'PUBLISHED');
      const page = paginate(tracks, paging.limit, paging.offset);
      return buildSuccessResponse(config, 200, {
        success: true,
        data: page.items,
        pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
      });
    }
    const id = decodeURIComponent(rest);
    const album = findDemoAlbumById(id);
    if (!album) {
      throw buildErrorResponse(config, 404, 'ALBUM_NOT_FOUND', 'Album not found');
    }
    return buildSuccessResponse(config, 200, { success: true, data: album });
  }

  if (method === 'GET' && path.startsWith('/music/top/')) {
    const type = path.slice('/music/top/'.length);
    const timeRange = (params.get('timeRange') ?? 'medium_term') as TopTimeRange;
    if (type !== 'tracks' && type !== 'artists') {
      throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid top item type');
    }
    if (!['short_term', 'medium_term', 'long_term'].includes(timeRange)) {
      throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid timeRange');
    }
    const paging = parseLimitOffset(params, 20, MELOFY_LIMITS.TOP_ITEMS_MAX_LIMIT);
    if (!paging) {
      throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination');
    }
    if (type === 'tracks') {
      const sorted = [...state.tracks]
        .filter((t) => t.status === 'PUBLISHED')
        .sort((a, b) => b.playCount - a.playCount);
      const all: TopTrackItemDto[] = sorted.map((track, idx) => ({
        rank: idx + 1,
        timeRange,
        periodPlayCount: track.playCount,
        track,
      }));
      const page = paginate(all, paging.limit, paging.offset);
      return buildSuccessResponse(config, 200, {
        success: true,
        data: page.items,
        pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
      });
    }
    const artistTotals = new Map<string, number>();
    for (const track of state.tracks) {
      if (track.status !== 'PUBLISHED') continue;
      for (const artistId of track.artistIds) {
        artistTotals.set(artistId, (artistTotals.get(artistId) ?? 0) + track.playCount);
      }
    }
    const sortedArtists = [...DEMO_ARTISTS].sort(
      (a, b) => (artistTotals.get(b.id) ?? 0) - (artistTotals.get(a.id) ?? 0),
    );
    const all: TopArtistItemDto[] = sortedArtists.map((artist, idx) => ({
      rank: idx + 1,
      timeRange,
      totalPlayCount: artistTotals.get(artist.id) ?? 0,
      artist,
    }));
    const page = paginate(all, paging.limit, paging.offset);
    return buildSuccessResponse(config, 200, {
      success: true,
      data: page.items,
      pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
    });
  }

  // --- Playlists ---
  if (path === '/playlists') {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    if (method === 'GET') {
      const paging = parseLimitOffset(params);
      if (!paging) throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination');
      const summaries: PlaylistSummaryDto[] = state.playlists.map((pl) => ({
        id: pl.id,
        name: pl.name,
        description: pl.description,
        trackCount: pl.tracks.length,
        coverUrl: pl.tracks[0]?.track.coverUrl ?? null,
        version: pl.version,
        createdAt: pl.createdAt,
        updatedAt: pl.updatedAt,
      }));
      const page = paginate(summaries, paging.limit, paging.offset);
      return buildSuccessResponse(config, 200, {
        success: true,
        data: page.items,
        pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
      });
    }
    if (method === 'POST') {
      const parsed = PlaylistCreateSchema.safeParse(parsedBody);
      if (!parsed.success) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid playlist input');
      }
      if (state.playlists.length >= MELOFY_LIMITS.MAX_PLAYLISTS_PER_USER) {
        throw buildErrorResponse(config, 422, 'PLAYLIST_LIMIT_REACHED', 'Playlist limit reached');
      }
      const now = new Date().toISOString();
      const created: PlaylistDetailDto = {
        id: nextMockUuid(),
        name: parsed.data.name,
        description: parsed.data.description ?? null,
        version: 0,
        createdAt: now,
        updatedAt: now,
        tracks: [],
      };
      state.playlists.unshift(created);
      return buildSuccessResponse(config, 201, { success: true, data: clonePlaylist(created) });
    }
  }

  if (path.startsWith('/playlists/')) {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    const segments = path.slice('/playlists/'.length).split('/');
    const playlistId = segments[0];
    const playlist = state.playlists.find((p) => p.id === playlistId);
    if (!playlist) {
      throw buildErrorResponse(config, 404, 'PLAYLIST_NOT_FOUND', 'Playlist not found');
    }

    if (segments.length === 1) {
      if (method === 'GET') {
        return buildSuccessResponse(config, 200, { success: true, data: clonePlaylist(playlist) });
      }
      if (method === 'PATCH') {
        const parsed = PlaylistPatchSchema.safeParse(parsedBody);
        if (!parsed.success) {
          throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid playlist patch');
        }
        if (parsed.data.version !== playlist.version) {
          throw buildErrorResponse(config, 409, 'VERSION_CONFLICT', 'Playlist version conflict');
        }
        if (parsed.data.name !== undefined) playlist.name = parsed.data.name;
        if (parsed.data.description !== undefined) playlist.description = parsed.data.description;
        playlist.version += 1;
        playlist.updatedAt = new Date().toISOString();
        return buildSuccessResponse(config, 200, { success: true, data: clonePlaylist(playlist) });
      }
      if (method === 'DELETE') {
        const versionRaw = params.get('version');
        if (versionRaw !== null && Number(versionRaw) !== playlist.version) {
          throw buildErrorResponse(config, 409, 'VERSION_CONFLICT', 'Playlist version conflict');
        }
        state.playlists = state.playlists.filter((p) => p.id !== playlist.id);
        return buildSuccessResponse(config, 204, undefined);
      }
    }

    if (segments.length === 2 && segments[1] === 'tracks' && method === 'POST') {
      const parsed = PlaylistAddTrackSchema.safeParse(parsedBody);
      if (!parsed.success) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid track add payload');
      }
      if (parsed.data.version !== playlist.version) {
        throw buildErrorResponse(config, 409, 'VERSION_CONFLICT', 'Playlist version conflict');
      }
      const track = findTrack(parsed.data.trackId);
      if (!track) {
        throw buildErrorResponse(config, 422, 'INVALID_TRACK', 'Unknown track');
      }
      if (playlist.tracks.length >= MELOFY_LIMITS.MAX_TRACKS_PER_PLAYLIST) {
        throw buildErrorResponse(
          config,
          422,
          'TRACK_LIMIT_REACHED',
          'Playlist track limit reached',
        );
      }
      if (playlist.tracks.some((item) => item.track.id === track.id)) {
        throw buildErrorResponse(
          config,
          409,
          'TRACK_ALREADY_IN_PLAYLIST',
          'Track already in playlist',
        );
      }
      const now = new Date().toISOString();
      playlist.tracks.push({
        itemId: nextMockUuid(),
        position: playlist.tracks.length,
        addedAt: now,
        track: { ...track },
      });
      playlist.version += 1;
      playlist.updatedAt = now;
      return buildSuccessResponse(config, 201, { success: true, data: clonePlaylist(playlist) });
    }

    if (
      segments.length === 3 &&
      segments[1] === 'tracks' &&
      segments[2] === 'reorder' &&
      method === 'PATCH'
    ) {
      const parsed = PlaylistReorderSchema.safeParse(parsedBody);
      if (!parsed.success) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid reorder payload');
      }
      if (parsed.data.version !== playlist.version) {
        throw buildErrorResponse(config, 409, 'VERSION_CONFLICT', 'Playlist version conflict');
      }
      const currentIds = new Set(playlist.tracks.map((t) => t.itemId));
      const uniqueNewIds = new Set(parsed.data.itemIds);
      if (
        parsed.data.itemIds.length !== playlist.tracks.length ||
        uniqueNewIds.size !== currentIds.size ||
        parsed.data.itemIds.some((id) => !currentIds.has(id))
      ) {
        throw buildErrorResponse(
          config,
          400,
          'INVALID_REORDER_PERMUTATION',
          'Reorder itemIds must be an exact permutation of current playlist tracks',
        );
      }
      const byId = new Map(playlist.tracks.map((item) => [item.itemId, item]));
      playlist.tracks = parsed.data.itemIds.map((id, position) => ({
        ...byId.get(id)!,
        position,
      }));
      playlist.version += 1;
      playlist.updatedAt = new Date().toISOString();
      return buildSuccessResponse(config, 200, { success: true, data: clonePlaylist(playlist) });
    }

    if (segments.length === 3 && segments[1] === 'tracks' && method === 'DELETE') {
      const itemId = segments[2];
      const versionRaw = params.get('version');
      const version = versionRaw !== null ? Number(versionRaw) : Number.NaN;
      if (!Number.isInteger(version) || version < 0) {
        throw buildErrorResponse(
          config,
          400,
          'VALIDATION_ERROR',
          'Query parameter version is required',
        );
      }
      if (version !== playlist.version) {
        throw buildErrorResponse(config, 409, 'VERSION_CONFLICT', 'Playlist version conflict');
      }
      const exists = playlist.tracks.some((item) => item.itemId === itemId);
      if (!exists) {
        throw buildErrorResponse(
          config,
          404,
          'PLAYLIST_NOT_FOUND',
          'Playlist track item not found',
        );
      }
      playlist.tracks = playlist.tracks
        .filter((item) => item.itemId !== itemId)
        .map((item, position) => ({ ...item, position }));
      playlist.version += 1;
      playlist.updatedAt = new Date().toISOString();
      return buildSuccessResponse(config, 204, undefined, {
        'x-playlist-version': String(playlist.version),
      });
    }
  }

  // --- Liked Songs ---
  if (method === 'GET' && path === '/library/liked') {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    const paging = parseLimitOffset(params);
    if (!paging) throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination');
    const page = paginate(state.liked, paging.limit, paging.offset);
    return buildSuccessResponse(config, 200, {
      success: true,
      data: page.items,
      pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
    });
  }

  if (path.startsWith('/library/liked/tracks/')) {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    const trackId = decodeURIComponent(path.slice('/library/liked/tracks/'.length));
    const track = findTrack(trackId);

    if (method === 'GET') {
      if (!track) throw buildErrorResponse(config, 422, 'INVALID_TRACK', 'Unknown track');
      return buildSuccessResponse(config, 200, {
        success: true,
        data: { liked: state.liked.some((item) => item.track.id === trackId) },
      });
    }
    if (method === 'PUT') {
      if (!track) throw buildErrorResponse(config, 422, 'INVALID_TRACK', 'Unknown track');
      let entry = state.liked.find((item) => item.track.id === trackId);
      if (!entry) {
        entry = { id: nextMockUuid(), likedAt: new Date().toISOString(), track };
        state.liked.unshift(entry);
      }
      return buildSuccessResponse(config, 200, {
        success: true,
        data: { liked: true, trackId, likedAt: entry.likedAt },
      });
    }
    if (method === 'DELETE') {
      state.liked = state.liked.filter((item) => item.track.id !== trackId);
      return buildSuccessResponse(config, 204, undefined);
    }
  }

  // --- Followed Artists ---
  if (method === 'GET' && path === '/library/following') {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    const paging = parseLimitOffset(params);
    if (!paging) throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination');
    const page = paginate(state.followedArtists, paging.limit, paging.offset);
    return buildSuccessResponse(config, 200, {
      success: true,
      data: page.items,
      pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
    });
  }

  if (path.startsWith('/library/following/artists/')) {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    const artistId = decodeURIComponent(path.slice('/library/following/artists/'.length));
    const artist =
      state.artists.find((a) => a.id === artistId && a.status !== 'HIDDEN') ??
      findDemoArtistById(artistId);
    const baseFollowers = artist?.followerCount ?? 0;

    if (method === 'GET') {
      const entry = state.followedArtists.find((item) => item.artist.id === artistId);
      return buildSuccessResponse(config, 200, {
        success: true,
        data: {
          following: Boolean(entry),
          artistId,
          followerCount: artist ? baseFollowers + (entry ? 1 : 0) : 0,
          followedAt: entry?.followedAt ?? null,
        },
      });
    }
    if (method === 'PUT') {
      if (!artist) {
        throw buildErrorResponse(config, 422, 'INVALID_ARTIST', 'Unknown artist');
      }
      if (artist.ownerUserId && artist.ownerUserId === state.authenticatedUser?.id) {
        throw buildErrorResponse(
          config,
          409,
          'SELF_FOLLOW_FORBIDDEN',
          'You cannot follow your own artist profile',
        );
      }
      let entry = state.followedArtists.find((item) => item.artist.id === artistId);
      if (!entry) {
        entry = {
          id: nextMockUuid(),
          followedAt: new Date().toISOString(),
          artist: { ...artist, followerCount: baseFollowers + 1 },
        };
        state.followedArtists.unshift(entry);
      }
      return buildSuccessResponse(config, 200, {
        success: true,
        data: {
          following: true,
          artistId,
          followerCount: baseFollowers + 1,
          followedAt: entry.followedAt,
        },
      });
    }
    if (method === 'DELETE') {
      state.followedArtists = state.followedArtists.filter((item) => item.artist.id !== artistId);
      return buildSuccessResponse(config, 200, {
        success: true,
        data: {
          following: false,
          artistId,
          followerCount: baseFollowers,
          followedAt: null,
        },
      });
    }
  }

  // --- History ---
  if (path === '/history') {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    if (method === 'GET') {
      const paging = parseLimitOffset(params);
      if (!paging) throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination');
      const page = paginate(state.history, paging.limit, paging.offset);
      return buildSuccessResponse(config, 200, {
        success: true,
        data: page.items,
        pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
      });
    }
    if (method === 'POST') {
      const parsed = HistoryCreateSchema.safeParse(parsedBody);
      if (!parsed.success) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid history payload');
      }
      const track = findTrack(parsed.data.trackId);
      if (!track) {
        throw buildErrorResponse(config, 422, 'INVALID_TRACK', 'Unknown track');
      }
      const existing = state.history.find(
        (h) => h.playbackSessionId === parsed.data.playbackSessionId,
      );
      if (existing) {
        if (existing.trackId !== parsed.data.trackId) {
          throw buildErrorResponse(
            config,
            409,
            'PLAYBACK_SESSION_CONFLICT',
            'playbackSessionId belongs to a different track',
          );
        }
        return buildSuccessResponse(config, 200, { success: true, data: existing });
      }
      const threshold = getHistoryThresholdMs(track.durationMs);
      if (
        parsed.data.listenedMs < threshold ||
        parsed.data.listenedMs > track.durationMs + MELOFY_LIMITS.HISTORY_OVERAGE_TOLERANCE_MS
      ) {
        throw buildErrorResponse(
          config,
          422,
          'THRESHOLD_NOT_MET',
          `listenedMs must be between ${threshold} and ${track.durationMs + MELOFY_LIMITS.HISTORY_OVERAGE_TOLERANCE_MS}`,
        );
      }
      track.playCount += 1;
      const created = {
        id: nextMockUuid(),
        trackId: track.id,
        playbackSessionId: parsed.data.playbackSessionId,
        playedAt: new Date().toISOString(),
        listenedMs: parsed.data.listenedMs,
        track,
      };
      state.history.unshift(created);
      return buildSuccessResponse(config, 201, { success: true, data: created });
    }
    if (method === 'DELETE') {
      state.history = [];
      return buildSuccessResponse(config, 204, undefined);
    }
  }

  // --- Preferences ---
  if (path === '/preferences') {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    if (method === 'GET') {
      return buildSuccessResponse(config, 200, {
        success: true,
        data: { theme: state.theme, updatedAt: new Date().toISOString() },
      });
    }
    if (method === 'PATCH') {
      const parsed = PreferencesPatchSchema.safeParse(parsedBody);
      if (!parsed.success) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid theme mode');
      }
      state.theme = parsed.data.theme;
      if (state.authenticatedUser) {
        state.authenticatedUser.preferences.theme = parsed.data.theme;
      }
      return buildSuccessResponse(config, 200, {
        success: true,
        data: { theme: state.theme, updatedAt: new Date().toISOString() },
      });
    }
  }

  // --- Creator Requests ---
  if (method === 'GET' && path === '/creator-requests/me') {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    return buildSuccessResponse(config, 200, {
      success: true,
      data: state.creatorRequest,
    });
  }

  if (method === 'POST' && path === '/creator-requests') {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    if (state.authenticatedUser?.role !== 'USER') {
      throw buildErrorResponse(
        config,
        403,
        'FORBIDDEN',
        'Only standard USER accounts can apply to become a Creator',
      );
    }
    if (state.creatorRequest?.status === 'PENDING') {
      throw buildErrorResponse(
        config,
        409,
        'CREATOR_REQUEST_EXISTS',
        'A pending Creator application already exists',
      );
    }
    const parsed = CreatorRequestCreateSchema.safeParse(parsedBody);
    if (!parsed.success) {
      throw buildErrorResponse(
        config,
        400,
        'VALIDATION_ERROR',
        parsed.error.issues[0]?.message ?? 'Invalid Creator application payload',
      );
    }
    const now = new Date().toISOString();
    const created: CreatorRequestDto = {
      id: nextMockUuid(),
      userId: state.authenticatedUser.id,
      stageName: parsed.data.stageName,
      bio: parsed.data.bio,
      portfolioUrl: parsed.data.portfolioUrl ?? null,
      status: 'PENDING',
      reviewedBy: null,
      reviewNote: null,
      createdAt: now,
      updatedAt: now,
    };
    state.creatorRequest = created;
    if (state.authenticatedUser) {
      state.authenticatedUser.creatorRequestStatus = 'PENDING';
    }
    return buildSuccessResponse(config, 201, {
      success: true,
      data: created,
    });
  }

  if (method === 'PATCH' && path === '/users/me/avatar') {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    const fields = readFormFields(parsedBody);
    const avatar = fields.avatar instanceof File ? fields.avatar : null;
    if (!avatar) {
      throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Avatar image file is required');
    }
    const nextAvatarUrl = `/api/v1/media/uploads/covers/${encodeURIComponent(avatar.name)}`;
    const userId = state.authenticatedUser!.id;
    state.authenticatedUser = {
      ...state.authenticatedUser!,
      avatarUrl: nextAvatarUrl,
    };
    state.artists = state.artists.map((artist) =>
      artist.ownerUserId === userId ? { ...artist, coverUrl: nextAvatarUrl } : artist,
    );
    return buildSuccessResponse(config, 200, {
      success: true,
      data: state.authenticatedUser,
    });
  }

  // --- Creator Studio ---
  if (path.startsWith('/creator/')) {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    const role = state.authenticatedUser?.role;
    if (role !== 'CREATOR' && role !== 'ADMIN') {
      throw buildErrorResponse(config, 403, 'FORBIDDEN', 'Creator role required');
    }
    const scopeUserId = getCreatorScopeUserId();
    const isOwned = (ownerUserId: string | null | undefined) =>
      scopeUserId === null || ownerUserId === scopeUserId;

    if (path === '/creator/artists') {
      if (method === 'GET') {
        const page = parseLimitOffset(params);
        if (!page) {
          throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination params');
        }
        const owned = state.artists.filter((artist) => isOwned(artist.ownerUserId));
        const paged = paginate(owned, page.limit, page.offset);
        return buildSuccessResponse(config, 200, {
          success: true,
          data: paged.items,
          pagination: { limit: paged.limit, offset: paged.offset, hasMore: paged.hasMore },
        });
      }
      if (method === 'POST') {
        if (role !== 'CREATOR') {
          throw buildErrorResponse(config, 403, 'FORBIDDEN', 'Creator role required');
        }
        const fields = readFormFields(parsedBody);
        const parsed = CreatorArtistUpsertSchema.safeParse({
          name: typeof fields.name === 'string' ? fields.name : '',
          bio:
            typeof fields.bio === 'string' && fields.bio.trim().length > 0
              ? fields.bio.trim()
              : null,
        });
        if (!parsed.success) {
          throw buildErrorResponse(
            config,
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message ?? 'Invalid artist input',
          );
        }
        const cover = fields.cover instanceof File ? fields.cover : null;
        const nextCoverUrl = cover
          ? `/api/v1/media/covers/${encodeURIComponent(cover.name)}`
          : (state.authenticatedUser?.avatarUrl ?? null);
        if (cover && state.authenticatedUser) {
          state.authenticatedUser = {
            ...state.authenticatedUser,
            avatarUrl: nextCoverUrl,
          };
        }
        const created: ArtistDto = {
          id: `creator-artist-${nextMockUuid()}`,
          name: parsed.data.name,
          bio: parsed.data.bio ?? null,
          coverUrl: nextCoverUrl,
          ownerUserId: state.authenticatedUser!.id,
        };
        state.artists.unshift(created);
        return buildSuccessResponse(config, 201, { success: true, data: created });
      }
    }

    if (path.startsWith('/creator/artists/')) {
      const artistId = decodeURIComponent(path.slice('/creator/artists/'.length));
      const idx = state.artists.findIndex((a) => a.id === artistId && isOwned(a.ownerUserId));
      if (idx < 0) {
        throw buildErrorResponse(config, 404, 'ARTIST_NOT_FOUND', 'Artist not found');
      }
      if (method === 'PATCH') {
        if (role !== 'CREATOR') {
          throw buildErrorResponse(config, 403, 'FORBIDDEN', 'Creator role required');
        }
        const fields = readFormFields(parsedBody);
        const target = state.artists[idx]!;
        const nextName =
          typeof fields.name === 'string' && fields.name.trim().length > 0
            ? fields.name.trim()
            : target.name;
        const nextBio =
          fields.bio !== undefined
            ? typeof fields.bio === 'string' && fields.bio.trim().length > 0
              ? fields.bio.trim()
              : null
            : target.bio;
        const cover = fields.cover instanceof File ? fields.cover : null;
        const nextCoverUrl = cover
          ? `/api/v1/media/covers/${encodeURIComponent(cover.name)}`
          : target.coverUrl;
        if (cover && state.authenticatedUser && target.ownerUserId === state.authenticatedUser.id) {
          state.authenticatedUser = {
            ...state.authenticatedUser,
            avatarUrl: nextCoverUrl,
          };
        }
        const updated: ArtistDto = {
          ...target,
          name: nextName,
          bio: nextBio,
          coverUrl: nextCoverUrl,
        };
        state.artists[idx] = updated;
        return buildSuccessResponse(config, 200, { success: true, data: updated });
      }
      if (method === 'DELETE') {
        state.artists.splice(idx, 1);
        const removedAlbumIds = new Set(
          state.albums.filter((a) => a.artistIds.includes(artistId)).map((a) => a.id),
        );
        state.albums = state.albums.filter((a) => !removedAlbumIds.has(a.id));
        state.tracks = state.tracks.filter((t) => !(t.albumId && removedAlbumIds.has(t.albumId)));
        return buildSuccessResponse(config, 204, undefined);
      }
    }

    if (path === '/creator/albums') {
      if (method === 'GET') {
        const page = parseLimitOffset(params);
        if (!page) {
          throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination params');
        }
        const owned = state.albums.filter((album) => isOwned(album.ownerUserId));
        const paged = paginate(owned, page.limit, page.offset);
        return buildSuccessResponse(config, 200, {
          success: true,
          data: paged.items,
          pagination: { limit: paged.limit, offset: paged.offset, hasMore: paged.hasMore },
        });
      }
      if (method === 'POST') {
        if (role !== 'CREATOR') {
          throw buildErrorResponse(config, 403, 'FORBIDDEN', 'Creator role required');
        }
        const fields = readFormFields(parsedBody);
        const parsed = CreatorAlbumUpsertSchema.safeParse({
          title: typeof fields.title === 'string' ? fields.title : '',
          releaseDate:
            typeof fields.releaseDate === 'string' && fields.releaseDate.trim().length > 0
              ? fields.releaseDate.trim()
              : null,
        });
        const targetArtistId = typeof fields.artistId === 'string' ? fields.artistId : '';
        const artist = state.artists.find((a) => a.id === targetArtistId && isOwned(a.ownerUserId));
        if (!artist) {
          throw buildErrorResponse(config, 404, 'ARTIST_NOT_FOUND', 'Artist not found');
        }
        if (!parsed.success) {
          throw buildErrorResponse(
            config,
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message ?? 'Invalid album input',
          );
        }
        const cover = fields.cover instanceof File ? fields.cover : null;
        const requestedTrackIds =
          typeof fields.trackIds === 'string' && fields.trackIds.trim().length > 0
            ? (JSON.parse(fields.trackIds) as string[])
            : [];
        const uniqueTrackIds = [...new Set(requestedTrackIds)];
        const albumId = `creator-album-${nextMockUuid()}`;
        let assignedCount = 0;
        const orderMap = new Map(uniqueTrackIds.map((trackId, index) => [trackId, index + 1]));
        state.tracks = state.tracks.map((track) => {
          const nextNum = orderMap.get(track.id);
          if (nextNum === undefined || !isOwned(track.ownerUserId)) return track;
          assignedCount += 1;
          return {
            ...track,
            albumId,
            albumTitle: parsed.data.title,
            trackNumber: nextNum,
          };
        });
        const created: AlbumDto = {
          id: albumId,
          title: parsed.data.title,
          artistIds: [artist.id],
          artistNames: [artist.name],
          coverUrl: cover
            ? `/api/v1/media/covers/${encodeURIComponent(cover.name)}`
            : (state.authenticatedUser?.avatarUrl ?? artist.coverUrl ?? null),
          releaseDate: parsed.data.releaseDate ?? null,
          totalTracks: assignedCount,
          ownerUserId: state.authenticatedUser!.id,
        };
        state.albums.unshift(created);
        return buildSuccessResponse(config, 201, { success: true, data: created });
      }
    }

    if (path.startsWith('/creator/albums/')) {
      const albumId = decodeURIComponent(path.slice('/creator/albums/'.length));
      const idx = state.albums.findIndex((a) => a.id === albumId && isOwned(a.ownerUserId));
      if (idx < 0) {
        throw buildErrorResponse(config, 404, 'ALBUM_NOT_FOUND', 'Album not found');
      }
      if (method === 'PATCH') {
        if (role !== 'CREATOR') {
          throw buildErrorResponse(config, 403, 'FORBIDDEN', 'Creator role required');
        }
        const fields = readFormFields(parsedBody);
        const target = state.albums[idx]!;
        const cover = fields.cover instanceof File ? fields.cover : null;
        const nextTitle =
          typeof fields.title === 'string' && fields.title.trim().length > 0
            ? fields.title.trim()
            : target.title;
        const hasTrackIds = typeof fields.trackIds === 'string';
        let nextTotalTracks = target.totalTracks;
        if (hasTrackIds) {
          const requestedTrackIds = [...new Set(JSON.parse(fields.trackIds as string) as string[])];
          const orderMap = new Map(requestedTrackIds.map((trackId, index) => [trackId, index + 1]));
          let count = 0;
          state.tracks = state.tracks.map((track) => {
            const nextNum = orderMap.get(track.id);
            if (nextNum !== undefined && isOwned(track.ownerUserId)) {
              count += 1;
              return {
                ...track,
                albumId,
                albumTitle: nextTitle,
                trackNumber: nextNum,
              };
            }
            if (track.albumId === albumId) {
              return {
                ...track,
                albumId: null,
                albumTitle: null,
                trackNumber: 1,
              };
            }
            return track;
          });
          nextTotalTracks = count;
        }
        const updated: AlbumDto = {
          ...target,
          title: nextTitle,
          releaseDate:
            fields.releaseDate !== undefined
              ? typeof fields.releaseDate === 'string' && fields.releaseDate.trim().length > 0
                ? fields.releaseDate.trim()
                : null
              : target.releaseDate,
          coverUrl: cover
            ? `/api/v1/media/covers/${encodeURIComponent(cover.name)}`
            : target.coverUrl,
          totalTracks: nextTotalTracks,
        };
        state.albums[idx] = updated;
        return buildSuccessResponse(config, 200, { success: true, data: updated });
      }
      if (method === 'DELETE') {
        state.albums.splice(idx, 1);
        state.tracks = state.tracks.filter((t) => t.albumId !== albumId);
        return buildSuccessResponse(config, 204, undefined);
      }
    }

    if (path === '/creator/tracks') {
      if (role !== 'CREATOR') {
        throw buildErrorResponse(config, 403, 'FORBIDDEN', 'Creator role required');
      }
      if (method === 'GET') {
        const page = parseLimitOffset(params);
        if (!page) {
          throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination params');
        }
        const owned = state.tracks.filter((track) => isOwned(track.ownerUserId));
        const paged = paginate(owned, page.limit, page.offset);
        return buildSuccessResponse(config, 200, {
          success: true,
          data: paged.items,
          pagination: { limit: paged.limit, offset: paged.offset, hasMore: paged.hasMore },
        });
      }
      if (method === 'POST') {
        if (role !== 'CREATOR') {
          throw buildErrorResponse(config, 403, 'FORBIDDEN', 'Creator role required');
        }
        const fields = readFormFields(parsedBody);
        const audio = fields.audio instanceof File ? fields.audio : null;
        if (!audio) {
          throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Audio file is required');
        }
        const title = typeof fields.title === 'string' ? fields.title.trim() : '';
        const albumId = typeof fields.albumId === 'string' ? fields.albumId.trim() : '';
        const album = albumId
          ? state.albums.find((a) => a.id === albumId && isOwned(a.ownerUserId))
          : null;
        if (albumId && !album) {
          throw buildErrorResponse(config, 404, 'ALBUM_NOT_FOUND', 'Album not found');
        }
        const matchedArtist = state.artists.find((a) => isOwned(a.ownerUserId));
        const ownerArtist =
          !album &&
          (matchedArtist ?? {
            id: `creator-artist-${nextMockUuid()}`,
            name: state.authenticatedUser?.displayName || 'Melofy Creator',
            coverUrl: null as string | null,
          });
        if (!title) {
          throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Track title is required');
        }
        const rawTrackNumber =
          typeof fields.trackNumber === 'string' ? Number(fields.trackNumber) : NaN;
        const albumTrackCount = album
          ? state.tracks.filter((t) => t.albumId === album.id).length
          : 0;
        const rawDuration =
          typeof fields.durationMs === 'string' ? Number(fields.durationMs) : 20_000;
        const cover = fields.cover instanceof File ? fields.cover : null;
        const created: TrackDto = {
          id: `creator-track-${nextMockUuid()}`,
          title,
          artistIds: album ? [...album.artistIds] : [ownerArtist ? ownerArtist.id : 'artist-solo'],
          artistNames: album
            ? [...album.artistNames]
            : [ownerArtist ? ownerArtist.name : 'Melofy Creator'],
          albumId: album ? album.id : null,
          albumTitle: album ? album.title : null,
          trackNumber:
            Number.isInteger(rawTrackNumber) && rawTrackNumber > 0
              ? rawTrackNumber
              : albumTrackCount + 1,
          durationMs: Number.isFinite(rawDuration) && rawDuration > 0 ? rawDuration : 20_000,
          audioUrl: `/api/v1/media/audio/${encodeURIComponent(audio.name)}`,
          coverUrl: cover
            ? `/api/v1/media/covers/${encodeURIComponent(cover.name)}`
            : (state.authenticatedUser?.avatarUrl ??
              matchedArtist?.coverUrl ??
              album?.coverUrl ??
              null),
          playCount: 0,
          status: 'PUBLISHED',
          ownerUserId: state.authenticatedUser!.id,
          createdAt: new Date().toISOString(),
        };
        state.tracks.unshift(created);
        if (album) {
          album.totalTracks = (album.totalTracks ?? 0) + 1;
        }
        return buildSuccessResponse(config, 201, { success: true, data: created });
      }
    }

    if (path.startsWith('/creator/tracks/')) {
      const trackId = decodeURIComponent(path.slice('/creator/tracks/'.length));
      const idx = state.tracks.findIndex((t) => t.id === trackId && isOwned(t.ownerUserId));
      if (idx < 0) {
        throw buildErrorResponse(config, 404, 'TRACK_NOT_FOUND', 'Track not found');
      }
      if (method === 'PATCH') {
        if (role !== 'CREATOR') {
          throw buildErrorResponse(config, 403, 'FORBIDDEN', 'Creator role required');
        }
        const fields =
          parsedBody instanceof FormData
            ? readFormFields(parsedBody)
            : ((parsedBody ?? {}) as Record<string, unknown>);
        const cover =
          parsedBody instanceof FormData && fields.cover instanceof File ? fields.cover : null;
        const parsed = CreatorTrackPatchSchema.safeParse({
          ...(typeof fields.title === 'string' ? { title: fields.title } : {}),
          ...(typeof fields.trackNumber === 'number' ? { trackNumber: fields.trackNumber } : {}),
        });
        if (!parsed.success && !cover) {
          throw buildErrorResponse(
            config,
            400,
            'VALIDATION_ERROR',
            parsed.error.issues[0]?.message ?? 'Invalid track update payload',
          );
        }
        const target = state.tracks[idx]!;
        const nextTitle = parsed.success ? parsed.data.title : undefined;
        const nextTrackNumber = parsed.success ? parsed.data.trackNumber : undefined;
        const updated: TrackDto = {
          ...target,
          ...(nextTitle !== undefined ? { title: nextTitle } : {}),
          ...(nextTrackNumber !== undefined ? { trackNumber: nextTrackNumber } : {}),
          ...(cover ? { coverUrl: `/api/v1/media/covers/${encodeURIComponent(cover.name)}` } : {}),
        };
        state.tracks[idx] = updated;
        return buildSuccessResponse(config, 200, { success: true, data: updated });
      }
      if (method === 'DELETE') {
        const target = state.tracks[idx]!;
        state.tracks.splice(idx, 1);
        const album = state.albums.find((a) => a.id === target.albumId);
        if (album && album.totalTracks) {
          album.totalTracks = Math.max(0, album.totalTracks - 1);
        }
        return buildSuccessResponse(config, 204, undefined);
      }
    }
  }

  // --- Admin Console ---
  if (path.startsWith('/admin/')) {
    const authErr = requireAuth(config, method);
    if (authErr) throw authErr;
    if (state.authenticatedUser?.role !== 'ADMIN') {
      throw buildErrorResponse(config, 403, 'FORBIDDEN', 'Admin role required');
    }

    if (method === 'GET' && path === '/admin/artists') {
      const page = parseLimitOffset(params);
      if (!page) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination params');
      }
      const statusParam = params.get('status');
      const q = (params.get('q') ?? '').trim().toLowerCase();
      const summaries: AdminArtistSummaryDto[] = state.artists
        .map((artist) => ({
          ...artist,
          status: artist.status ?? 'PUBLISHED',
          albumCount: state.albums.filter((album) => album.artistIds.includes(artist.id)).length,
          trackCount: state.tracks.filter((track) => track.artistIds.includes(artist.id)).length,
          ownerDisplayName:
            state.adminUsers.find((u) => u.id === artist.ownerUserId)?.displayName ?? null,
        }))
        .filter((artist) => (!statusParam ? true : artist.status === statusParam))
        .filter((artist) => (!q ? true : artist.name.toLowerCase().includes(q)));
      const paged = paginate(summaries, page.limit, page.offset);
      return buildSuccessResponse(config, 200, {
        success: true,
        data: paged.items,
        pagination: { limit: paged.limit, offset: paged.offset, hasMore: paged.hasMore },
      });
    }

    if (method === 'PATCH' && path.startsWith('/admin/artists/') && path.endsWith('/visibility')) {
      const artistId = decodeURIComponent(
        path.slice('/admin/artists/'.length, -'/visibility'.length),
      );
      const parsed = AdminArtistVisibilitySchema.safeParse(parsedBody);
      if (!parsed.success) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid artist status');
      }
      const idx = state.artists.findIndex((a) => a.id === artistId);
      if (idx < 0) {
        throw buildErrorResponse(config, 404, 'ARTIST_NOT_FOUND', 'Artist not found');
      }
      const updatedArtist: ArtistDto = { ...state.artists[idx]!, status: parsed.data.status };
      state.artists[idx] = updatedArtist;
      state.tracks = state.tracks.map((track) =>
        track.artistIds.includes(artistId) ? { ...track, status: parsed.data.status } : track,
      );
      const summary: AdminArtistSummaryDto = {
        ...updatedArtist,
        status: updatedArtist.status ?? 'PUBLISHED',
        albumCount: state.albums.filter((album) => album.artistIds.includes(artistId)).length,
        trackCount: state.tracks.filter((track) => track.artistIds.includes(artistId)).length,
        ownerDisplayName:
          state.adminUsers.find((u) => u.id === updatedArtist.ownerUserId)?.displayName ?? null,
      };
      return buildSuccessResponse(config, 200, { success: true, data: summary });
    }

    if (method === 'GET' && path.startsWith('/admin/artists/')) {
      const artistId = decodeURIComponent(path.slice('/admin/artists/'.length));
      const artist = state.artists.find((a) => a.id === artistId);
      if (!artist) {
        throw buildErrorResponse(config, 404, 'ARTIST_NOT_FOUND', 'Artist not found');
      }
      const albums = state.albums.filter((album) => album.artistIds.includes(artistId));
      const tracks = state.tracks.filter((track) => track.artistIds.includes(artistId));
      const detail: AdminArtistDetailDto = {
        artist: {
          ...artist,
          status: artist.status ?? 'PUBLISHED',
          albumCount: albums.length,
          trackCount: tracks.length,
          ownerDisplayName:
            state.adminUsers.find((u) => u.id === artist.ownerUserId)?.displayName ?? null,
        },
        albums,
        tracks,
      };
      return buildSuccessResponse(config, 200, { success: true, data: detail });
    }

    if (method === 'DELETE' && path.startsWith('/admin/artists/')) {
      const artistId = decodeURIComponent(path.slice('/admin/artists/'.length));
      const idx = state.artists.findIndex((a) => a.id === artistId);
      if (idx < 0) {
        throw buildErrorResponse(config, 404, 'ARTIST_NOT_FOUND', 'Artist not found');
      }
      state.artists.splice(idx, 1);
      state.albums = state.albums.filter((album) => !album.artistIds.includes(artistId));
      state.tracks = state.tracks.filter((track) => !track.artistIds.includes(artistId));
      return buildSuccessResponse(config, 204, undefined);
    }

    if (method === 'GET' && path === '/admin/albums') {
      const page = parseLimitOffset(params);
      if (!page) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination params');
      }
      const statusParam = params.get('status');
      const q = (params.get('q') ?? '').trim().toLowerCase();
      const summaries: AdminAlbumSummaryDto[] = state.albums
        .map((album) => ({
          ...album,
          status: album.status ?? 'PUBLISHED',
          totalTracks: state.tracks.filter((t) => t.albumId === album.id).length,
          ownerDisplayName:
            state.adminUsers.find((u) => u.id === album.ownerUserId)?.displayName ?? null,
        }))
        .filter((album) => (!statusParam ? true : album.status === statusParam))
        .filter((album) =>
          !q
            ? true
            : album.title.toLowerCase().includes(q) ||
              album.artistNames.some((n) => n.toLowerCase().includes(q)),
        );
      const paged = paginate(summaries, page.limit, page.offset);
      return buildSuccessResponse(config, 200, {
        success: true,
        data: paged.items,
        pagination: { limit: paged.limit, offset: paged.offset, hasMore: paged.hasMore },
      });
    }

    if (method === 'PATCH' && path.startsWith('/admin/albums/') && path.endsWith('/visibility')) {
      const albumId = decodeURIComponent(
        path.slice('/admin/albums/'.length, -'/visibility'.length),
      );
      const parsed = AdminAlbumVisibilitySchema.safeParse(parsedBody);
      if (!parsed.success) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid album status');
      }
      const idx = state.albums.findIndex((a) => a.id === albumId);
      if (idx < 0) {
        throw buildErrorResponse(config, 404, 'ALBUM_NOT_FOUND', 'Album not found');
      }
      const updatedAlbum: AlbumDto = { ...state.albums[idx]!, status: parsed.data.status };
      state.albums[idx] = updatedAlbum;
      state.tracks = state.tracks.map((track) =>
        track.albumId === albumId ? { ...track, status: parsed.data.status } : track,
      );
      const summary: AdminAlbumSummaryDto = {
        ...updatedAlbum,
        status: updatedAlbum.status ?? 'PUBLISHED',
        totalTracks: state.tracks.filter((t) => t.albumId === albumId).length,
        ownerDisplayName:
          state.adminUsers.find((u) => u.id === updatedAlbum.ownerUserId)?.displayName ?? null,
      };
      return buildSuccessResponse(config, 200, { success: true, data: summary });
    }

    if (method === 'GET' && path.startsWith('/admin/albums/')) {
      const albumId = decodeURIComponent(path.slice('/admin/albums/'.length));
      const album = state.albums.find((a) => a.id === albumId);
      if (!album) {
        throw buildErrorResponse(config, 404, 'ALBUM_NOT_FOUND', 'Album not found');
      }
      const tracks = state.tracks.filter((track) => track.albumId === albumId);
      const detail: AdminAlbumDetailDto = {
        album: {
          ...album,
          status: album.status ?? 'PUBLISHED',
          totalTracks: tracks.length,
          ownerDisplayName:
            state.adminUsers.find((u) => u.id === album.ownerUserId)?.displayName ?? null,
        },
        tracks,
      };
      return buildSuccessResponse(config, 200, { success: true, data: detail });
    }

    if (method === 'DELETE' && path.startsWith('/admin/albums/')) {
      const albumId = decodeURIComponent(path.slice('/admin/albums/'.length));
      const idx = state.albums.findIndex((a) => a.id === albumId);
      if (idx < 0) {
        throw buildErrorResponse(config, 404, 'ALBUM_NOT_FOUND', 'Album not found');
      }
      state.albums.splice(idx, 1);
      state.tracks = state.tracks.filter((track) => track.albumId !== albumId);
      return buildSuccessResponse(config, 204, undefined);
    }

    if (method === 'GET' && path === '/admin/tracks') {
      const page = parseLimitOffset(params);
      if (!page) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination params');
      }
      const statusParam = params.get('status');
      const q = (params.get('q') ?? '').trim().toLowerCase();
      const filtered: AdminTrackModerationDto[] = state.tracks
        .filter((track) => (!statusParam ? true : track.status === statusParam))
        .filter((track) => {
          if (!q) return true;
          return (
            track.title.toLowerCase().includes(q) ||
            (track.albumTitle ?? '').toLowerCase().includes(q) ||
            track.artistNames.some((name) => name.toLowerCase().includes(q))
          );
        })
        .map((track) => ({
          ...track,
          ownerDisplayName: track.artistNames[0] ?? 'Melofy Creator',
        }));
      const paged = paginate(filtered, page.limit, page.offset);
      return buildSuccessResponse(config, 200, {
        success: true,
        data: paged.items,
        pagination: { limit: paged.limit, offset: paged.offset, hasMore: paged.hasMore },
      });
    }

    if (method === 'PATCH' && path.startsWith('/admin/tracks/') && path.endsWith('/visibility')) {
      const trackId = decodeURIComponent(
        path.slice('/admin/tracks/'.length, -'/visibility'.length),
      );
      const parsed = AdminTrackVisibilitySchema.safeParse(parsedBody);
      if (!parsed.success) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid track status');
      }
      const idx = state.tracks.findIndex((t) => t.id === trackId);
      if (idx < 0) {
        throw buildErrorResponse(config, 404, 'TRACK_NOT_FOUND', 'Track not found');
      }
      const updated = { ...state.tracks[idx]!, status: parsed.data.status };
      state.tracks[idx] = updated;
      return buildSuccessResponse(config, 200, {
        success: true,
        data: {
          ...updated,
          ownerDisplayName: updated.artistNames[0] ?? 'Melofy Creator',
        },
      });
    }

    if (method === 'DELETE' && path.startsWith('/admin/tracks/')) {
      const trackId = decodeURIComponent(path.slice('/admin/tracks/'.length));
      const idx = state.tracks.findIndex((t) => t.id === trackId);
      if (idx < 0) {
        throw buildErrorResponse(config, 404, 'TRACK_NOT_FOUND', 'Track not found');
      }
      state.tracks.splice(idx, 1);
      return buildSuccessResponse(config, 204, undefined);
    }

    if (method === 'GET' && path === '/admin/creator-requests') {
      const page = parseLimitOffset(params);
      if (!page) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination params');
      }
      const statusParam = params.get('status') ?? 'PENDING';
      const filtered = state.adminCreatorRequests.filter((req) => req.status === statusParam);
      const paged = paginate(filtered, page.limit, page.offset);
      return buildSuccessResponse(config, 200, {
        success: true,
        data: paged.items,
        pagination: { limit: paged.limit, offset: paged.offset, hasMore: paged.hasMore },
      });
    }

    if (
      method === 'POST' &&
      path.startsWith('/admin/creator-requests/') &&
      (path.endsWith('/approve') || path.endsWith('/reject'))
    ) {
      const isApprove = path.endsWith('/approve');
      const reqId = decodeURIComponent(
        path.slice(
          '/admin/creator-requests/'.length,
          -(isApprove ? '/approve'.length : '/reject'.length),
        ),
      );
      const idx = state.adminCreatorRequests.findIndex((r) => r.id === reqId);
      if (idx < 0) {
        throw buildErrorResponse(config, 404, 'CREATOR_REQUEST_NOT_FOUND', 'Request not found');
      }
      const current = state.adminCreatorRequests[idx]!;
      if (current.status !== 'PENDING') {
        throw buildErrorResponse(
          config,
          409,
          'CREATOR_REQUEST_RESOLVED',
          'Request already reviewed',
        );
      }
      const parsed = CreatorRequestReviewSchema.safeParse(parsedBody ?? {});
      if (!parsed.success) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid review payload');
      }
      const updated: CreatorRequestDto = {
        ...current,
        status: isApprove ? 'APPROVED' : 'REJECTED',
        reviewedBy: state.authenticatedUser.id,
        reviewNote: parsed.data.reviewNote ?? null,
        updatedAt: new Date().toISOString(),
      };
      state.adminCreatorRequests[idx] = updated;
      if (isApprove) {
        const userIdx = state.adminUsers.findIndex((u) => u.id === current.userId);
        if (userIdx >= 0 && state.adminUsers[userIdx]!.role === 'USER') {
          state.adminUsers[userIdx] = { ...state.adminUsers[userIdx]!, role: 'CREATOR' };
        }
      }
      return buildSuccessResponse(config, 200, { success: true, data: updated });
    }

    if (method === 'GET' && path === '/admin/users') {
      const page = parseLimitOffset(params);
      if (!page) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination params');
      }
      const paged = paginate(state.adminUsers, page.limit, page.offset);
      return buildSuccessResponse(config, 200, {
        success: true,
        data: paged.items,
        pagination: { limit: paged.limit, offset: paged.offset, hasMore: paged.hasMore },
      });
    }

    if (method === 'GET' && path.startsWith('/admin/users/')) {
      const userId = decodeURIComponent(path.slice('/admin/users/'.length));
      const targetUser = state.adminUsers.find((u) => u.id === userId);
      if (!targetUser) {
        throw buildErrorResponse(config, 404, 'USER_NOT_FOUND', 'User not found');
      }
      const ownedArtists = state.artists.filter((a) => a.ownerUserId === userId);
      const ownedAlbums = state.albums.filter((a) => a.ownerUserId === userId);
      const ownedTracks = state.tracks.filter((t) => t.ownerUserId === userId);
      const latestReq = state.adminCreatorRequests.find((r) => r.userId === userId) ?? null;
      const detail: AdminUserDetailDto = {
        user: targetUser,
        artists: ownedArtists,
        albums: ownedAlbums,
        tracks: ownedTracks,
        playlistCount: state.playlists.length,
        likedTrackCount: state.liked.length,
        followingCount: state.followedArtists.length,
        latestCreatorRequest: latestReq,
      };
      return buildSuccessResponse(config, 200, { success: true, data: detail });
    }

    if (method === 'PATCH' && path.startsWith('/admin/users/') && path.endsWith('/role')) {
      const userId = decodeURIComponent(path.slice('/admin/users/'.length, -'/role'.length));
      const parsed = AdminUserRolePatchSchema.safeParse(parsedBody);
      if (!parsed.success) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid role payload');
      }
      if (userId === state.authenticatedUser.id && parsed.data.role !== 'ADMIN') {
        throw buildErrorResponse(
          config,
          409,
          'ADMIN_SELF_DEMOTION_FORBIDDEN',
          'Admins cannot demote their own account',
        );
      }
      const idx = state.adminUsers.findIndex((u) => u.id === userId);
      if (idx < 0) {
        throw buildErrorResponse(config, 404, 'USER_NOT_FOUND', 'User not found');
      }
      const updated = { ...state.adminUsers[idx]!, role: parsed.data.role };
      state.adminUsers[idx] = updated;
      return buildSuccessResponse(config, 200, { success: true, data: updated });
    }
  }

  throw buildErrorResponse(config, 404, 'NOT_FOUND', `No mock handler for ${method} ${path}`);
};
