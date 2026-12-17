import type { Page } from '@playwright/test';
import {
  AdminAlbumVisibilitySchema,
  AdminArtistVisibilitySchema,
  AdminTrackVisibilitySchema,
  AdminUserRolePatchSchema,
  CreatorRequestCreateSchema,
  CreatorRequestReviewSchema,
  CreatorTrackPatchSchema,
  DEMO_ALBUMS,
  DEMO_ARTISTS,
  DEMO_HOME_FEATURED,
  DEMO_TRACKS,
  DeleteAccountSchema,
  MELOFY_LIMITS,
  PlaylistAddTrackSchema,
  PlaylistCreateSchema,
  PlaylistPatchSchema,
  PlaylistReorderSchema,
  type AdminAlbumDetailDto,
  type AdminAlbumSummaryDto,
  type AdminArtistDetailDto,
  type AdminArtistSummaryDto,
  type AdminTrackModerationDto,
  type AdminUserDetailDto,
  type AdminUserDto,
  type AlbumDto,
  type ArtistDto,
  type AuthMeDto,
  type CreatorRequestDto,
  type LikedTrackEntryDto,
  type PlaybackHistoryItemDto,
  type PlaylistDetailDto,
  type PlaylistSummaryDto,
  type TopArtistItemDto,
  type TopTimeRange,
  type TopTrackItemDto,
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

function parseMultipartForm(
  contentTypeHeader: string | undefined,
  rawBuffer: Buffer | null,
): {
  fields: Record<string, string>;
  files: Record<string, { filename: string; contentType: string; size: number }>;
} {
  const fields: Record<string, string> = {};
  const files: Record<string, { filename: string; contentType: string; size: number }> = {};
  if (!contentTypeHeader || !rawBuffer) {
    return { fields, files };
  }
  const match = /boundary=([^\s;]+)/i.exec(contentTypeHeader);
  if (!match?.[1]) {
    return { fields, files };
  }
  const boundary = match[1].replace(/^"|"$/g, '');
  const raw = rawBuffer.toString('latin1');
  const parts = raw.split(`--${boundary}`);

  for (const part of parts) {
    const headerEnd = part.indexOf('\r\n\r\n');
    if (headerEnd < 0) continue;
    const headerSection = part.slice(0, headerEnd);
    let bodySection = part.slice(headerEnd + 4);
    if (bodySection.endsWith('\r\n')) {
      bodySection = bodySection.slice(0, -2);
    }
    const nameMatch = /name="([^"]+)"/i.exec(headerSection);
    if (!nameMatch?.[1]) continue;
    const fieldName = nameMatch[1];
    const filenameMatch = /filename="([^"]*)"/i.exec(headerSection);
    if (filenameMatch) {
      const ctMatch = /content-type:\s*([^\r\n]+)/i.exec(headerSection);
      files[fieldName] = {
        filename: filenameMatch[1] || 'upload.bin',
        contentType: ctMatch?.[1]?.trim() || 'application/octet-stream',
        size: Buffer.byteLength(bodySection, 'latin1'),
      };
    } else {
      fields[fieldName] = Buffer.from(bodySection, 'latin1').toString('utf8');
    }
  }
  return { fields, files };
}

export interface E2EMockApiController {
  getGuestPlayCalls: () => Array<{ trackId: string; playbackSessionId: string }>;
  getHistoryCalls: () => Array<{ trackId: string; playbackSessionId: string; listenedMs: number }>;
  bumpPlaylistVersion: (id: string, patch?: { name?: string; description?: string | null }) => void;
  getTheme: () => 'LIGHT' | 'DARK' | 'SYSTEM';
  getCreatorRequestCalls: () => Array<{ stageName: string; bio: string; portfolioUrl?: string }>;
  getDeleteUserCalls: () => Array<{ confirmText: string }>;
  getCreatorUploadCalls: () => Array<{
    title: string;
    albumId: string;
    audioFilename: string;
    csrfHeader: string | undefined;
  }>;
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
    initialLikedTrackIds?: string[];
    initialHistory?: PlaybackHistoryItemDto[];
    maxPlaylistsPerUser?: number;
    initialTheme?: 'LIGHT' | 'DARK' | 'SYSTEM';
    initialCreatorRequest?: CreatorRequestDto | null;
    reauthRequiredForDelete?: boolean;
    devDemoDefaultRole?: 'USER' | 'CREATOR' | 'ADMIN';
    initialCreatorArtists?: ArtistDto[];
    initialCreatorAlbums?: AlbumDto[];
    initialCreatorTracks?: TrackDto[];
    initialAdminCreatorRequests?: CreatorRequestDto[];
    initialAdminUsers?: AdminUserDto[];
  } = {},
): Promise<E2EMockApiController> {
  const tracks: TrackDto[] = [
    ...DEMO_TRACKS.map((track) => ({ ...track })),
    ...(options.initialCreatorTracks ?? []).map((track) => ({ ...track })),
  ];
  const creatorArtists: ArtistDto[] = (options.initialCreatorArtists ?? []).map((a) => ({ ...a }));
  const creatorAlbums: AlbumDto[] = (options.initialCreatorAlbums ?? []).map((a) => ({ ...a }));
  const adminArtists: ArtistDto[] = DEMO_ARTISTS.map((a) => ({
    ...a,
    status: a.status ?? 'PUBLISHED',
  }));
  const adminAlbums: AlbumDto[] = DEMO_ALBUMS.map((a) => ({ ...a }));
  const adminCreatorRequests: CreatorRequestDto[] = (
    options.initialAdminCreatorRequests ?? [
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
    ]
  ).map((req) => ({ ...req }));
  const adminUsers: AdminUserDto[] = (
    options.initialAdminUsers ?? [
      {
        id: '550e8400-e29b-41d4-a716-446655440000',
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
        artistName: null,
        avatarUrl: null,
        role: 'USER',
        createdAt: '2026-12-02T00:00:00.000Z',
        trackCount: 0,
        albumCount: 0,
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
    ]
  ).map((user) => ({ ...user }));
  const guestPlaySessions = new Set<string>();
  const guestPlayCalls: Array<{ trackId: string; playbackSessionId: string }> = [];
  const historyCalls: Array<{ trackId: string; playbackSessionId: string; listenedMs: number }> =
    [];
  const creatorRequestCalls: Array<{ stageName: string; bio: string; portfolioUrl?: string }> = [];
  const creatorUploadCalls: Array<{
    title: string;
    albumId: string;
    audioFilename: string;
    csrfHeader: string | undefined;
  }> = [];
  const deleteUserCalls: Array<{ confirmText: string }> = [];
  let creatorIdCounter = 1;
  const historyEntries: PlaybackHistoryItemDto[] = (options.initialHistory ?? []).map((item) => ({
    ...item,
    track: { ...item.track },
  }));
  let authenticatedUser: AuthMeDto | null = null;
  let theme: 'LIGHT' | 'DARK' | 'SYSTEM' = options.initialTheme ?? 'SYSTEM';
  let creatorRequest: CreatorRequestDto | null = options.initialCreatorRequest
    ? { ...options.initialCreatorRequest }
    : null;
  let playlistCounter = 100;
  let itemCounter = 100;
  let likedCounter = 100;
  let followCounter = 100;
  const followedArtistEntries: Array<{
    id: string;
    followedAt: string;
    artist: ArtistDto;
  }> = [];
  const maxPlaylistsPerUser = options.maxPlaylistsPerUser ?? MELOFY_LIMITS.MAX_PLAYLISTS_PER_USER;
  const likedEntries: LikedTrackEntryDto[] = (options.initialLikedTrackIds ?? [])
    .map((trackId, index) => {
      const track = tracks.find((t) => t.id === trackId);
      if (!track) return null;
      return {
        id: `88888888-8888-4888-8888-${String(index + 1).padStart(12, '0')}`,
        likedAt: '2026-12-06T00:00:00.000Z',
        track: { ...track },
      };
    })
    .filter((entry): entry is LikedTrackEntryDto => entry !== null);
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
            : (options.devDemoDefaultRole ?? 'USER');
      authenticatedUser = {
        id: '550e8400-e29b-41d4-a716-446655440000',
        displayName:
          role === 'ADMIN' ? 'Melofy Admin' : role === 'CREATOR' ? 'Melofy Creator' : 'Melofy User',
        avatarUrl: null,
        role,
        creatorRequestStatus: creatorRequest?.status ?? null,
        providers: ['GOOGLE'],
        connected: { google: true },
        preferences: { theme },
        csrfToken: 'csrf_e2e_session_token',
        lastAuthenticatedAt: new Date().toISOString(),
        reauthRequiredForDelete: options.reauthRequiredForDelete ?? false,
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
          (t.albumTitle ?? '').toLowerCase().includes(term),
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

    if (method === 'GET' && path.startsWith('/music/top/')) {
      const topType = decodeURIComponent(path.slice('/music/top/'.length));
      const timeRange = (params.get('timeRange') ?? 'medium_term') as TopTimeRange;
      if (topType !== 'tracks' && topType !== 'artists') {
        await json(400, {
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid top item type' },
          requestId: 'req_e2e_400',
        });
        return;
      }
      if (!['short_term', 'medium_term', 'long_term'].includes(timeRange)) {
        await json(400, {
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Invalid timeRange' },
          requestId: 'req_e2e_400',
        });
        return;
      }
      const limit = Number(params.get('limit') ?? MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT);
      const offset = Number(params.get('offset') ?? 0);

      if (topType === 'tracks') {
        const sorted = [...tracks]
          .filter((t) => t.status === 'PUBLISHED')
          .sort((a, b) => b.playCount - a.playCount);
        const all: TopTrackItemDto[] = sorted.map((track, idx) => ({
          rank: idx + 1,
          timeRange,
          periodPlayCount: track.playCount,
          track: { ...track },
        }));
        const pageData = paginate(all, limit, offset);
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

      const artistTotals = new Map<string, number>();
      for (const track of tracks) {
        if (track.status !== 'PUBLISHED') continue;
        for (const artistId of track.artistIds) {
          artistTotals.set(artistId, (artistTotals.get(artistId) ?? 0) + track.playCount);
        }
      }
      const sortedArtists = [...DEMO_ARTISTS].sort(
        (a, b) => (artistTotals.get(b.id) ?? 0) - (artistTotals.get(a.id) ?? 0),
      );
      const allArtists: TopArtistItemDto[] = sortedArtists.map((artist, idx) => ({
        rank: idx + 1,
        timeRange,
        totalPlayCount: artistTotals.get(artist.id) ?? 0,
        artist: { ...artist },
      }));
      const pageData = paginate(allArtists, limit, offset);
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

    if (method === 'GET' && path === '/music/albums') {
      const limit = Number(params.get('limit') ?? 20);
      const offset = Number(params.get('offset') ?? 0);
      const q = (params.get('q') ?? '').trim().toLowerCase();
      const visible = DEMO_ALBUMS.filter((album) => {
        if (!q) return true;
        return (
          album.title.toLowerCase().includes(q) ||
          album.artistNames.some((name) => name.toLowerCase().includes(q))
        );
      });
      const page = paginate(visible, limit, offset);
      await json(200, {
        success: true,
        data: page.items,
        pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
      });
      return;
    }

    if (method === 'GET' && path === '/music/artists') {
      const limit = Number(params.get('limit') ?? 20);
      const offset = Number(params.get('offset') ?? 0);
      const q = (params.get('q') ?? '').trim().toLowerCase();
      const visible = DEMO_ARTISTS.filter((artist) => {
        if (!q) return true;
        return artist.name.toLowerCase().includes(q);
      });
      const page = paginate(visible, limit, offset);
      await json(200, {
        success: true,
        data: page.items,
        pagination: { limit: page.limit, offset: page.offset, hasMore: page.hasMore },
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
        const artist =
          creatorArtists.find((a) => a.id === artistId && a.status !== 'HIDDEN') ??
          adminArtists.find((a) => a.id === artistId && a.status !== 'HIDDEN');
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
      const artist =
        creatorArtists.find((a) => a.id === artistId && a.status !== 'HIDDEN') ??
        adminArtists.find((a) => a.id === artistId && a.status !== 'HIDDEN');
      if (!artist) {
        await json(404, {
          success: false,
          error: { code: 'ARTIST_NOT_FOUND', message: 'Artist not found' },
          requestId: 'req_e2e_404',
        });
        return;
      }
      const followBonus = followedArtistEntries.some((entry) => entry.artist.id === artist.id)
        ? 1
        : 0;
      await json(200, {
        success: true,
        data: {
          ...artist,
          followerCount: (artist.followerCount ?? 0) + followBonus,
        },
      });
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

    if (method === 'GET' && path === '/library/liked') {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      const limit = Number(params.get('limit') ?? MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT);
      const offset = Number(params.get('offset') ?? 0);
      const pageData = paginate(likedEntries, limit, offset);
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

    if (path.startsWith('/library/liked/tracks/')) {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      const trackId = decodeURIComponent(path.slice('/library/liked/tracks/'.length));
      const track = findTrack(trackId);
      if (method === 'GET') {
        if (!track) {
          await json(422, {
            success: false,
            error: { code: 'INVALID_TRACK', message: 'Unknown track' },
            requestId: 'req_e2e_422',
          });
          return;
        }
        await json(200, {
          success: true,
          data: { liked: likedEntries.some((entry) => entry.track.id === trackId) },
        });
        return;
      }
      if (method === 'PUT') {
        if (!track) {
          await json(422, {
            success: false,
            error: { code: 'INVALID_TRACK', message: 'Unknown track' },
            requestId: 'req_e2e_422',
          });
          return;
        }
        let existing = likedEntries.find((entry) => entry.track.id === trackId);
        if (!existing) {
          likedCounter += 1;
          existing = {
            id: `88888888-8888-4888-8888-${String(likedCounter).padStart(12, '0')}`,
            likedAt: new Date().toISOString(),
            track: { ...track },
          };
          likedEntries.unshift(existing);
        }
        await json(200, {
          success: true,
          data: { liked: true, trackId, likedAt: existing.likedAt },
        });
        return;
      }
      if (method === 'DELETE') {
        const idx = likedEntries.findIndex((entry) => entry.track.id === trackId);
        if (idx >= 0) {
          likedEntries.splice(idx, 1);
        }
        await route.fulfill({ status: 204 });
        return;
      }
    }

    if (method === 'GET' && path === '/library/following') {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      const limit = Number(params.get('limit') ?? MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT);
      const offset = Number(params.get('offset') ?? 0);
      const pageData = paginate(followedArtistEntries, limit, offset);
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

    if (path.startsWith('/library/following/artists/')) {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      const artistId = decodeURIComponent(path.slice('/library/following/artists/'.length));
      const artist =
        adminArtists.find((a) => a.id === artistId && a.status !== 'HIDDEN') ??
        creatorArtists.find((a) => a.id === artistId && a.status !== 'HIDDEN');
      const existing = followedArtistEntries.find((entry) => entry.artist.id === artistId);

      if (method === 'GET') {
        await json(200, {
          success: true,
          data: {
            following: Boolean(existing),
            artistId,
            followerCount: (artist?.followerCount ?? 0) + (existing ? 1 : 0),
            followedAt: existing?.followedAt ?? null,
          },
        });
        return;
      }

      if (method === 'PUT') {
        if (!artist) {
          await json(422, {
            success: false,
            error: { code: 'INVALID_ARTIST', message: 'Unknown artist' },
            requestId: 'req_e2e_422',
          });
          return;
        }
        let target = existing;
        if (!target) {
          followCounter += 1;
          target = {
            id: `77777777-7777-4777-8777-${String(followCounter).padStart(12, '0')}`,
            followedAt: new Date().toISOString(),
            artist: { ...artist, followerCount: (artist.followerCount ?? 0) + 1 },
          };
          followedArtistEntries.unshift(target);
        }
        await json(200, {
          success: true,
          data: {
            following: true,
            artistId,
            followerCount: (artist.followerCount ?? 0) + 1,
            followedAt: target.followedAt,
          },
        });
        return;
      }

      if (method === 'DELETE') {
        const idx = followedArtistEntries.findIndex((entry) => entry.artist.id === artistId);
        if (idx >= 0) {
          followedArtistEntries.splice(idx, 1);
        }
        await json(200, {
          success: true,
          data: {
            following: false,
            artistId,
            followerCount: artist?.followerCount ?? 0,
            followedAt: null,
          },
        });
        return;
      }
    }

    if (path === '/history') {
      if (method === 'GET') {
        const limit = Number(params.get('limit') ?? MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT);
        const offset = Number(params.get('offset') ?? 0);
        const pageData = paginate(historyEntries, limit, offset);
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

      if (method === 'DELETE') {
        historyEntries.splice(0, historyEntries.length);
        await route.fulfill({ status: 204 });
        return;
      }

      if (method === 'POST') {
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
        const created: PlaybackHistoryItemDto = {
          id: `44444444-4444-4444-8444-${String(historyEntries.length + 100).padStart(12, '0')}`,
          trackId: payload.trackId,
          playbackSessionId: payload.playbackSessionId,
          playedAt: new Date().toISOString(),
          listenedMs: payload.listenedMs,
          track: { ...track },
        };
        historyEntries.unshift(created);
        await json(201, { success: true, data: created });
        return;
      }
    }

    if (method === 'GET' && path === '/preferences') {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      await json(200, { success: true, data: { theme, updatedAt: new Date().toISOString() } });
      return;
    }

    if (method === 'PATCH' && path === '/preferences') {
      const payload = request.postDataJSON() as { theme: 'LIGHT' | 'DARK' | 'SYSTEM' };
      theme = payload.theme;
      if (authenticatedUser) {
        authenticatedUser.preferences.theme = theme;
      }
      await json(200, { success: true, data: { theme, updatedAt: new Date().toISOString() } });
      return;
    }

    if (method === 'GET' && path === '/creator-requests/me') {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      await json(200, { success: true, data: creatorRequest });
      return;
    }

    if (method === 'POST' && path === '/creator-requests') {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      if (authenticatedUser.role !== 'USER') {
        await json(403, {
          success: false,
          error: { code: 'FORBIDDEN', message: 'Creator access already granted' },
          requestId: 'req_e2e_403',
        });
        return;
      }
      if (creatorRequest?.status === 'PENDING') {
        await json(409, {
          success: false,
          error: {
            code: 'CREATOR_REQUEST_EXISTS',
            message: 'A pending Creator application already exists',
          },
          requestId: 'req_e2e_409',
        });
        return;
      }
      const rawBody = request.postDataJSON() as {
        stageName: string;
        bio: string;
        portfolioUrl?: string;
      };
      const parsed = CreatorRequestCreateSchema.safeParse(rawBody);
      if (!parsed.success) {
        await json(400, {
          success: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: parsed.error.issues[0]?.message ?? 'Invalid application',
          },
          requestId: 'req_e2e_400',
        });
        return;
      }
      const now = new Date().toISOString();
      creatorRequestCalls.push({
        stageName: parsed.data.stageName,
        bio: parsed.data.bio,
        ...(parsed.data.portfolioUrl ? { portfolioUrl: parsed.data.portfolioUrl } : {}),
      });
      creatorRequest = {
        id: '99999999-9999-4999-8999-999999999901',
        userId: authenticatedUser.id,
        stageName: parsed.data.stageName,
        bio: parsed.data.bio,
        portfolioUrl: parsed.data.portfolioUrl ?? null,
        status: 'PENDING',
        reviewedBy: null,
        reviewNote: null,
        createdAt: now,
        updatedAt: now,
      };
      authenticatedUser.creatorRequestStatus = 'PENDING';
      await json(201, { success: true, data: creatorRequest });
      return;
    }

    if (method === 'PATCH' && path === '/users/me/avatar') {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      const { files } = parseMultipartForm(
        request.headers()['content-type'],
        request.postDataBuffer(),
      );
      if (!files.avatar) {
        await json(400, {
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Avatar image file is required' },
          requestId: 'req_e2e_400',
        });
        return;
      }
      const nextAvatarUrl = `/api/v1/media/uploads/covers/${encodeURIComponent(files.avatar.filename)}`;
      const ownerId = authenticatedUser.id;
      authenticatedUser = {
        ...authenticatedUser,
        avatarUrl: nextAvatarUrl,
      };
      creatorArtists.forEach((artist, idx) => {
        if (artist.ownerUserId === ownerId) {
          creatorArtists[idx] = { ...artist, coverUrl: nextAvatarUrl };
        }
      });
      await json(200, { success: true, data: authenticatedUser });
      return;
    }

    if (method === 'DELETE' && path === '/users/me') {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      const rawBody = request.postDataJSON() as { confirmText?: string };
      const parsed = DeleteAccountSchema.safeParse(rawBody);
      if (!parsed.success) {
        await json(400, {
          success: false,
          error: { code: 'VALIDATION_ERROR', message: 'Confirmation text must be DELETE' },
          requestId: 'req_e2e_400',
        });
        return;
      }
      if (authenticatedUser.reauthRequiredForDelete) {
        await json(403, {
          success: false,
          error: { code: 'REAUTH_REQUIRED', message: 'Recent re-authentication required' },
          requestId: 'req_e2e_403',
        });
        return;
      }
      deleteUserCalls.push(parsed.data);
      authenticatedUser = null;
      playlists.splice(0, playlists.length);
      likedEntries.splice(0, likedEntries.length);
      historyEntries.splice(0, historyEntries.length);
      creatorRequest = null;
      await route.fulfill({ status: 204 });
      return;
    }

    if (path.startsWith('/creator/')) {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      if (authenticatedUser.role !== 'CREATOR' && authenticatedUser.role !== 'ADMIN') {
        await json(403, {
          success: false,
          error: { code: 'FORBIDDEN', message: 'Creator role required' },
          requestId: 'req_e2e_403',
        });
        return;
      }

      const csrfHeader = request.headers()['x-csrf-token'];
      if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method) && !csrfHeader) {
        await json(403, {
          success: false,
          error: { code: 'CSRF_INVALID', message: 'Missing X-CSRF-Token' },
          requestId: 'req_e2e_403',
        });
        return;
      }

      const isOwned = (ownerUserId: string | null | undefined) =>
        authenticatedUser!.role === 'ADMIN' || ownerUserId === authenticatedUser!.id;

      if (path === '/creator/artists') {
        if (method === 'GET') {
          const owned = creatorArtists.filter((a) => isOwned(a.ownerUserId));
          await json(200, {
            success: true,
            data: owned,
            pagination: { limit: 100, offset: 0, hasMore: false },
          });
          return;
        }
        if (method === 'POST') {
          if (authenticatedUser!.role !== 'CREATOR') {
            await json(403, {
              success: false,
              error: { code: 'FORBIDDEN', message: 'Creator role required' },
              requestId: 'req_e2e_403',
            });
            return;
          }
          const { fields, files } = parseMultipartForm(
            request.headers()['content-type'],
            request.postDataBuffer(),
          );
          const createdCoverUrl = files.cover
            ? `/api/v1/media/covers/${files.cover.filename}`
            : (authenticatedUser.avatarUrl ?? null);
          if (files.cover) {
            authenticatedUser = { ...authenticatedUser, avatarUrl: createdCoverUrl };
          }
          const created: ArtistDto = {
            id: `creator-artist-${String(creatorIdCounter++).padStart(4, '0')}`,
            name: fields.name || 'Untitled Artist',
            bio: fields.bio || null,
            coverUrl: createdCoverUrl,
            ownerUserId: authenticatedUser.id,
          };
          creatorArtists.unshift(created);
          await json(201, { success: true, data: created });
          return;
        }
      }

      if (path.startsWith('/creator/artists/')) {
        const artistId = decodeURIComponent(path.slice('/creator/artists/'.length));
        const inCreator = creatorArtists.findIndex((a) => a.id === artistId);
        const inAdmin = adminArtists.findIndex((a) => a.id === artistId);
        if (inCreator < 0 && inAdmin < 0) {
          await json(404, {
            success: false,
            error: { code: 'ARTIST_NOT_FOUND', message: 'Artist not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        const current = (inCreator >= 0 ? creatorArtists[inCreator] : adminArtists[inAdmin])!;
        if (method === 'PATCH') {
          if (authenticatedUser!.role !== 'CREATOR') {
            await json(403, {
              success: false,
              error: { code: 'FORBIDDEN', message: 'Creator role required' },
              requestId: 'req_e2e_403',
            });
            return;
          }
          const { fields, files } = parseMultipartForm(
            request.headers()['content-type'],
            request.postDataBuffer(),
          );
          const nextArtistCoverUrl = files.cover
            ? `/api/v1/media/covers/${files.cover.filename}`
            : current.coverUrl;
          if (files.cover && current.ownerUserId === authenticatedUser.id) {
            authenticatedUser = { ...authenticatedUser, avatarUrl: nextArtistCoverUrl };
          }
          const updated: ArtistDto = {
            ...current,
            name: fields.name || current.name,
            bio: fields.bio !== undefined ? fields.bio || null : current.bio,
            coverUrl: nextArtistCoverUrl,
          };
          if (inCreator >= 0) creatorArtists[inCreator] = updated;
          if (inAdmin >= 0) adminArtists[inAdmin] = updated;
          await json(200, { success: true, data: updated });
          return;
        }
        if (method === 'DELETE') {
          if (inCreator >= 0) creatorArtists.splice(inCreator, 1);
          if (inAdmin >= 0) adminArtists.splice(inAdmin, 1);
          await route.fulfill({ status: 204 });
          return;
        }
      }

      if (path === '/creator/albums') {
        if (method === 'GET') {
          const owned = creatorAlbums.filter((a) => isOwned(a.ownerUserId));
          await json(200, {
            success: true,
            data: owned,
            pagination: { limit: 100, offset: 0, hasMore: false },
          });
          return;
        }
        if (method === 'POST') {
          if (authenticatedUser!.role !== 'CREATOR') {
            await json(403, {
              success: false,
              error: { code: 'FORBIDDEN', message: 'Creator role required' },
              requestId: 'req_e2e_403',
            });
            return;
          }
          const { fields, files } = parseMultipartForm(
            request.headers()['content-type'],
            request.postDataBuffer(),
          );
          const artist = creatorArtists.find((a) => a.id === fields.artistId);
          const createdId = `creator-album-${String(creatorIdCounter++).padStart(4, '0')}`;
          const createdTitle = fields.title || 'Untitled Album';
          const requestedTrackIds =
            typeof fields.trackIds === 'string' && fields.trackIds.trim().length > 0
              ? [...new Set(JSON.parse(fields.trackIds) as string[])]
              : [];
          const orderMap = new Map(requestedTrackIds.map((trackId, index) => [trackId, index + 1]));
          let assignedCount = 0;
          tracks.forEach((track, tIdx) => {
            const nextNum = orderMap.get(track.id);
            if (nextNum !== undefined && isOwned(track.ownerUserId)) {
              assignedCount += 1;
              tracks[tIdx] = {
                ...track,
                albumId: createdId,
                albumTitle: createdTitle,
                trackNumber: nextNum,
              };
            }
          });
          const created: AlbumDto = {
            id: createdId,
            title: createdTitle,
            artistIds: artist ? [artist.id] : [],
            artistNames: artist ? [artist.name] : [],
            coverUrl: files.cover
              ? `/api/v1/media/covers/${files.cover.filename}`
              : (authenticatedUser?.avatarUrl ?? artist?.coverUrl ?? null),
            releaseDate: fields.releaseDate || null,
            totalTracks: assignedCount,
            ownerUserId: authenticatedUser.id,
          };
          creatorAlbums.unshift(created);
          await json(201, { success: true, data: created });
          return;
        }
      }

      if (path.startsWith('/creator/albums/')) {
        const albumId = decodeURIComponent(path.slice('/creator/albums/'.length));
        const inCreator = creatorAlbums.findIndex((a) => a.id === albumId);
        const inAdmin = adminAlbums.findIndex((a) => a.id === albumId);
        if (inCreator < 0 && inAdmin < 0) {
          await json(404, {
            success: false,
            error: { code: 'ALBUM_NOT_FOUND', message: 'Album not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        const current = (inCreator >= 0 ? creatorAlbums[inCreator] : adminAlbums[inAdmin])!;
        if (method === 'PATCH') {
          if (authenticatedUser!.role !== 'CREATOR') {
            await json(403, {
              success: false,
              error: { code: 'FORBIDDEN', message: 'Creator role required' },
              requestId: 'req_e2e_403',
            });
            return;
          }
          const { fields, files } = parseMultipartForm(
            request.headers()['content-type'],
            request.postDataBuffer(),
          );
          const nextTitle = fields.title || current.title;
          let nextTotalTracks = current.totalTracks;
          if (typeof fields.trackIds === 'string') {
            const requestedTrackIds = [...new Set(JSON.parse(fields.trackIds) as string[])];
            const orderMap = new Map(
              requestedTrackIds.map((trackId, index) => [trackId, index + 1]),
            );
            let count = 0;
            tracks.forEach((track, tIdx) => {
              const nextNum = orderMap.get(track.id);
              if (nextNum !== undefined && isOwned(track.ownerUserId)) {
                count += 1;
                tracks[tIdx] = {
                  ...track,
                  albumId,
                  albumTitle: nextTitle,
                  trackNumber: nextNum,
                };
              } else if (track.albumId === albumId) {
                tracks[tIdx] = {
                  ...track,
                  albumId: null,
                  albumTitle: null,
                  trackNumber: 1,
                };
              }
            });
            nextTotalTracks = count;
          }
          const updated: AlbumDto = {
            ...current,
            title: nextTitle,
            releaseDate:
              fields.releaseDate !== undefined ? fields.releaseDate || null : current.releaseDate,
            coverUrl: files.cover
              ? `/api/v1/media/covers/${files.cover.filename}`
              : current.coverUrl,
            totalTracks: nextTotalTracks,
          };
          if (inCreator >= 0) creatorAlbums[inCreator] = updated;
          if (inAdmin >= 0) adminAlbums[inAdmin] = updated;
          await json(200, { success: true, data: updated });
          return;
        }
        if (method === 'DELETE') {
          if (inCreator >= 0) creatorAlbums.splice(inCreator, 1);
          if (inAdmin >= 0) adminAlbums.splice(inAdmin, 1);
          await route.fulfill({ status: 204 });
          return;
        }
      }

      if (path === '/creator/tracks') {
        if (authenticatedUser!.role !== 'CREATOR') {
          await json(403, {
            success: false,
            error: { code: 'FORBIDDEN', message: 'Creator role required' },
            requestId: 'req_e2e_403',
          });
          return;
        }
        if (method === 'GET') {
          const owned = tracks.filter((t) => isOwned(t.ownerUserId));
          await json(200, {
            success: true,
            data: owned,
            pagination: { limit: 100, offset: 0, hasMore: false },
          });
          return;
        }
        if (method === 'POST') {
          if (authenticatedUser!.role !== 'CREATOR') {
            await json(403, {
              success: false,
              error: { code: 'FORBIDDEN', message: 'Creator role required' },
              requestId: 'req_e2e_403',
            });
            return;
          }
          const { fields, files } = parseMultipartForm(
            request.headers()['content-type'],
            request.postDataBuffer(),
          );
          const audioMeta = files.audio;
          if (!audioMeta) {
            await json(400, {
              success: false,
              error: { code: 'VALIDATION_ERROR', message: 'Audio file is required' },
              requestId: 'req_e2e_400',
            });
            return;
          }
          const requestedAlbumId = fields.albumId?.trim() || '';
          const album = requestedAlbumId
            ? creatorAlbums.find((a) => a.id === requestedAlbumId)
            : null;
          creatorUploadCalls.push({
            title: fields.title || 'Untitled Track',
            albumId: requestedAlbumId,
            audioFilename: audioMeta.filename,
            csrfHeader,
          });
          const created: TrackDto = {
            id: `creator-track-${String(creatorIdCounter++).padStart(4, '0')}`,
            title: fields.title || 'Untitled Track',
            artistIds: album ? [...album.artistIds] : ['creator-artist-solo'],
            artistNames: album ? [...album.artistNames] : ['Melofy Creator'],
            albumId: album ? album.id : null,
            albumTitle: album ? album.title : null,
            trackNumber: fields.trackNumber ? Number(fields.trackNumber) : 1,
            durationMs: fields.durationMs ? Number(fields.durationMs) : 20_000,
            audioUrl: '/api/v1/media/seed/creator-upload.wav',
            coverUrl: files.cover
              ? `/api/v1/media/covers/${files.cover.filename}`
              : (authenticatedUser.avatarUrl ?? album?.coverUrl ?? null),
            playCount: 0,
            status: 'PUBLISHED',
            ownerUserId: authenticatedUser.id,
            createdAt: new Date().toISOString(),
          };
          tracks.unshift(created);
          if (album) {
            album.totalTracks = (album.totalTracks ?? 0) + 1;
          }
          await json(201, { success: true, data: created });
          return;
        }
      }

      if (path.startsWith('/creator/tracks/')) {
        const trackId = decodeURIComponent(path.slice('/creator/tracks/'.length));
        const idx = tracks.findIndex((t) => t.id === trackId && isOwned(t.ownerUserId));
        if (idx < 0) {
          await json(404, {
            success: false,
            error: { code: 'TRACK_NOT_FOUND', message: 'Track not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        if (method === 'PATCH') {
          if (authenticatedUser!.role !== 'CREATOR') {
            await json(403, {
              success: false,
              error: { code: 'FORBIDDEN', message: 'Creator role required' },
              requestId: 'req_e2e_403',
            });
            return;
          }
          const contentType = request.headers()['content-type'] ?? '';
          let titleCandidate: string | undefined;
          let trackNumberCandidate: number | undefined;
          let uploadedCoverFilename: string | undefined;

          if (contentType.includes('multipart/form-data')) {
            const { fields, files } = parseMultipartForm(contentType, request.postDataBuffer());
            if (typeof fields.title === 'string' && fields.title.length > 0) {
              titleCandidate = fields.title;
            }
            if (typeof fields.trackNumber === 'string' && fields.trackNumber.length > 0) {
              trackNumberCandidate = Number(fields.trackNumber);
            }
            uploadedCoverFilename = files.cover?.filename;
          } else {
            const body = request.postDataJSON() as { title?: string; trackNumber?: number } | null;
            titleCandidate = body?.title;
            trackNumberCandidate = body?.trackNumber;
          }

          const parsed = CreatorTrackPatchSchema.safeParse({
            ...(titleCandidate !== undefined ? { title: titleCandidate } : {}),
            ...(trackNumberCandidate !== undefined ? { trackNumber: trackNumberCandidate } : {}),
          });
          if (!parsed.success && !uploadedCoverFilename) {
            await json(400, {
              success: false,
              error: { code: 'VALIDATION_ERROR', message: 'Invalid track update' },
              requestId: 'req_e2e_400',
            });
            return;
          }
          const current = tracks[idx]!;
          const nextTitle = parsed.success ? parsed.data.title : undefined;
          const nextTrackNumber = parsed.success ? parsed.data.trackNumber : undefined;
          const updated: TrackDto = {
            ...current,
            ...(nextTitle !== undefined ? { title: nextTitle } : {}),
            ...(nextTrackNumber !== undefined ? { trackNumber: nextTrackNumber } : {}),
            ...(uploadedCoverFilename
              ? { coverUrl: `/api/v1/media/covers/${encodeURIComponent(uploadedCoverFilename)}` }
              : {}),
          };
          tracks[idx] = updated;
          await json(200, { success: true, data: updated });
          return;
        }
        if (method === 'DELETE') {
          tracks.splice(idx, 1);
          await route.fulfill({ status: 204 });
          return;
        }
      }
    }

    if (path.startsWith('/admin/')) {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      if (authenticatedUser.role !== 'ADMIN') {
        await json(403, {
          success: false,
          error: { code: 'FORBIDDEN', message: 'Admin role required' },
          requestId: 'req_e2e_403',
        });
        return;
      }
      const csrfHeader = request.headers()['x-csrf-token'];
      if (['POST', 'PATCH', 'PUT', 'DELETE'].includes(method) && !csrfHeader) {
        await json(403, {
          success: false,
          error: { code: 'CSRF_INVALID', message: 'Missing X-CSRF-Token' },
          requestId: 'req_e2e_403',
        });
        return;
      }

      if (method === 'GET' && path === '/admin/artists') {
        const statusParam = params.get('status');
        const q = (params.get('q') ?? '').trim().toLowerCase();
        const limit = Number(params.get('limit') ?? MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT);
        const offset = Number(params.get('offset') ?? 0);
        const mergedArtists = [
          ...creatorArtists,
          ...adminArtists.filter((a) => !creatorArtists.some((ca) => ca.id === a.id)),
        ];
        const mergedAlbums = [
          ...creatorAlbums,
          ...adminAlbums.filter((a) => !creatorAlbums.some((ca) => ca.id === a.id)),
        ];
        const summaries: AdminArtistSummaryDto[] = mergedArtists
          .map((artist) => ({
            ...artist,
            status: artist.status ?? 'PUBLISHED',
            albumCount: mergedAlbums.filter((album) => album.artistIds.includes(artist.id)).length,
            trackCount: tracks.filter((track) => track.artistIds.includes(artist.id)).length,
            ownerDisplayName:
              adminUsers.find((u) => u.id === artist.ownerUserId)?.displayName ?? null,
          }))
          .filter((artist) => (!statusParam ? true : artist.status === statusParam))
          .filter((artist) => (!q ? true : artist.name.toLowerCase().includes(q)));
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

      if (
        method === 'PATCH' &&
        path.startsWith('/admin/artists/') &&
        path.endsWith('/visibility')
      ) {
        const artistId = decodeURIComponent(
          path.slice('/admin/artists/'.length, -'/visibility'.length),
        );
        const parsed = AdminArtistVisibilitySchema.safeParse(request.postDataJSON());
        if (!parsed.success) {
          await json(400, {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Invalid status' },
            requestId: 'req_e2e_400',
          });
          return;
        }
        const inCreator = creatorArtists.findIndex((a) => a.id === artistId);
        const inAdmin = adminArtists.findIndex((a) => a.id === artistId);
        if (inCreator < 0 && inAdmin < 0) {
          await json(404, {
            success: false,
            error: { code: 'ARTIST_NOT_FOUND', message: 'Artist not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        if (inCreator >= 0) {
          creatorArtists[inCreator] = { ...creatorArtists[inCreator]!, status: parsed.data.status };
        }
        if (inAdmin >= 0) {
          adminArtists[inAdmin] = { ...adminArtists[inAdmin]!, status: parsed.data.status };
        }
        for (let i = 0; i < tracks.length; i += 1) {
          if (tracks[i]!.artistIds.includes(artistId)) {
            tracks[i] = { ...tracks[i]!, status: parsed.data.status };
          }
        }
        const updatedArtist = (inCreator >= 0 ? creatorArtists[inCreator] : adminArtists[inAdmin])!;
        const mergedAlbums = [
          ...creatorAlbums,
          ...adminAlbums.filter((a) => !creatorAlbums.some((ca) => ca.id === a.id)),
        ];
        const summary: AdminArtistSummaryDto = {
          ...updatedArtist,
          status: updatedArtist.status ?? 'PUBLISHED',
          albumCount: mergedAlbums.filter((album) => album.artistIds.includes(artistId)).length,
          trackCount: tracks.filter((track) => track.artistIds.includes(artistId)).length,
          ownerDisplayName:
            adminUsers.find((u) => u.id === updatedArtist.ownerUserId)?.displayName ?? null,
        };
        await json(200, { success: true, data: summary });
        return;
      }

      if (method === 'GET' && path.startsWith('/admin/artists/')) {
        const artistId = decodeURIComponent(path.slice('/admin/artists/'.length));
        const artist =
          creatorArtists.find((a) => a.id === artistId) ??
          adminArtists.find((a) => a.id === artistId);
        if (!artist) {
          await json(404, {
            success: false,
            error: { code: 'ARTIST_NOT_FOUND', message: 'Artist not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        const mergedAlbums = [
          ...creatorAlbums,
          ...adminAlbums.filter((a) => !creatorAlbums.some((ca) => ca.id === a.id)),
        ];
        const albums = mergedAlbums.filter((album) => album.artistIds.includes(artistId));
        const artistTracks = tracks.filter((track) => track.artistIds.includes(artistId));
        const detail: AdminArtistDetailDto = {
          artist: {
            ...artist,
            status: artist.status ?? 'PUBLISHED',
            albumCount: albums.length,
            trackCount: artistTracks.length,
            ownerDisplayName:
              adminUsers.find((u) => u.id === artist.ownerUserId)?.displayName ?? null,
          },
          albums,
          tracks: artistTracks,
        };
        await json(200, { success: true, data: detail });
        return;
      }

      if (method === 'DELETE' && path.startsWith('/admin/artists/')) {
        const artistId = decodeURIComponent(path.slice('/admin/artists/'.length));
        const inCreator = creatorArtists.findIndex((a) => a.id === artistId);
        const inAdmin = adminArtists.findIndex((a) => a.id === artistId);
        if (inCreator < 0 && inAdmin < 0) {
          await json(404, {
            success: false,
            error: { code: 'ARTIST_NOT_FOUND', message: 'Artist not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        if (inCreator >= 0) creatorArtists.splice(inCreator, 1);
        if (inAdmin >= 0) adminArtists.splice(inAdmin, 1);
        for (let i = creatorAlbums.length - 1; i >= 0; i -= 1) {
          if (creatorAlbums[i]!.artistIds.includes(artistId)) creatorAlbums.splice(i, 1);
        }
        for (let i = adminAlbums.length - 1; i >= 0; i -= 1) {
          if (adminAlbums[i]!.artistIds.includes(artistId)) adminAlbums.splice(i, 1);
        }
        for (let i = tracks.length - 1; i >= 0; i -= 1) {
          if (tracks[i]!.artistIds.includes(artistId)) tracks.splice(i, 1);
        }
        await route.fulfill({ status: 204 });
        return;
      }

      if (method === 'GET' && path === '/admin/albums') {
        const statusParam = params.get('status');
        const q = (params.get('q') ?? '').trim().toLowerCase();
        const limit = Number(params.get('limit') ?? MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT);
        const offset = Number(params.get('offset') ?? 0);
        const mergedAlbums = [
          ...creatorAlbums,
          ...adminAlbums.filter((a) => !creatorAlbums.some((ca) => ca.id === a.id)),
        ];
        const summaries: AdminAlbumSummaryDto[] = mergedAlbums
          .map((album) => ({
            ...album,
            status: album.status ?? 'PUBLISHED',
            totalTracks: tracks.filter((t) => t.albumId === album.id).length,
            ownerDisplayName:
              adminUsers.find((u) => u.id === album.ownerUserId)?.displayName ?? null,
          }))
          .filter((album) => (!statusParam ? true : album.status === statusParam))
          .filter((album) =>
            !q
              ? true
              : album.title.toLowerCase().includes(q) ||
                album.artistNames.some((n) => n.toLowerCase().includes(q)),
          );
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

      if (method === 'PATCH' && path.startsWith('/admin/albums/') && path.endsWith('/visibility')) {
        const albumId = decodeURIComponent(
          path.slice('/admin/albums/'.length, -'/visibility'.length),
        );
        const parsed = AdminAlbumVisibilitySchema.safeParse(request.postDataJSON());
        if (!parsed.success) {
          await json(400, {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Invalid status' },
            requestId: 'req_e2e_400',
          });
          return;
        }
        const inCreator = creatorAlbums.findIndex((a) => a.id === albumId);
        const inAdmin = adminAlbums.findIndex((a) => a.id === albumId);
        if (inCreator < 0 && inAdmin < 0) {
          await json(404, {
            success: false,
            error: { code: 'ALBUM_NOT_FOUND', message: 'Album not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        if (inCreator >= 0) {
          creatorAlbums[inCreator] = { ...creatorAlbums[inCreator]!, status: parsed.data.status };
        }
        if (inAdmin >= 0) {
          adminAlbums[inAdmin] = { ...adminAlbums[inAdmin]!, status: parsed.data.status };
        }
        for (let i = 0; i < tracks.length; i += 1) {
          if (tracks[i]!.albumId === albumId) {
            tracks[i] = { ...tracks[i]!, status: parsed.data.status };
          }
        }
        const updatedAlbum = (inCreator >= 0 ? creatorAlbums[inCreator] : adminAlbums[inAdmin])!;
        const summary: AdminAlbumSummaryDto = {
          ...updatedAlbum,
          status: updatedAlbum.status ?? 'PUBLISHED',
          totalTracks: tracks.filter((t) => t.albumId === albumId).length,
          ownerDisplayName:
            adminUsers.find((u) => u.id === updatedAlbum.ownerUserId)?.displayName ?? null,
        };
        await json(200, { success: true, data: summary });
        return;
      }

      if (method === 'GET' && path.startsWith('/admin/albums/')) {
        const albumId = decodeURIComponent(path.slice('/admin/albums/'.length));
        const album =
          creatorAlbums.find((a) => a.id === albumId) ?? adminAlbums.find((a) => a.id === albumId);
        if (!album) {
          await json(404, {
            success: false,
            error: { code: 'ALBUM_NOT_FOUND', message: 'Album not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        const albumTracks = tracks.filter((t) => t.albumId === albumId);
        const detail: AdminAlbumDetailDto = {
          album: {
            ...album,
            status: album.status ?? 'PUBLISHED',
            totalTracks: albumTracks.length,
            ownerDisplayName:
              adminUsers.find((u) => u.id === album.ownerUserId)?.displayName ?? null,
          },
          tracks: albumTracks,
        };
        await json(200, { success: true, data: detail });
        return;
      }

      if (method === 'DELETE' && path.startsWith('/admin/albums/')) {
        const albumId = decodeURIComponent(path.slice('/admin/albums/'.length));
        const inCreator = creatorAlbums.findIndex((a) => a.id === albumId);
        const inAdmin = adminAlbums.findIndex((a) => a.id === albumId);
        if (inCreator < 0 && inAdmin < 0) {
          await json(404, {
            success: false,
            error: { code: 'ALBUM_NOT_FOUND', message: 'Album not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        if (inCreator >= 0) creatorAlbums.splice(inCreator, 1);
        if (inAdmin >= 0) adminAlbums.splice(inAdmin, 1);
        for (let i = tracks.length - 1; i >= 0; i -= 1) {
          if (tracks[i]!.albumId === albumId) tracks.splice(i, 1);
        }
        await route.fulfill({ status: 204 });
        return;
      }

      if (method === 'GET' && path === '/admin/tracks') {
        const statusParam = params.get('status');
        const q = (params.get('q') ?? '').trim().toLowerCase();
        const limit = Number(params.get('limit') ?? MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT);
        const offset = Number(params.get('offset') ?? 0);
        const filtered: AdminTrackModerationDto[] = tracks
          .filter((t) => (!statusParam ? true : t.status === statusParam))
          .filter((t) =>
            !q
              ? true
              : t.title.toLowerCase().includes(q) ||
                (t.albumTitle ?? '').toLowerCase().includes(q) ||
                t.artistNames.some((n) => n.toLowerCase().includes(q)),
          )
          .map((t) => ({
            ...t,
            ownerDisplayName: t.artistNames[0] ?? 'Melofy Creator',
          }));
        const pageData = paginate(filtered, limit, offset);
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

      if (method === 'PATCH' && path.startsWith('/admin/tracks/') && path.endsWith('/visibility')) {
        const trackId = decodeURIComponent(
          path.slice('/admin/tracks/'.length, -'/visibility'.length),
        );
        const parsed = AdminTrackVisibilitySchema.safeParse(request.postDataJSON());
        if (!parsed.success) {
          await json(400, {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Invalid status' },
            requestId: 'req_e2e_400',
          });
          return;
        }
        const idx = tracks.findIndex((t) => t.id === trackId);
        if (idx < 0) {
          await json(404, {
            success: false,
            error: { code: 'TRACK_NOT_FOUND', message: 'Track not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        const updated = { ...tracks[idx]!, status: parsed.data.status };
        tracks[idx] = updated;
        await json(200, {
          success: true,
          data: {
            ...updated,
            ownerDisplayName: updated.artistNames[0] ?? 'Melofy Creator',
          },
        });
        return;
      }

      if (method === 'DELETE' && path.startsWith('/admin/tracks/')) {
        const trackId = decodeURIComponent(path.slice('/admin/tracks/'.length));
        const idx = tracks.findIndex((t) => t.id === trackId);
        if (idx < 0) {
          await json(404, {
            success: false,
            error: { code: 'TRACK_NOT_FOUND', message: 'Track not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        tracks.splice(idx, 1);
        await route.fulfill({ status: 204 });
        return;
      }

      if (method === 'GET' && path === '/admin/creator-requests') {
        const statusParam = params.get('status') ?? 'PENDING';
        const limit = Number(params.get('limit') ?? MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT);
        const offset = Number(params.get('offset') ?? 0);
        const filtered = adminCreatorRequests.filter((r) => r.status === statusParam);
        const pageData = paginate(filtered, limit, offset);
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
        const idx = adminCreatorRequests.findIndex((r) => r.id === reqId);
        if (idx < 0) {
          await json(404, {
            success: false,
            error: { code: 'CREATOR_REQUEST_NOT_FOUND', message: 'Request not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        const current = adminCreatorRequests[idx]!;
        if (current.status !== 'PENDING') {
          await json(409, {
            success: false,
            error: { code: 'CREATOR_REQUEST_RESOLVED', message: 'Request already reviewed' },
            requestId: 'req_e2e_409',
          });
          return;
        }
        const parsed = CreatorRequestReviewSchema.safeParse(request.postDataJSON() ?? {});
        const updated: CreatorRequestDto = {
          ...current,
          status: isApprove ? 'APPROVED' : 'REJECTED',
          reviewedBy: authenticatedUser.id,
          reviewNote: parsed.success ? (parsed.data.reviewNote ?? null) : null,
          updatedAt: new Date().toISOString(),
        };
        adminCreatorRequests[idx] = updated;
        if (isApprove) {
          const userIdx = adminUsers.findIndex((u) => u.id === current.userId);
          if (userIdx >= 0 && adminUsers[userIdx]!.role === 'USER') {
            adminUsers[userIdx] = { ...adminUsers[userIdx]!, role: 'CREATOR' };
          }
        }
        await json(200, { success: true, data: updated });
        return;
      }

      if (method === 'GET' && path === '/admin/users') {
        const limit = Number(params.get('limit') ?? MELOFY_LIMITS.PAGINATION_MAX_LIMIT);
        const offset = Number(params.get('offset') ?? 0);
        const pageData = paginate(adminUsers, limit, offset);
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

      if (method === 'GET' && path.startsWith('/admin/users/')) {
        const userId = decodeURIComponent(path.slice('/admin/users/'.length));
        const targetUser = adminUsers.find((u) => u.id === userId);
        if (!targetUser) {
          await json(404, {
            success: false,
            error: { code: 'USER_NOT_FOUND', message: 'User not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        const detail: AdminUserDetailDto = {
          user: targetUser,
          artists: [...creatorArtists, ...adminArtists].filter((a) => a.ownerUserId === userId),
          albums: [...creatorAlbums, ...adminAlbums].filter((a) => a.ownerUserId === userId),
          tracks: tracks.filter((t) => t.ownerUserId === userId),
          playlistCount: playlists.length,
          likedTrackCount: likedEntries.length,
          followingCount: followedArtistEntries.length,
          latestCreatorRequest: adminCreatorRequests.find((r) => r.userId === userId) ?? null,
        };
        await json(200, { success: true, data: detail });
        return;
      }

      if (method === 'PATCH' && path.startsWith('/admin/users/') && path.endsWith('/role')) {
        const userId = decodeURIComponent(path.slice('/admin/users/'.length, -'/role'.length));
        const parsed = AdminUserRolePatchSchema.safeParse(request.postDataJSON());
        if (!parsed.success) {
          await json(400, {
            success: false,
            error: { code: 'VALIDATION_ERROR', message: 'Invalid role' },
            requestId: 'req_e2e_400',
          });
          return;
        }
        if (userId === authenticatedUser.id && parsed.data.role !== 'ADMIN') {
          await json(409, {
            success: false,
            error: {
              code: 'ADMIN_SELF_DEMOTION_FORBIDDEN',
              message: 'Admins cannot demote their own account',
            },
            requestId: 'req_e2e_409',
          });
          return;
        }
        const idx = adminUsers.findIndex((u) => u.id === userId);
        if (idx < 0) {
          await json(404, {
            success: false,
            error: { code: 'USER_NOT_FOUND', message: 'User not found' },
            requestId: 'req_e2e_404',
          });
          return;
        }
        const updated = { ...adminUsers[idx]!, role: parsed.data.role };
        adminUsers[idx] = updated;
        await json(200, { success: true, data: updated });
        return;
      }
    }

    // Recommendations (A26): PUBLISHED tracks by plays minus the seed; first is co_listened.
    const recommend = (skip: string) =>
      tracks
        .filter((t) => t.status === 'PUBLISHED' && t.id !== skip)
        .sort((a, b) => b.playCount - a.playCount)
        .slice(0, Number(params.get('limit') ?? 10))
        .map((track, index) => ({
          track,
          reason: index === 0 ? 'co_listened' : 'popular',
          score: index === 0 ? 0.8 : 0,
        }));
    if (method === 'GET' && path.startsWith('/music/tracks/') && path.endsWith('/similar')) {
      const trackId = decodeURIComponent(path.slice('/music/tracks/'.length, -'/similar'.length));
      await json(200, { success: true, data: recommend(trackId) });
      return;
    }
    if (method === 'GET' && path === '/recommendations/for-you') {
      if (!authenticatedUser) {
        await json(401, {
          success: false,
          error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
          requestId: 'req_e2e_401',
        });
        return;
      }
      await json(200, { success: true, data: recommend('') });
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
    getTheme: () => theme,
    getCreatorRequestCalls: () => creatorRequestCalls,
    getDeleteUserCalls: () => deleteUserCalls,
    getCreatorUploadCalls: () => creatorUploadCalls,
  };
}
