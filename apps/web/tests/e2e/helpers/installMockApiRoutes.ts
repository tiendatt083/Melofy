import type { Page } from '@playwright/test';
import {
  DEMO_ALBUMS,
  DEMO_ARTISTS,
  DEMO_HOME_FEATURED,
  DEMO_TRACKS,
  MELOFY_LIMITS,
  PlaylistAddTrackSchema,
  PlaylistCreateSchema,
  PlaylistPatchSchema,
  PlaylistReorderSchema,
  type AuthMeDto,
  type PlaylistDetailDto,
  type PlaylistSummaryDto,
  type TrackDto,
} from '@melofy/shared';

function createSilentWavBuffer(durationSeconds = 2, sampleRate = 8000): Buffer {
  const numChannels = 1;
  const bitsPerSample = 8;
  const dataSize = durationSeconds * sampleRate * numChannels * (bitsPerSample / 8);
  const buffer = Buffer.alloc(44 + dataSize);

  buffer.write('RIFF', 0);
  buffer.writeUInt32LE(36 + dataSize, 4);
  buffer.write('WAVE', 8);
  buffer.write('fmt ', 12);
  buffer.writeUInt32LE(16, 16);
  buffer.writeUInt16LE(1, 20);
  buffer.writeUInt16LE(numChannels, 22);
  buffer.writeUInt32LE(sampleRate, 24);
  buffer.writeUInt32LE(sampleRate * numChannels * (bitsPerSample / 8), 28);
  buffer.writeUInt16LE(numChannels * (bitsPerSample / 8), 32);
  buffer.writeUInt16LE(bitsPerSample, 34);
  buffer.write('data', 36);
  buffer.writeUInt32LE(dataSize, 40);
  buffer.fill(128, 44);
  return buffer;
}

const SILENT_WAV = createSilentWavBuffer(2, 8000);

function paginate<T>(items: readonly T[], limit: number, offset: number) {
  const slice = items.slice(offset, offset + limit);
  return {
    items: slice,
    limit,
    offset,
    hasMore: offset + slice.length < items.length,
  };
}

export interface E2EMockApiController {
  getGuestPlayCalls: () => Array<{ trackId: string; playbackSessionId: string }>;
  getHistoryCalls: () => Array<{ trackId: string; playbackSessionId: string; listenedMs: number }>;
  bumpPlaylistVersion: (id: string, patch?: { name?: string; description?: string | null }) => void;
}

export function attachUnexpectedErrorListeners(
  page: Page,
  allowedHttpStatuses: readonly number[] = [401],
): { consoleErrors: string[]; pageErrors: string[] } {
  const consoleErrors: string[] = [];
  const pageErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() !== 'error') {
      return;
    }
    const text = msg.text();
    const isExpectedHttpLog = allowedHttpStatuses.some((status) =>
      text.includes(`Failed to load resource: the server responded with a status of ${status}`),
    );
    if (!isExpectedHttpLog) {
      consoleErrors.push(text);
    }
  });

  page.on('pageerror', (err) => {
    pageErrors.push(err.message);
  });

  return { consoleErrors, pageErrors };
}

export async function installMockApiRoutes(
  page: Page,
  options: {
    googleEnabled?: boolean;
    devDemoAuthEnabled?: boolean;
    initialPlaylists?: PlaylistDetailDto[];
    maxPlaylistsPerUser?: number;
  } = {},
): Promise<E2EMockApiController> {
  const tracks: TrackDto[] = DEMO_TRACKS.map((track) => ({ ...track }));
  const guestPlaySessions = new Set<string>();
  const guestPlayCalls: Array<{ trackId: string; playbackSessionId: string }> = [];
  const historyCalls: Array<{ trackId: string; playbackSessionId: string; listenedMs: number }> =
    [];
  let authenticatedUser: AuthMeDto | null = null;
  let theme: 'LIGHT' | 'DARK' | 'SYSTEM' = 'SYSTEM';
  let playlistCounter = 100;
  let itemCounter = 100;
  const maxPlaylistsPerUser = options.maxPlaylistsPerUser ?? MELOFY_LIMITS.MAX_PLAYLISTS_PER_USER;
  const playlists: PlaylistDetailDto[] = options.initialPlaylists
    ? options.initialPlaylists.map((pl) => ({ ...pl, tracks: [...pl.tracks] }))
    : [
        {
          id: '11111111-1111-4111-8111-111111111111',
          name: 'Study Session',
          description: 'Focus mix for coding and reading.',
          version: 0,
          createdAt: '2026-12-04T00:00:00.000Z',
          updatedAt: '2026-12-04T00:00:00.000Z',
          tracks: tracks.slice(0, 3).map((track, index) => ({
            itemId: `22222222-2222-4222-8222-22222222220${index + 1}`,
            position: index,
            addedAt: '2026-12-04T00:00:00.000Z',
            track: { ...track },
          })),
        },
      ];

  const findTrack = (id: string) => tracks.find((item) => item.id === id);

  await page.route('**/api/v1/**', async (route) => {
    const request = route.request();
    const method = request.method().toUpperCase();
    const url = new URL(request.url());
    const path = url.pathname.replace(/^\/api\/v1/, '') || '/';
    const params = url.searchParams;

    // Stream silent audio with HTTP 200 / 206 Range support
    if (method === 'GET' && path.startsWith('/media/')) {
      const rangeHeader = request.headers()['range'];
      if (rangeHeader) {
        const match = /^bytes=(\d+)-(\d*)$/.exec(rangeHeader);
        const start = match?.[1] ? Number(match[1]) : 0;
        const end = match?.[2]
          ? Math.min(SILENT_WAV.length - 1, Number(match[2]))
          : SILENT_WAV.length - 1;
        const chunk = SILENT_WAV.subarray(start, end + 1);
        await route.fulfill({
          status: 206,
          contentType: 'audio/wav',
          headers: {
            'Accept-Ranges': 'bytes',
            'Content-Range': `bytes ${start}-${end}/${SILENT_WAV.length}`,
            'Content-Length': String(chunk.length),
          },
          body: chunk,
        });
        return;
      }

      await route.fulfill({
        status: 200,
        contentType: 'audio/wav',
        headers: {
          'Accept-Ranges': 'bytes',
          'Content-Length': String(SILENT_WAV.length),
        },
        body: SILENT_WAV,
      });
      return;
    }

    const json = (status: number, body: unknown) =>
      route.fulfill({
        status,
        contentType: 'application/json',
        body: JSON.stringify(body),
      });

    if (method === 'GET' && path === '/auth/providers') {
      await json(200, {
        success: true,
        data: {
          googleEnabled: options.googleEnabled ?? false,
          devDemoAuthEnabled: options.devDemoAuthEnabled ?? true,
        },
      });
      return;
    }

    if (method === 'POST' && path === '/auth/dev-demo') {
      const payload =
        (request.postDataJSON() as {
          userSlot?: 'primary' | 'secondary' | 'creator' | 'admin';
        }) ?? {};
      const role =
        payload.userSlot === 'admin'
          ? 'ADMIN'
          : payload.userSlot === 'creator'
            ? 'CREATOR'
            : 'USER';
      authenticatedUser = {
        id: '550e8400-e29b-41d4-a716-446655440000',
        displayName:
          role === 'ADMIN' ? 'Melofy Admin' : role === 'CREATOR' ? 'Melofy Creator' : 'Melofy User',
        avatarUrl: null,
        role,
        creatorRequestStatus: null,
        providers: ['GOOGLE'],
        connected: { google: true },
        preferences: { theme },
        csrfToken: 'csrf_e2e_session_token',
        lastAuthenticatedAt: new Date().toISOString(),
        reauthRequiredForDelete: false,
      };
      await json(200, { success: true, data: authenticatedUser });
      return;
    }

    if (method === 'GET' && path === '/auth/me') {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      await json(200, { success: true, data: authenticatedUser });
      return;
    }

    if (method === 'POST' && path === '/auth/logout') {
      authenticatedUser = null;
      await route.fulfill({ status: 204 });
      return;
    }

    if (method === 'GET' && path === '/music/home') {
      await json(200, {
        success: true,
        data: {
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
              .map((id) => DEMO_ALBUMS.find((a) => a.id === id))
              .filter(Boolean),
            freshPicks: DEMO_HOME_FEATURED.freshPickTrackIds
              .map((id) => findTrack(id))
              .filter(Boolean),
            featuredArtists: DEMO_HOME_FEATURED.featuredArtistIds
              .map((id) => DEMO_ARTISTS.find((a) => a.id === id))
              .filter(Boolean),
          },
        },
      });
      return;
    }

    if (method === 'GET' && path === '/music/search') {
      const q = (params.get('q') ?? '').trim();
      const term = q.toLowerCase();
      const type = (params.get('type') ?? 'all') as 'all' | 'track' | 'artist' | 'album';
      const limit = Number(params.get('limit') ?? 10);
      const offset = Number(params.get('offset') ?? 0);
      const matchedTracks = tracks.filter(
        (t) =>
          t.title.toLowerCase().includes(term) ||
          t.artistNames.some((n) => n.toLowerCase().includes(term)) ||
          t.albumTitle.toLowerCase().includes(term),
      );
      const matchedArtists = DEMO_ARTISTS.filter((a) => a.name.toLowerCase().includes(term));
      const matchedAlbums = DEMO_ALBUMS.filter(
        (a) =>
          a.title.toLowerCase().includes(term) ||
          a.artistNames.some((n) => n.toLowerCase().includes(term)),
      );
      await json(200, {
        success: true,
        data: {
          query: q,
          type,
          ...(type === 'all' || type === 'track'
            ? { tracks: paginate(matchedTracks, limit, offset) }
            : {}),
          ...(type === 'all' || type === 'artist'
            ? { artists: paginate(matchedArtists, limit, offset) }
            : {}),
          ...(type === 'all' || type === 'album'
            ? { albums: paginate(matchedAlbums, limit, offset) }
            : {}),
        },
      });
      return;
    }

    if (method === 'POST' && path.startsWith('/music/tracks/') && path.endsWith('/play')) {
      const trackId = decodeURIComponent(path.slice('/music/tracks/'.length, -'/play'.length));
      const payload = request.postDataJSON() as { playbackSessionId: string };
      const track = findTrack(trackId);
      if (!track) {
        await json(404, {
          success: false,
          error: { code: 'RESOURCE_NOT_FOUND', message: 'Track not found' },
          requestId: 'req_e2e_404',
        });
        return;
      }
      const key = `${trackId}::${payload.playbackSessionId}`;
      let counted = false;
      if (!guestPlaySessions.has(key)) {
        guestPlaySessions.add(key);
        track.playCount += 1;
        counted = true;
      }
      guestPlayCalls.push({ trackId, playbackSessionId: payload.playbackSessionId });
      await json(200, {
        success: true,
        data: { trackId, counted, playCount: track.playCount },
      });
      return;
    }

    if (method === 'GET' && path.startsWith('/music/albums/')) {
      const rest = path.slice('/music/albums/'.length);
      if (rest.endsWith('/tracks')) {
        const albumId = decodeURIComponent(rest.slice(0, -'/tracks'.length));
        const album = DEMO_ALBUMS.find((a) => a.id === albumId);
        if (!album) {
          await json(404, {
            success: false,
            error: { code: 'ALBUM_NOT_FOUND', message: 'Album not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        const limit = Number(params.get('limit') ?? 20);
        const offset = Number(params.get('offset') ?? 0);
        const page = paginate(
          tracks.filter((t) => t.albumId === albumId),
          limit,
          offset,
        );
        await json(200, {
          success: true,
          data: page.items,
          pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
        });
        return;
      }
      const albumId = decodeURIComponent(rest);
      const album = DEMO_ALBUMS.find((a) => a.id === albumId);
      if (!album) {
        await json(404, {
          success: false,
          error: { code: 'ALBUM_NOT_FOUND', message: 'Album not found' },
          requestId: 'req_e2e_404',
        });
        return;
      }
      await json(200, { success: true, data: album });
      return;
    }

    if (method === 'GET' && path.startsWith('/music/artists/')) {
      const rest = path.slice('/music/artists/'.length);
      if (rest.endsWith('/albums')) {
        const artistId = decodeURIComponent(rest.slice(0, -'/albums'.length));
        const artist = DEMO_ARTISTS.find((a) => a.id === artistId);
        if (!artist) {
          await json(404, {
            success: false,
            error: { code: 'ARTIST_NOT_FOUND', message: 'Artist not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        const limit = Number(params.get('limit') ?? 20);
        const offset = Number(params.get('offset') ?? 0);
        const page = paginate(
          DEMO_ALBUMS.filter((a) => a.artistIds.includes(artistId)),
          limit,
          offset,
        );
        await json(200, {
          success: true,
          data: page.items,
          pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
        });
        return;
      }
      const artistId = decodeURIComponent(rest);
      const artist = DEMO_ARTISTS.find((a) => a.id === artistId);
      if (!artist) {
        await json(404, {
          success: false,
          error: { code: 'ARTIST_NOT_FOUND', message: 'Artist not found' },
          requestId: 'req_e2e_404',
        });
        return;
      }
      await json(200, { success: true, data: artist });
      return;
    }

    if (path === '/playlists') {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }

      if (method === 'GET') {
        const limit = Number(params.get('limit') ?? MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT);
        const offset = Number(params.get('offset') ?? 0);
        const summaries: PlaylistSummaryDto[] = playlists.map((pl) => ({
          id: pl.id,
          name: pl.name,
          description: pl.description,
          trackCount: pl.tracks.length,
          coverUrl: pl.tracks[0]?.track.coverUrl ?? null,
          version: pl.version,
          createdAt: pl.createdAt,
          updatedAt: pl.updatedAt,
        }));
        const pageData = paginate(summaries, limit, offset);
        await json(200, {
          success: true,
          data: pageData.items,
          pagination: {
            limit: pageData.limit,
            offset: pageData.offset,
            hasMore: pageData.hasMore,
          },
        });
        return;
      }

      if (method === 'POST') {
        const parsed = PlaylistCreateSchema.safeParse(request.postDataJSON());
        if (!parsed.success) {
          await json(400, {
            success: false,
            error: {
              code: 'VALIDATION_ERROR',
              message: 'Invalid playlist input',
              details: parsed.error.issues.map((issue) => ({
                path: String(issue.path[0] ?? 'name'),
                message: issue.message,
              })),
            },
            requestId: 'req_e2e_400',
          });
          return;
        }
        if (playlists.length >= maxPlaylistsPerUser) {
          await json(422, {
            success: false,
            error: {
              code: 'PLAYLIST_LIMIT_REACHED',
              message: 'Maximum playlist limit reached',
            },
            requestId: 'req_e2e_422',
          });
          return;
        }
        playlistCounter += 1;
        const now = new Date().toISOString();
        const created: PlaylistDetailDto = {
          id: `11111111-1111-4111-8111-${String(playlistCounter).padStart(12, '0')}`,
          name: parsed.data.name,
          description: parsed.data.description ?? null,
          version: 0,
          createdAt: now,
          updatedAt: now,
          tracks: [],
        };
        playlists.unshift(created);
        await json(201, { success: true, data: created });
        return;
      }
    }

    if (path.startsWith('/playlists/')) {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      const segments = path.slice('/playlists/'.length).split('/');
      const playlistId = decodeURIComponent(segments[0] ?? '');
      const playlistIndex = playlists.findIndex((p) => p.id === playlistId);
      const playlist = playlistIndex >= 0 ? playlists[playlistIndex] : undefined;

      if (!playlist) {
        await json(404, {
          success: false,
          error: { code: 'PLAYLIST_NOT_FOUND', message: 'Playlist not found' },
          requestId: 'req_e2e_404',
        });
        return;
      }

      if (segments.length === 1) {
        if (method === 'GET') {
          await json(200, { success: true, data: playlist });
          return;
        }
        if (method === 'PATCH') {
          const parsed = PlaylistPatchSchema.safeParse(request.postDataJSON());
          if (!parsed.success) {
            await json(400, {
              success: false,
              error: {
                code: 'VALIDATION_ERROR',
                message: 'Invalid playlist patch',
                details: parsed.error.issues.map((issue) => ({
                  path: String(issue.path[0] ?? 'name'),
                  message: issue.message,
                })),
              },
              requestId: 'req_e2e_400',
            });
            return;
          }
          if (parsed.data.version !== playlist.version) {
            await json(409, {
              success: false,
              error: { code: 'VERSION_CONFLICT', message: 'Playlist version conflict' },
              requestId: 'req_e2e_409',
            });
            return;
          }
          if (parsed.data.name !== undefined) {
            playlist.name = parsed.data.name;
          }
          if (parsed.data.description !== undefined) {
            playlist.description = parsed.data.description;
          }
          playlist.version += 1;
          playlist.updatedAt = new Date().toISOString();
          await json(200, { success: true, data: playlist });
          return;
        }
        if (method === 'DELETE') {
          const versionRaw = params.get('version');
          if (versionRaw !== null && Number(versionRaw) !== playlist.version) {
            await json(409, {
              success: false,
              error: { code: 'VERSION_CONFLICT', message: 'Playlist version conflict' },
              requestId: 'req_e2e_409',
            });
            return;
          }
          playlists.splice(playlistIndex, 1);
          await route.fulfill({ status: 204 });
          return;
        }
      }

      if (segments.length === 2 && segments[1] === 'tracks' && method === 'POST') {
        const parsed = PlaylistAddTrackSchema.safeParse(request.postDataJSON());
        if (!parsed.success) {
          await json(400, {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Invalid track add payload' },
            requestId: 'req_e2e_400',
          });
          return;
        }
        if (parsed.data.version !== playlist.version) {
          await json(409, {
            success: false,
            error: { code: 'VERSION_CONFLICT', message: 'Playlist version conflict' },
            requestId: 'req_e2e_409',
          });
          return;
        }
        const track = findTrack(parsed.data.trackId);
        if (!track) {
          await json(422, {
            success: false,
            error: { code: 'INVALID_TRACK', message: 'Unknown track' },
            requestId: 'req_e2e_422',
          });
          return;
        }
        if (playlist.tracks.length >= MELOFY_LIMITS.MAX_TRACKS_PER_PLAYLIST) {
          await json(422, {
            success: false,
            error: { code: 'TRACK_LIMIT_REACHED', message: 'Playlist track limit reached' },
            requestId: 'req_e2e_422',
          });
          return;
        }
        if (playlist.tracks.some((item) => item.track.id === track.id)) {
          await json(409, {
            success: false,
            error: { code: 'TRACK_ALREADY_IN_PLAYLIST', message: 'Track already in playlist' },
            requestId: 'req_e2e_409',
          });
          return;
        }
        itemCounter += 1;
        const now = new Date().toISOString();
        playlist.tracks.push({
          itemId: `22222222-2222-4222-8222-${String(itemCounter).padStart(12, '0')}`,
          position: playlist.tracks.length,
          addedAt: now,
          track: { ...track },
        });
        playlist.version += 1;
        playlist.updatedAt = now;
        await json(201, { success: true, data: playlist });
        return;
      }

      if (
        segments.length === 3 &&
        segments[1] === 'tracks' &&
        segments[2] === 'reorder' &&
        method === 'PATCH'
      ) {
        const parsed = PlaylistReorderSchema.safeParse(request.postDataJSON());
        if (!parsed.success) {
          await json(400, {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Invalid reorder payload' },
            requestId: 'req_e2e_400',
          });
          return;
        }
        if (parsed.data.version !== playlist.version) {
          await json(409, {
            success: false,
            error: { code: 'VERSION_CONFLICT', message: 'Playlist version conflict' },
            requestId: 'req_e2e_409',
          });
          return;
        }
        const currentIds = new Set(playlist.tracks.map((item) => item.itemId));
        const uniqueNewIds = new Set(parsed.data.itemIds);
        if (
          parsed.data.itemIds.length !== playlist.tracks.length ||
          uniqueNewIds.size !== currentIds.size ||
          parsed.data.itemIds.some((id) => !currentIds.has(id))
        ) {
          await json(400, {
            success: false,
            error: {
              code: 'INVALID_REORDER_PERMUTATION',
              message: 'Reorder itemIds must match current playlist tracks',
            },
            requestId: 'req_e2e_400',
          });
          return;
        }
        const byId = new Map(playlist.tracks.map((item) => [item.itemId, item]));
        playlist.tracks = parsed.data.itemIds.map((id, position) => ({
          ...byId.get(id)!,
          position,
        }));
        playlist.version += 1;
        playlist.updatedAt = new Date().toISOString();
        await json(200, { success: true, data: playlist });
        return;
      }

      if (segments.length === 3 && segments[1] === 'tracks' && method === 'DELETE') {
        const itemId = decodeURIComponent(segments[2] ?? '');
        const versionRaw = params.get('version');
        const version = versionRaw !== null ? Number(versionRaw) : Number.NaN;
        if (!Number.isInteger(version) || version < 0) {
          await json(400, {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Query parameter version is required' },
            requestId: 'req_e2e_400',
          });
          return;
        }
        if (version !== playlist.version) {
          await json(409, {
            success: false,
            error: { code: 'VERSION_CONFLICT', message: 'Playlist version conflict' },
            requestId: 'req_e2e_409',
          });
          return;
        }
        const exists = playlist.tracks.some((item) => item.itemId === itemId);
        if (!exists) {
          await json(404, {
            success: false,
            error: { code: 'PLAYLIST_NOT_FOUND', message: 'Playlist track item not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        playlist.tracks = playlist.tracks
          .filter((item) => item.itemId !== itemId)
          .map((item, position) => ({ ...item, position }));
        playlist.version += 1;
        playlist.updatedAt = new Date().toISOString();
        await route.fulfill({
          status: 204,
          headers: {
            'x-playlist-version': String(playlist.version),
          },
        });
        return;
      }
    }

    if (method === 'GET' && path === '/history') {
      await json(200, {
        success: true,
        data: [],
        pagination: { limit: 20, offset: 0, hasMore: false },
      });
      return;
    }

    if (method === 'POST' && path === '/history') {
      const payload = request.postDataJSON() as {
        trackId: string;
        playbackSessionId: string;
        listenedMs: number;
      };
      const track = findTrack(payload.trackId);
      if (!track) {
        await json(422, {
          success: false,
          error: { code: 'INVALID_TRACK', message: 'Unknown track' },
          requestId: 'req_e2e_422',
        });
        return;
      }
      track.playCount += 1;
      historyCalls.push(payload);
      await json(201, {
        success: true,
        data: {
          id: '44444444-4444-4444-8444-444444444444',
          trackId: payload.trackId,
          playbackSessionId: payload.playbackSessionId,
          playedAt: new Date().toISOString(),
          listenedMs: payload.listenedMs,
          track,
        },
      });
      return;
    }

    if (method === 'PATCH' && path === '/preferences') {
      const payload = request.postDataJSON() as { theme: 'LIGHT' | 'DARK' | 'SYSTEM' };
      theme = payload.theme;
      await json(200, { success: true, data: { theme, updatedAt: new Date().toISOString() } });
      return;
    }

    await json(404, {
      success: false,
      error: { code: 'NOT_FOUND', message: `Unhandled mock route: ${method} ${path}` },
      requestId: 'req_e2e_404',
    });
  });

  return {
    getGuestPlayCalls: () => guestPlayCalls,
    getHistoryCalls: () => historyCalls,
    bumpPlaylistVersion: (id, patch) => {
      const target = playlists.find((p) => p.id === id);
      if (!target) return;
      target.version += 1;
      if (patch?.name !== undefined) target.name = patch.name;
      if (patch?.description !== undefined) target.description = patch.description;
      target.updatedAt = new Date().toISOString();
    },
  };
}
