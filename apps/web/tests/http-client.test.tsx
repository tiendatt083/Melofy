import type {
  AuthMeDto,
  AuthProvidersDto,
  HomeResponseDto,
  PlaylistDetailDto,
  SearchResponseDto,
} from '@melofy/shared';
import {
  AlbumDtoSchema,
  ArtistDtoSchema,
  ErrorResponseSchema,
  TrackDtoSchema,
} from '@melofy/shared';
import { act, renderHook } from '@testing-library/react';
import { AxiosError, AxiosHeaders, type AxiosAdapter, type AxiosResponse } from 'axios';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addMockFaultRule,
  contractMockAdapter,
  resetMockApiState,
  setMockAuthenticatedUser,
  setMockSimulatedDelay,
} from '../src/mocks/index.js';
import { isMockApiEnabled, setMockApiEnabled } from '../src/shared/config/env.js';
import { useAbortController, useAsyncRequest } from '../src/shared/hooks/index.js';
import {
  clearCsrfToken,
  createApiClient,
  createTypedApiHelpers,
  getCsrfToken,
  isAbortError,
  setCsrfToken,
  setUnauthorizedHandler,
  type ApiClientError,
} from '../src/shared/services/index.js';

describe('A05 HTTP client, error normalization & contract mock API', () => {
  beforeEach(() => {
    window.localStorage.clear();
    window.sessionStorage.clear();
    clearCsrfToken();
    setUnauthorizedHandler(null);
    resetMockApiState();
    setMockApiEnabled(true);
  });

  afterEach(() => {
    setMockApiEnabled(null);
    setUnauthorizedHandler(null);
    clearCsrfToken();
  });

  it('configures Axios baseURL, timeout, withCredentials, and explicit mock toggle without silent fallback', async () => {
    const realAdapter = vi.fn<AxiosAdapter>(async (config) => {
      throw new AxiosError('Upstream unavailable', '502', config, undefined, {
        status: 502,
        statusText: 'Bad Gateway',
        headers: new AxiosHeaders(),
        config,
        data: {
          success: false,
          error: { code: 'UPSTREAM_ERROR', message: 'Backend down' },
          requestId: 'req_real_502',
        },
      } as AxiosResponse);
    });

    const client = createApiClient({
      mockAdapter: contractMockAdapter,
      timeoutMs: 8_000,
    });
    expect(client.defaults.baseURL).toBe('/api/v1');
    expect(client.defaults.timeout).toBe(8_000);
    expect(client.defaults.withCredentials).toBe(true);

    const typed = createTypedApiHelpers(client);
    const providers = await typed.get<AuthProvidersDto>('/auth/providers');
    expect(providers.devDemoAuthEnabled).toBe(true);

    // Explicitly switch to real mode -> must NOT fall back to mock on 502
    setMockApiEnabled(false);
    expect(isMockApiEnabled()).toBe(false);
    client.defaults.adapter = realAdapter;

    await expect(typed.get<AuthProvidersDto>('/auth/providers')).rejects.toMatchObject({
      status: 502,
      code: 'UPSTREAM_ERROR',
      requestId: 'req_real_502',
    });
    expect(realAdapter).toHaveBeenCalledTimes(1);
  });

  it('validates mock home and search responses against @melofy/shared DTO schemas', async () => {
    const client = createApiClient({ mockAdapter: contractMockAdapter });
    const typed = createTypedApiHelpers(client);

    const home = await typed.get<HomeResponseDto>('/music/home');
    expect(home.source).toBe('demo');
    home.sections.discoverAlbums.forEach((a) =>
      expect(AlbumDtoSchema.safeParse(a).success).toBe(true),
    );
    home.sections.freshPicks.forEach((t) => expect(TrackDtoSchema.safeParse(t).success).toBe(true));
    home.sections.featuredArtists.forEach((a) =>
      expect(ArtistDtoSchema.safeParse(a).success).toBe(true),
    );

    const search = await typed.get<SearchResponseDto>('/music/search', {
      params: { q: 'midnight', type: 'track', limit: 5, offset: 0 },
    });
    expect(search.tracks?.items.length).toBeGreaterThanOrEqual(1);
    expect(search.artists).toBeUndefined();
    expect(search.albums).toBeUndefined();

    // Invalid short query (< 2 chars) returns 400 VALIDATION_ERROR
    await expect(typed.get('/music/search', { params: { q: 'm' } })).rejects.toMatchObject({
      status: 400,
      code: 'VALIDATION_ERROR',
    });
  });

  it('injects X-CSRF-Token in memory only (never localStorage/sessionStorage) and handles 204', async () => {
    const client = createApiClient({ mockAdapter: contractMockAdapter });
    const typed = createTypedApiHelpers(client);

    const user = await typed.post<AuthMeDto>('/auth/dev-demo', {});
    expect(user.displayName).toBe('Melofy Demo User');

    // Without CSRF token in memory -> 403 CSRF_INVALID
    await expect(typed.post('/playlists', { name: 'Blocked' })).rejects.toMatchObject({
      status: 403,
      code: 'CSRF_INVALID',
    });

    setCsrfToken(user.csrfToken);
    expect(getCsrfToken()).toBe(user.csrfToken);
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);

    const created = await typed.post<PlaylistDetailDto>('/playlists', {
      name: 'Late Night Coding',
      description: 'Calm synth tracks',
    });
    expect(created.version).toBe(0);

    const withTrack = await typed.post<PlaylistDetailDto>(`/playlists/${created.id}/tracks`, {
      source: 'demo',
      trackId: 'demo-track-001',
      version: 0,
    });
    expect(withTrack.version).toBe(1);
    const addedItemId = withTrack.tracks[0]?.itemId;
    expect(addedItemId).toBeTruthy();

    // Stale version -> 409 VERSION_CONFLICT
    await expect(
      typed.patch(`/playlists/${created.id}`, { name: 'Stale', version: 0 }),
    ).rejects.toMatchObject({
      status: 409,
      code: 'VERSION_CONFLICT',
    });

    // 204 No Content with X-Playlist-Version header
    const removed = await typed.delete(`/playlists/${created.id}/tracks/${addedItemId}`, {
      params: { version: 1 },
    });
    expect(removed.data).toBeUndefined();
    expect(removed.headers['x-playlist-version']).toBe('2');

    // 204 logout
    await expect(typed.post('/auth/logout')).resolves.toBeUndefined();
  });

  it('skips central 401 redirect on /auth/me probe and skipAuthRedirect, triggers on protected routes', async () => {
    const onUnauthorized = vi.fn();
    setUnauthorizedHandler(onUnauthorized);

    const client = createApiClient({ mockAdapter: contractMockAdapter });
    const typed = createTypedApiHelpers(client);

    await expect(typed.get('/auth/me')).rejects.toMatchObject({
      status: 401,
      code: 'UNAUTHORIZED',
    });
    expect(onUnauthorized).not.toHaveBeenCalled();

    await expect(typed.get('/playlists', { skipAuthRedirect: true })).rejects.toMatchObject({
      status: 401,
    });
    expect(onUnauthorized).not.toHaveBeenCalled();

    await expect(typed.get('/playlists')).rejects.toMatchObject({ status: 401 });
    expect(onUnauthorized).toHaveBeenCalledTimes(1);
    expect(onUnauthorized.mock.calls[0]?.[0].url).toBe('/playlists');
  });

  it('normalizes AbortSignal cancellation, timeouts, and 429 retryAfter from body or headers', async () => {
    setMockAuthenticatedUser({});
    const client = createApiClient({
      mockAdapter: contractMockAdapter,
      timeoutMs: 30,
    });
    const typed = createTypedApiHelpers(client);

    // Timeout
    setMockSimulatedDelay(120);
    await expect(typed.get('/music/home')).rejects.toMatchObject({
      code: 'TIMEOUT',
      isTimeout: true,
    });

    // Cancellation via AbortController
    const controller = new AbortController();
    const pending = typed.get('/music/home', { signal: controller.signal });
    controller.abort();
    await expect(pending).rejects.toSatisfy((err: unknown) => {
      expect(isAbortError(err)).toBe(true);
      expect((err as ApiClientError).code).toBe('ABORTED');
      return true;
    });

    setMockSimulatedDelay(0);

    // 429 with retryAfter in JSON envelope
    addMockFaultRule({
      pathPrefix: '/music/search',
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Too many searches',
      retryAfter: 12,
      once: true,
    });
    await expect(typed.get('/music/search', { params: { q: 'luna' } })).rejects.toMatchObject({
      status: 429,
      code: 'RATE_LIMITED',
      retryAfter: 12,
    });

    // 429 with Retry-After header fallback on raw Axios response
    const headerClient = createApiClient({
      useMock: () => true,
      mockAdapter: async (config) => {
        const errorPayload = {
          success: false,
          error: { code: 'SPOTIFY_QUOTA_EXCEEDED', message: 'Quota exceeded' },
          requestId: 'req_quota_1',
        };
        expect(ErrorResponseSchema.safeParse(errorPayload).success).toBe(true);
        throw new AxiosError('Quota exceeded', '429', config, undefined, {
          status: 429,
          statusText: 'Too Many Requests',
          headers: new AxiosHeaders({ 'retry-after': '45' }),
          config,
          data: errorPayload,
        });
      },
    });
    await expect(createTypedApiHelpers(headerClient).get('/music/home')).rejects.toMatchObject({
      status: 429,
      code: 'SPOTIFY_QUOTA_EXCEEDED',
      retryAfter: 45,
    });
  });

  it('cancels stale in-flight requests automatically in useAbortController and useAsyncRequest', async () => {
    const { result, unmount } = renderHook(() => useAbortController());

    let firstSignal!: AbortSignal;
    let secondSignal!: AbortSignal;

    act(() => {
      firstSignal = result.current.nextSignal();
      secondSignal = result.current.nextSignal();
    });

    expect(firstSignal.aborted).toBe(true);
    expect(secondSignal.aborted).toBe(false);

    unmount();
    expect(secondSignal.aborted).toBe(true);

    // useAsyncRequest ignores stale/aborted execution and keeps latest result
    const asyncHook = renderHook(() => useAsyncRequest<string>());
    let resolveFirst!: (val: string) => void;
    let resolveSecond!: (val: string) => void;

    let p1!: Promise<string | null>;
    let p2!: Promise<string | null>;

    act(() => {
      p1 = asyncHook.result.current.execute(
        () =>
          new Promise<string>((resolve) => {
            resolveFirst = resolve;
          }),
      );
      p2 = asyncHook.result.current.execute(
        () =>
          new Promise<string>((resolve) => {
            resolveSecond = resolve;
          }),
      );
    });

    await act(async () => {
      resolveSecond('fresh-result');
      await p2;
      resolveFirst('stale-result');
      await p1;
    });

    expect(asyncHook.result.current.data).toBe('fresh-result');
    expect(asyncHook.result.current.error).toBeNull();
    expect(asyncHook.result.current.isLoading).toBe(false);
  });
});
