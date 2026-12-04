import type { AlbumDto, TrackDto } from '@melofy/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AlbumPage } from '../src/features/album/index.js';
import { addMockFaultRule, clearMockFaultRules, resetMockApiState } from '../src/mocks/index.js';
import { setMockApiEnabled } from '../src/shared/config/env.js';
import { api, type PaginatedResult } from '../src/shared/services/index.js';

function LocationTracker({
  onNavigateReady,
}: {
  onNavigateReady?: (nav: ReturnType<typeof useNavigate>) => void;
}) {
  const location = useLocation();
  const navigate = useNavigate();

  useEffect(() => {
    onNavigateReady?.(navigate);
  }, [navigate, onNavigateReady]);

  return <output data-testid="album-location">{`${location.pathname}${location.search}`}</output>;
}

function renderAlbum(
  initialEntry: string = '/album/demo-album-001?source=demo',
  props: Parameters<typeof AlbumPage>[0] = {},
  onNavigateReady?: (nav: ReturnType<typeof useNavigate>) => void,
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LocationTracker onNavigateReady={onNavigateReady} />
      <Routes>
        <Route path="/album/:id" element={<AlbumPage {...props} />} />
        <Route path="/artist/:id" element={<h1>Artist Route Stub</h1>} />
        <Route path="/search" element={<h1>Search Route Stub</h1>} />
        <Route path="/" element={<h1>Home Route Stub</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('A09 Album detail page', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
    setMockApiEnabled(true);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    setMockApiEnabled(null);
  });

  it('loads deep-linked demo album metadata, artist link, complete duration, track list, and cover fallback', async () => {
    const user = userEvent.setup();
    renderAlbum('/album/demo-album-001?source=demo');

    expect(screen.getByRole('status', { name: 'Loading album' })).toHaveAttribute(
      'aria-busy',
      'true',
    );

    expect(await screen.findByRole('heading', { name: 'Velvet Nights' })).toBeInTheDocument();
    expect(screen.getByText(/Demo Album · 2026/)).toBeInTheDocument();
    expect(screen.getAllByText('6 tracks')).toHaveLength(2);
    expect(screen.getByText('22 min')).toBeInTheDocument();
    expect(screen.getByText('Playback controls unlock in A10')).toBeInTheDocument();
    expect(screen.getByText('Midnight Dreams')).toBeInTheDocument();
    expect(screen.getByText('Velvet Outro')).toBeInTheDocument();

    const coverImg = screen.getByRole('img', { name: 'Velvet Nights cover' }) as HTMLImageElement;
    fireEvent.error(coverImg);
    expect(coverImg.getAttribute('src')).toBe('/assets/covers/melofy-placeholder.svg');

    const artistLink = screen.getByRole('link', { name: 'Luna Collective' });
    expect(artistLink).toHaveAttribute('href', '/artist/demo-artist-001?source=demo');
    await user.click(artistLink);
    expect(screen.getByRole('heading', { name: 'Artist Route Stub' })).toBeInTheDocument();
  });

  it('omits missing metadata, hides total duration until all pages load, and supports paginated track append', async () => {
    const user = userEvent.setup();

    const incompleteAlbum: AlbumDto = {
      id: 'demo-album-paged',
      source: 'demo',
      title: 'Paged Horizon',
      artistIds: ['demo-artist-001'],
      artistNames: ['Luna Collective'],
      coverUrl: null,
      releaseDate: null,
      totalTracks: null,
      externalUrl: null,
    };

    const track1: TrackDto = {
      id: 'track-p1',
      source: 'demo',
      title: 'Track One',
      artistIds: ['demo-artist-001'],
      artistNames: ['Luna Collective'],
      albumId: 'demo-album-paged',
      albumTitle: 'Paged Horizon',
      durationMs: 200_000,
      coverUrl: null,
      externalUrl: null,
    };
    const track2: TrackDto = {
      id: 'track-p2',
      source: 'demo',
      title: 'Track Two',
      artistIds: ['demo-artist-001'],
      artistNames: ['Luna Collective'],
      albumId: 'demo-album-paged',
      albumTitle: 'Paged Horizon',
      durationMs: 200_000,
      coverUrl: null,
      externalUrl: null,
    };
    const track3: TrackDto = {
      id: 'track-p3',
      source: 'demo',
      title: 'Track Three',
      artistIds: ['demo-artist-001'],
      artistNames: ['Luna Collective'],
      albumId: 'demo-album-paged',
      albumTitle: 'Paged Horizon',
      durationMs: 200_000,
      coverUrl: null,
      externalUrl: null,
    };

    vi.spyOn(api, 'get').mockResolvedValue(incompleteAlbum);
    const paginatedSpy = vi
      .spyOn(api, 'getPaginated')
      .mockResolvedValueOnce({
        items: [track1, track2],
        pagination: { limit: 2, offset: 0, hasMore: true },
      })
      .mockRejectedValueOnce(new Error('Pagination failure'))
      .mockResolvedValueOnce({
        items: [track2, track3], // includes duplicate track2 to assert deduplication
        pagination: { limit: 2, offset: 2, hasMore: false },
      });

    renderAlbum('/album/demo-album-paged?source=demo');
    expect(await screen.findByRole('heading', { name: 'Paged Horizon' })).toBeInTheDocument();

    // No invented release year or premature total duration while hasMore: true
    expect(screen.getByText('Demo Album')).toBeInTheDocument();
    expect(screen.queryByText(/\bmin\b|\bsec\b/)).not.toBeInTheDocument();
    expect(screen.getAllByText('2+ tracks').length).toBeGreaterThanOrEqual(1);
    expect(
      (screen.getByRole('img', { name: 'Paged Horizon cover' }) as HTMLImageElement).getAttribute(
        'src',
      ),
    ).toBe('/assets/covers/melofy-placeholder.svg');

    // Load more failure preserves existing tracks and shows inline retry
    await user.click(screen.getByRole('button', { name: 'Load more tracks' }));
    expect(await screen.findByText('Unable to load more tracks')).toBeInTheDocument();
    expect(screen.getByText('Track One')).toBeInTheDocument();

    // Retry succeeds -> appends Track Three -> complete duration (600s = 10 min) now appears
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Track Three')).toBeInTheDocument();
    expect(screen.getByText('10 min')).toBeInTheDocument();
    expect(screen.getAllByText('3 tracks').length).toBeGreaterThanOrEqual(1);
    expect(screen.queryByRole('button', { name: 'Load more tracks' })).not.toBeInTheDocument();
    expect(paginatedSpy).toHaveBeenCalledTimes(3);
  });

  it('wires demo-only play/like/add callbacks and keeps spotify metadata external-only', async () => {
    const user = userEvent.setup();
    const onPlayAlbum = vi.fn();
    const onPlayTrack = vi.fn();
    const onToggleLikeTrack = vi.fn();
    const onAddTrackToPlaylist = vi.fn();
    const onAddAlbumToPlaylist = vi.fn();

    const demoView = renderAlbum('/album/demo-album-001?source=demo', {
      onPlayAlbum,
      onPlayTrack,
      onToggleLikeTrack,
      likedTrackIds: new Set(['demo-track-001']),
      onAddTrackToPlaylist,
      onAddAlbumToPlaylist,
    });

    await user.click(await screen.findByRole('button', { name: 'Play demo' }));
    expect(onPlayAlbum).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Add to playlist' }));
    expect(onAddAlbumToPlaylist).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Play Midnight Dreams' }));
    expect(onPlayTrack).toHaveBeenCalledTimes(1);

    await user.click(
      screen.getByRole('button', { name: 'Remove Midnight Dreams from liked songs' }),
    );
    expect(onToggleLikeTrack).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'More actions for Midnight Dreams' }));
    await user.click(screen.getByRole('menuitem', { name: 'Add to playlist' }));
    expect(onAddTrackToPlaylist).toHaveBeenCalledTimes(1);
    demoView.unmount();

    // Spotify album: strictly external only, even if demo callbacks are passed
    const spotifyAlbum: AlbumDto = {
      id: 'sp-album-1',
      source: 'spotify',
      title: 'Spotify Release',
      artistIds: ['sp-artist-1'],
      artistNames: ['Spotify Artist'],
      coverUrl: '/assets/covers/melofy-02.svg',
      releaseDate: '2026-05-01',
      totalTracks: 1,
      externalUrl: 'https://open.spotify.com/album/sp-album-1',
    };
    const spotifyTrack: TrackDto = {
      id: 'sp-track-1',
      source: 'spotify',
      title: 'Spotify External Track',
      artistIds: ['sp-artist-1'],
      artistNames: ['Spotify Artist'],
      albumId: 'sp-album-1',
      albumTitle: 'Spotify Release',
      durationMs: 180_000,
      coverUrl: '/assets/covers/melofy-02.svg',
      externalUrl: 'https://open.spotify.com/track/sp-track-1',
    };

    vi.spyOn(api, 'get').mockResolvedValue(spotifyAlbum);
    vi.spyOn(api, 'getPaginated').mockResolvedValue({
      items: [spotifyTrack],
      pagination: { limit: 20, offset: 0, hasMore: false },
    } as PaginatedResult<unknown>);

    renderAlbum('/album/sp-album-1?source=spotify', {
      onPlayAlbum,
      onPlayTrack,
      onToggleLikeTrack,
      onAddTrackToPlaylist,
      onAddAlbumToPlaylist,
    });

    expect(await screen.findByRole('heading', { name: 'Spotify Release' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Open in Spotify' })).toHaveAttribute(
      'href',
      'https://open.spotify.com/album/sp-album-1',
    );
    expect(screen.getByText('External metadata only')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Play demo' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Add to playlist' })).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Play Spotify External Track' }),
    ).not.toBeInTheDocument();
  });

  it('handles 404 missing album, ID-change cancellation, and 502 error retry recovery', async () => {
    const user = userEvent.setup();

    const notFoundView = renderAlbum('/album/missing-album-404?source=demo');
    expect(await screen.findByRole('heading', { name: 'Album not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore catalog' })).toHaveAttribute(
      'href',
      '/search',
    );
    notFoundView.unmount();

    addMockFaultRule({
      method: 'GET',
      pathPrefix: '/music/albums/demo-album-002',
      status: 502,
      code: 'UPSTREAM_ERROR',
      message: 'Album service error',
      once: true,
    });

    renderAlbum('/album/demo-album-002?source=demo');
    expect(
      await screen.findByRole('heading', { name: 'Unable to load album' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Soft Echoes' })).toBeInTheDocument();

    // Verify ID change aborts previous request
    let navRef: ReturnType<typeof useNavigate> | undefined;
    const signals: Array<{ aborted: boolean }> = [];
    vi.spyOn(api, 'get').mockImplementation((_url, config) => {
      if (config?.signal) {
        signals.push(config.signal);
      }
      return new Promise(() => {}) as ReturnType<typeof api.get>;
    });
    vi.spyOn(api, 'getPaginated').mockImplementation(
      () => new Promise(() => {}) as ReturnType<typeof api.getPaginated>,
    );

    renderAlbum('/album/demo-album-001?source=demo', {}, (nav) => {
      navRef = nav;
    });
    expect(signals).toHaveLength(1);
    expect(signals[0]?.aborted).toBe(false);

    await act(async () => {
      navRef?.('/album/demo-album-002?source=demo');
    });
    expect(signals).toHaveLength(2);
    expect(signals[0]?.aborted).toBe(true);
  });
});
