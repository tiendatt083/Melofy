import type {
  AlbumDto,
  ApiError,
  ArtistDto,
  CreatorRequestDto,
  HomeResponseDto,
  PlaylistDetailDto,
  PlaylistSummaryDto,
  SearchResponseDto,
  TopArtistItemDto,
  TopTimeRange,
  TopTrackItemDto,
  TrackDto,
} from '@melofy/shared';
import {
  CreatorRequestCreateSchema,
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
          t.albumTitle.toLowerCase().includes(term)),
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
      const artist = findDemoArtistById(id);
      if (!artist) {
        throw buildErrorResponse(config, 404, 'ARTIST_NOT_FOUND', 'Artist not found');
      }
      const paging = parseLimitOffset(params);
      if (!paging) {
        throw buildErrorResponse(config, 400, 'VALIDATION_ERROR', 'Invalid pagination');
      }
      const albums = DEMO_ALBUMS.filter((a) => a.artistIds.includes(artist.id));
      const page = paginate(albums, paging.limit, paging.offset);
      return buildSuccessResponse(config, 200, {
        success: true,
        data: page.items,
        pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
      });
    }
    const id = decodeURIComponent(rest);
    const artist = findDemoArtistById(id);
    if (!artist) {
      throw buildErrorResponse(config, 404, 'ARTIST_NOT_FOUND', 'Artist not found');
    }
    return buildSuccessResponse(config, 200, { success: true, data: artist });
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

  throw buildErrorResponse(config, 404, 'NOT_FOUND', `No mock handler for ${method} ${path}`);
};
