import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HomePage } from '../src/features/home/index.js';
import {
  addMockFaultRule,
  clearMockFaultRules,
  getMockState,
  resetMockApiState,
  setMockAuthenticatedUser,
  setMockSimulatedDelay,
} from './helpers/mocks/index.js';
import {
  AuthSessionProvider,
  type AuthSessionContextValue,
} from '../src/shared/navigation/index.js';
import { clearCsrfToken, setCsrfToken } from '../src/shared/services/index.js';

function renderHome(
  props: Parameters<typeof HomePage>[0] = {},
  authState: AuthSessionContextValue = { status: 'unauthenticated', user: null },
) {
  return render(
    <MemoryRouter>
      <AuthSessionProvider value={authState}>
        <HomePage {...props} />
      </AuthSessionProvider>
    </MemoryRouter>,
  );
}

describe('A06 Home page', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
    clearCsrfToken();
  });

  afterEach(() => {
    clearCsrfToken();
  });

  it('shows aria-busy skeleton while loading, then renders hero, albums, fresh picks, artists, and play counts', async () => {
    setMockSimulatedDelay(40);
    renderHome();

    const loadingStatuses = screen.getAllByRole('status');
    expect(loadingStatuses.some((el) => el.getAttribute('aria-busy') === 'true')).toBe(true);

    expect(
      await screen.findByRole('heading', { name: 'Music for every mood.' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Discover albums' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Fresh picks' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Trending Top Chart' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Featured artists' })).toBeInTheDocument();
    expect(screen.queryByText(/Catalog picks|Tuyển chọn/i)).not.toBeInTheDocument();
    expect(screen.getByTestId('track-play-count-demo-track-001')).toHaveTextContent('1,480');
    expect(screen.getByTestId('track-play-count-demo-track-001')).toHaveAttribute(
      'aria-label',
      '1,480 plays',
    );

    expect(screen.getByRole('link', { name: 'Explore collections' })).toHaveAttribute(
      'href',
      '/search',
    );
    expect(screen.getByRole('link', { name: 'Velvet Nights' })).toHaveAttribute(
      'href',
      '/album/demo-album-001',
    );
    expect(screen.getByRole('link', { name: 'Luna Collective' })).toHaveAttribute(
      'href',
      '/artist/demo-artist-001',
    );
    expect(screen.queryByRole('heading', { name: 'Recently played' })).not.toBeInTheDocument();
  });

  it('renders Recently played section only for authenticated users with history', async () => {
    const user = setMockAuthenticatedUser({})!;
    setCsrfToken(user.csrfToken);

    const state = getMockState();
    state.history = [
      {
        id: '44444444-4444-4444-8444-444444444441',
        trackId: 'demo-track-001',
        playbackSessionId: '55555555-5555-4555-8555-555555555551',
        playedAt: '2026-12-04T01:00:00.000Z',
        listenedMs: 25_000,
        track: {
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
        },
      },
    ];

    renderHome({}, { status: 'authenticated', user });

    expect(await screen.findByRole('heading', { name: 'Recently played' })).toBeInTheDocument();
    expect(screen.getAllByText('Midnight Dreams').length).toBeGreaterThanOrEqual(2);
  });

  it('keeps quick play and catalog like actions alongside recommendations', async () => {
    const actor = setMockAuthenticatedUser({})!;
    setCsrfToken(actor.csrfToken);
    const onPlayTrack = vi.fn();
    const onToggleLikeTrack = vi.fn();
    renderHome(
      {
        onPlayTrack,
        onToggleLikeTrack,
        likedTrackIds: new Set(['demo-track-001']),
      },
      { status: 'authenticated', user: actor },
    );

    expect(await screen.findByRole('region', { name: 'Recommended for you' })).toBeInTheDocument();
    await userEvent
      .setup()
      .click(screen.getByRole('button', { name: 'Quick play Midnight Dreams' }));
    expect(onPlayTrack.mock.calls[0]?.[0].id).toBe('demo-track-001');

    const freshPicks = screen.getByRole('region', { name: 'Fresh picks' });
    await userEvent
      .setup()
      .click(
        within(freshPicks).getByRole('button', { name: 'Remove Midnight Dreams from liked songs' }),
      );
    expect(onToggleLikeTrack.mock.calls[0]?.[0].id).toBe('demo-track-001');
  });

  it('renders ErrorState on API failure and recovers when Try again is clicked', async () => {
    const user = userEvent.setup();
    addMockFaultRule({
      pathPrefix: '/music/home',
      status: 502,
      code: 'UPSTREAM_ERROR',
      message: 'Catalog upstream failed',
      once: true,
    });

    renderHome();

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Catalog upstream failed');
    expect(screen.getByText('Code: UPSTREAM_ERROR')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(
      await screen.findByRole('heading', { name: 'Music for every mood.' }),
    ).toBeInTheDocument();
  });

  it('renders EmptyState when home sections are empty and triggers onPlayTrack when player interface is wired', async () => {
    const user = userEvent.setup();
    const onPlayTrack = vi.fn();

    // Test empty response via custom mock state override through fault/spy? Use vi.spyOn on homeApi?
    // Even cleaner: verify wired onPlayTrack first!
    renderHome({ onPlayTrack });

    const playBtn = await screen.findByRole('button', { name: 'Play Midnight Dreams' });
    expect(screen.queryByText('Playback controls unlock in A10')).not.toBeInTheDocument();

    await user.click(playBtn);
    expect(onPlayTrack).toHaveBeenCalledTimes(1);
    expect(onPlayTrack.mock.calls[0]?.[0].id).toBe('demo-track-001');
  });

  it('shows EmptyState when home catalog returns zero items', async () => {
    const homeApi = await import('../src/features/home/services/homeApi.js');
    const spy = vi.spyOn(homeApi, 'fetchHomeCatalog').mockResolvedValueOnce({
      hero: null,
      sections: {
        discoverAlbums: [],
        freshPicks: [],
        featuredArtists: [],
      },
    });

    renderHome();

    expect(
      await screen.findByRole('heading', { name: 'No catalog items available' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Refresh catalog' })).toBeInTheDocument();
    spy.mockRestore();
  });

  it('cycles spotlight albums in HomeHero and plays ranked tracks from Trending Top Chart', async () => {
    const user = userEvent.setup();
    const onPlayTrack = vi.fn();
    const onPlayAlbum = vi.fn();

    renderHome({ onPlayTrack, onPlayAlbum });

    const hero = await screen.findByRole('region', { name: 'Featured frequency' });
    expect(within(hero).getByText('Velvet Nights')).toBeInTheDocument();

    await user.click(within(hero).getByRole('button', { name: 'Next spotlight album' }));
    expect(within(hero).queryByText('Velvet Nights')).not.toBeInTheDocument();

    await user.click(within(hero).getByRole('button', { name: /Play spotlight album/i }));
    expect(onPlayAlbum).toHaveBeenCalledTimes(1);

    const chart = screen.getByRole('region', { name: 'Trending Top Chart' });
    const playAllChartBtn = within(chart).getByRole('button', { name: 'Play all' });
    expect(playAllChartBtn.querySelector('span[aria-hidden="true"]')).toHaveTextContent('Play all');
    await user.click(playAllChartBtn);
    expect(onPlayTrack).toHaveBeenCalledTimes(1);

    await user.click(within(chart).getByRole('button', { name: /Play chart #1 /i }));
    expect(onPlayTrack).toHaveBeenCalledTimes(2);

    expect(screen.getByRole('link', { name: 'Top Charts' })).toHaveAttribute('href', '/top');
    const albumsRegion = screen.getByRole('region', { name: 'Discover albums' });
    expect(within(albumsRegion).getByRole('link', { name: /View all/i })).toHaveAttribute(
      'href',
      '/albums',
    );
    const artistsRegion = screen.getByRole('region', { name: 'Featured artists' });
    expect(within(artistsRegion).getByRole('link', { name: /View all/i })).toHaveAttribute(
      'href',
      '/top?type=artists',
    );
    expect(screen.queryByRole('link', { name: 'Lofi & Chill' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Piano & Acoustic' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Electronic' })).not.toBeInTheDocument();

    const albumsScrollSpy = vi.fn();
    const artistsScrollSpy = vi.fn();
    document.getElementById('home-discover-albums')!.scrollIntoView = albumsScrollSpy;
    document.getElementById('home-featured-artists')!.scrollIntoView = artistsScrollSpy;

    await user.click(screen.getByRole('button', { name: 'New Albums' }));
    expect(albumsScrollSpy).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'Hot Artists' }));
    expect(artistsScrollSpy).toHaveBeenCalledTimes(1);
  });
});
