import type { AlbumDto, ArtistDto, TrackDto } from '@melofy/shared';
import { act, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ArtistPage } from '../src/features/artist/index.js';
import { addMockFaultRule, clearMockFaultRules, resetMockApiState } from './helpers/mocks/index.js';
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

  return <output data-testid="artist-location">{`${location.pathname}${location.search}`}</output>;
}

function renderArtist(
  initialEntry: string = '/artist/demo-artist-001',
  onNavigateReady?: (nav: ReturnType<typeof useNavigate>) => void,
) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LocationTracker onNavigateReady={onNavigateReady} />
      <Routes>
        <Route path="/artist/:id" element={<ArtistPage />} />
        <Route path="/album/:id" element={<h1>Album Route Stub</h1>} />
        <Route path="/search" element={<h1>Search Route Stub</h1>} />
        <Route path="/" element={<h1>Home Route Stub</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('A08 Artist detail page', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('loads deep-linked artist detail, linked albums, album tracks, image fallback, and avoids deprecated top endpoint', async () => {
    const user = userEvent.setup();
    const apiGetSpy = vi.spyOn(api, 'get');
    const apiPaginatedSpy = vi.spyOn(api, 'getPaginated');

    renderArtist('/artist/demo-artist-001');

    expect(screen.getByRole('status', { name: 'Loading artist' })).toHaveAttribute(
      'aria-busy',
      'true',
    );

    expect(await screen.findByRole('heading', { name: 'Luna Collective' })).toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /Explore albums|Xem album/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('link', { name: /Explore albums|Xem album/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Velvet Nights' })).toHaveAttribute(
      'href',
      '/album/demo-album-001',
    );
    expect(screen.getByRole('link', { name: 'Silver Horizon' })).toHaveAttribute(
      'href',
      '/album/demo-album-005',
    );
    expect(await screen.findByText('Midnight Dreams')).toBeInTheDocument();
    expect(screen.getByText('Silver Rain')).toBeInTheDocument();
    expect(screen.getByTestId('track-play-count-demo-track-001')).toHaveTextContent(/^1,480$/);

    // Image onError switches cleanly to original placeholder cover
    const artistCover = screen.getByRole('img', {
      name: 'Luna Collective cover',
    }) as HTMLImageElement;
    fireEvent.error(artistCover);
    expect(artistCover.getAttribute('src')).toBe('/assets/covers/melofy-placeholder.svg');

    // Assert deprecated /top or /top-tracks artist endpoint was never called
    const calledUrls = [
      ...apiGetSpy.mock.calls.map((c) => c[0]),
      ...apiPaginatedSpy.mock.calls.map((c) => c[0]),
    ];
    expect(calledUrls.some((url) => url.includes('top'))).toBe(false);

    // Navigate to an album
    await user.click(screen.getByRole('link', { name: 'Velvet Nights' }));
    expect(screen.getByRole('heading', { name: 'Album Route Stub' })).toBeInTheDocument();
    expect(screen.getByTestId('artist-location')).toHaveTextContent('/album/demo-album-001');
  });

  it('aborts in-flight requests when artist ID changes and blocks stale responses', async () => {
    let navRef: ReturnType<typeof useNavigate> | undefined;
    const signals: Array<{ aborted: boolean }> = [];
    const artistResolvers: Array<(value: ArtistDto) => void> = [];

    vi.spyOn(api, 'get').mockImplementation((_url, config) => {
      if (config?.signal) {
        signals.push(config.signal);
      }
      return new Promise((resolve) => {
        artistResolvers.push(resolve as (value: ArtistDto) => void);
      }) as ReturnType<typeof api.get>;
    });

    vi.spyOn(api, 'getPaginated').mockResolvedValue({
      items: [],
      pagination: { limit: 20, offset: 0, hasMore: false },
    });

    renderArtist('/artist/demo-artist-001', (nav) => {
      navRef = nav;
    });

    expect(signals).toHaveLength(1);
    expect(signals[0]?.aborted).toBe(false);

    await act(async () => {
      navRef?.('/artist/demo-artist-002');
    });

    expect(signals).toHaveLength(2);
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);

    // Resolve second artist first
    await act(async () => {
      artistResolvers[1]?.({
        id: 'demo-artist-002',
        name: 'Nova Sound',
        coverUrl: '/assets/covers/melofy-02.svg',
        ownerUserId: null,
      });
    });

    expect(await screen.findByRole('heading', { name: 'Nova Sound' })).toBeInTheDocument();

    // Now resolve stale first artist -> must NOT overwrite Nova Sound
    await act(async () => {
      artistResolvers[0]?.({
        id: 'demo-artist-001',
        name: 'Stale Luna Collective',
        coverUrl: '/assets/covers/melofy-01.svg',
        ownerUserId: null,
      });
    });

    expect(screen.getByRole('heading', { name: 'Nova Sound' })).toBeInTheDocument();
    expect(
      screen.queryByRole('heading', { name: 'Stale Luna Collective' }),
    ).not.toBeInTheDocument();
  });

  it('handles 404 missing artist and transient upstream failure with retry recovery', async () => {
    const user = userEvent.setup();

    const firstRender = renderArtist('/artist/missing-artist-id');
    expect(await screen.findByRole('heading', { name: 'Artist not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore catalog' })).toHaveAttribute(
      'href',
      '/search',
    );
    firstRender.unmount();

    addMockFaultRule({
      method: 'GET',
      pathPrefix: '/music/artists/demo-artist-002',
      status: 502,
      code: 'UPSTREAM_ERROR',
      message: 'Artist service temporarily unavailable',
      once: true,
    });

    renderArtist('/artist/demo-artist-002');
    expect(
      await screen.findByRole('heading', { name: 'Unable to load artist' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Code: UPSTREAM_ERROR')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Nova Sound' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Soft Echoes' })).toBeInTheDocument();
  });

  it('renders empty album state and supports paginated album loading with deduplicated append', async () => {
    const user = userEvent.setup();

    const artistStub: ArtistDto = {
      id: 'demo-artist-099',
      name: 'Silent Horizon',
      coverUrl: null,
      ownerUserId: null,
    };

    const getSpy = vi.spyOn(api, 'get').mockResolvedValue(artistStub);
    const paginatedSpy = vi.spyOn(api, 'getPaginated').mockResolvedValueOnce({
      items: [],
      pagination: { limit: 20, offset: 0, hasMore: false },
    });

    const emptyView = renderArtist('/artist/demo-artist-099');
    expect(await screen.findByRole('heading', { name: 'Silent Horizon' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'No albums available' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Tracks from albums' })).not.toBeInTheDocument();
    expect(
      (screen.getByRole('img', { name: 'Silent Horizon cover' }) as HTMLImageElement).getAttribute(
        'src',
      ),
    ).toBe('/assets/covers/melofy-placeholder.svg');
    emptyView.unmount();

    // Paginated albums flow (Page 1 -> Load more -> Page 2 + tracks)
    const album1: AlbumDto = {
      id: 'demo-album-001',
      title: 'Velvet Nights',
      artistIds: ['demo-artist-001'],
      artistNames: ['Luna Collective'],
      coverUrl: '/assets/covers/melofy-01.svg',
      releaseDate: '2026-03-15',
      totalTracks: 6,
      ownerUserId: null,
    };
    const album2: AlbumDto = {
      id: 'demo-album-005',
      title: 'Silver Horizon',
      artistIds: ['demo-artist-001'],
      artistNames: ['Luna Collective'],
      coverUrl: '/assets/covers/melofy-05.svg',
      releaseDate: '2025-11-12',
      totalTracks: 3,
      ownerUserId: null,
    };
    const track1: TrackDto = {
      id: 'demo-track-001',
      title: 'Midnight Dreams',
      artistIds: ['demo-artist-001'],
      artistNames: ['Luna Collective'],
      albumId: 'demo-album-001',
      albumTitle: 'Velvet Nights',
      trackNumber: 1,
      durationMs: 222_000,
      audioUrl: '/api/v1/media/seed/demo-track-001.mp3',
      coverUrl: '/assets/covers/melofy-01.svg',
      playCount: 1480,
      status: 'PUBLISHED',
      ownerUserId: null,
      createdAt: '2026-12-04T00:00:00.000Z',
    };
    const track2: TrackDto = {
      id: 'demo-track-017',
      title: 'Silver Rain',
      artistIds: ['demo-artist-001'],
      artistNames: ['Luna Collective'],
      albumId: 'demo-album-005',
      albumTitle: 'Silver Horizon',
      trackNumber: 1,
      durationMs: 215_000,
      audioUrl: '/api/v1/media/seed/demo-track-017.mp3',
      coverUrl: '/assets/covers/melofy-05.svg',
      playCount: 830,
      status: 'PUBLISHED',
      ownerUserId: null,
      createdAt: '2026-12-04T00:00:00.000Z',
    };

    getSpy.mockResolvedValue({
      id: 'demo-artist-001',
      name: 'Luna Collective',
      coverUrl: '/assets/covers/melofy-01.svg',
      ownerUserId: null,
    });

    let albumRequestCount = 0;
    paginatedSpy.mockImplementation(async (url) => {
      if (url.endsWith('/albums')) {
        albumRequestCount += 1;
        if (albumRequestCount === 1) {
          return {
            items: [album1],
            pagination: { limit: 1, offset: 0, hasMore: true },
          } as PaginatedResult<unknown>;
        }
        return {
          items: [album1, album2], // includes duplicate album1 to confirm deduplication
          pagination: { limit: 1, offset: 1, hasMore: false },
        } as PaginatedResult<unknown>;
      }
      if (url.includes('demo-album-001')) {
        return {
          items: [track1],
          pagination: { limit: 50, offset: 0, hasMore: false },
        } as PaginatedResult<unknown>;
      }
      return {
        items: [track2],
        pagination: { limit: 50, offset: 0, hasMore: false },
      } as PaginatedResult<unknown>;
    });

    renderArtist('/artist/demo-artist-001');
    expect(await screen.findByRole('link', { name: 'Velvet Nights' })).toBeInTheDocument();
    expect(screen.getByText('1+ albums')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Load more albums' }));
    expect(await screen.findByRole('link', { name: 'Silver Horizon' })).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Velvet Nights' })).toHaveLength(1);
    expect(screen.getByText('2 albums')).toBeInTheDocument();
    expect(await screen.findByText('Silver Rain')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more albums' })).not.toBeInTheDocument();
  });
});
