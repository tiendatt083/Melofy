import type { SearchResponseDto } from '@melofy/shared';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect } from 'react';
import { MemoryRouter, Route, Routes, useLocation, useNavigate } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SearchPage } from '../src/features/search/index.js';
import {
  addMockFaultRule,
  clearMockFaultRules,
  resetMockApiState,
  setMockAuthenticatedUser,
} from './helpers/mocks/index.js';
import {
  AuthSessionProvider,
  type AuthSessionContextValue,
} from '../src/shared/navigation/index.js';
import { addSearchHistory } from '../src/features/search/index.js';
import { api } from '../src/shared/services/index.js';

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

  return <output data-testid="location-display">{`${location.pathname}${location.search}`}</output>;
}

function renderSearch(
  initialEntries: string[] = ['/search'],
  props: Parameters<typeof SearchPage>[0] = {},
  onNavigateReady?: (nav: ReturnType<typeof useNavigate>) => void,
  authState: AuthSessionContextValue = { status: 'unauthenticated', user: null },
) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <AuthSessionProvider value={authState}>
        <LocationTracker onNavigateReady={onNavigateReady} />
        <Routes>
          <Route path="/search" element={<SearchPage {...props} />} />
        </Routes>
      </AuthSessionProvider>
    </MemoryRouter>,
  );
}

describe('A07 Search page and debounce', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('enforces >= 2 trimmed chars and 400ms debounce with fake timers (no early calls)', async () => {
    vi.useFakeTimers();
    const apiGetSpy = vi.spyOn(api, 'get');

    renderSearch(['/search']);
    const searchInput = screen.getByRole('searchbox', { name: 'Search catalog query' });

    // Single trimmed char (" m ") never calls API
    fireEvent.change(searchInput, { target: { value: ' m ' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(1000);
    });
    expect(apiGetSpy).not.toHaveBeenCalled();
    expect(screen.getByText('Enter at least 2 characters to search.')).toBeInTheDocument();

    // Valid query debounces for exact 400ms
    fireEvent.change(searchInput, { target: { value: 'midnight' } });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(399);
    });
    expect(apiGetSpy).not.toHaveBeenCalled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(1);
    });
    expect(apiGetSpy).toHaveBeenCalledTimes(1);
    expect(apiGetSpy).toHaveBeenCalledWith(
      '/music/search',
      expect.objectContaining({
        params: expect.objectContaining({
          q: 'midnight',
          type: 'all',
          limit: 10,
          offset: 0,
        }),
      }),
    );

    // Flush the 0ms timer inside contractMockAdapter before restoring real timers
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10);
    });
    vi.useRealTimers();
    expect(await screen.findByText('Midnight Dreams')).toBeInTheDocument();
    expect(screen.getByTestId('track-play-count-demo-track-001')).toHaveTextContent(/^1,480$/);
    expect(screen.getByTestId('location-display')).toHaveTextContent('/search?q=midnight');
  });

  it('aborts previous in-flight search and prevents stale responses from overwriting latest results', async () => {
    const signals: Array<{ aborted: boolean }> = [];
    const resolvers: Array<(value: SearchResponseDto) => void> = [];

    vi.spyOn(api, 'get').mockImplementation((_url, config) => {
      if (config?.signal) {
        signals.push(config.signal);
      }
      return new Promise((resolve) => {
        resolvers.push(resolve as (value: SearchResponseDto) => void);
      }) as ReturnType<typeof api.get>;
    });

    renderSearch(['/search?q=luna']);
    expect(signals).toHaveLength(1);
    expect(signals[0]?.aborted).toBe(false);

    const searchInput = screen.getByRole('searchbox', { name: 'Search catalog query' });
    fireEvent.change(searchInput, { target: { value: 'ocean' } });
    fireEvent.submit(searchInput.closest('form')!);

    expect(signals).toHaveLength(2);
    expect(signals[0]?.aborted).toBe(true);
    expect(signals[1]?.aborted).toBe(false);

    // Resolve latest request first
    await act(async () => {
      resolvers[1]?.({
        query: 'ocean',
        type: 'all',
        tracks: {
          items: [
            {
              id: 'demo-track-011',
              title: 'Ocean Lights',
              artistIds: ['demo-artist-003'],
              artistNames: ['The Waves'],
              albumId: 'demo-album-003',
              albumTitle: 'Daydream',
              trackNumber: 1,
              durationMs: 208_000,
              audioUrl: '/api/v1/media/seed/demo-track-011.mp3',
              coverUrl: '/assets/covers/melofy-03.svg',
              playCount: 1190,
              status: 'PUBLISHED',
              ownerUserId: null,
              createdAt: '2026-12-04T00:00:00.000Z',
            },
          ],
          limit: 10,
          offset: 0,
          hasMore: false,
        },
      });
    });

    expect(await screen.findByText('Ocean Lights')).toBeInTheDocument();

    // Now resolve stale first response -> must be ignored
    await act(async () => {
      resolvers[0]?.({
        query: 'luna',
        type: 'all',
        tracks: {
          items: [
            {
              id: 'demo-track-001',
              title: 'Stale Luna Track',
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
          ],
          limit: 10,
          offset: 0,
          hasMore: false,
        },
      });
    });

    expect(screen.getByText('Ocean Lights')).toBeInTheDocument();
    expect(screen.queryByText('Stale Luna Track')).not.toBeInTheDocument();
  });

  it('supports keyboard tab switching, URL sync, browser back/forward, and clear', async () => {
    const user = userEvent.setup();
    let routerNavigate: ReturnType<typeof useNavigate> | undefined;

    renderSearch(['/search?q=luna'], {}, (nav) => {
      routerNavigate = nav;
    });

    expect(await screen.findByRole('link', { name: 'Velvet Nights' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Artists' })).toBeInTheDocument();

    // Keyboard navigate tabs: All -> Tracks -> Artists
    const allTab = screen.getByRole('tab', { name: 'All' });
    allTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Tracks' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('location-display')).toHaveTextContent('/search?q=luna&type=track');

    await user.keyboard('{ArrowRight}');
    expect(screen.getByRole('tab', { name: 'Artists' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByTestId('location-display')).toHaveTextContent('/search?q=luna&type=artist');
    expect(await screen.findByRole('link', { name: 'Luna Collective' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Tracks' })).not.toBeInTheDocument();

    // Simulate browser Back (-1) -> returns to /search?q=luna&type=track
    await act(async () => {
      await routerNavigate?.(-1);
    });
    expect(screen.getByTestId('location-display')).toHaveTextContent('/search?q=luna&type=track');
    expect(screen.getByRole('tab', { name: 'Tracks' })).toHaveAttribute('aria-selected', 'true');
    expect(await screen.findByText('Midnight Dreams')).toBeInTheDocument();

    // Clear with Clear button resets query & URL
    await user.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(screen.getByRole('searchbox', { name: 'Search catalog query' })).toHaveValue('');
    expect(screen.getByText('Discover music')).toBeInTheDocument();
    expect(screen.getByTestId('location-display')).toHaveTextContent('/search?type=track');
  });

  it('appends per-group pagination results and preserves existing items if load-more fails', async () => {
    const user = userEvent.setup();
    renderSearch(['/search?q=ve']);

    // Page 1 returns 10 tracks with hasMore: true
    expect(await screen.findByText('Midnight Dreams')).toBeInTheDocument();
    expect(screen.getByText('10+ results')).toBeInTheDocument();

    // First Load more hits injected 502 once -> page 1 tracks stay visible + group retry shown
    addMockFaultRule({
      method: 'GET',
      pathPrefix: '/music/search',
      status: 502,
      code: 'UPSTREAM_ERROR',
      message: 'Temporary pagination glitch',
      once: true,
    });

    await user.click(screen.getByRole('button', { name: 'Load more tracks' }));
    expect(await screen.findByText('Unable to load more tracks')).toBeInTheDocument();
    expect(screen.getByText('Midnight Dreams')).toBeInTheDocument();

    // Retry loads page 2 and appends tracks cleanly
    const retryButtons = screen.getAllByRole('button', { name: 'Try again' });
    await user.click(retryButtons[0]!);

    // "ve" matches 18 tracks across Velvet Nights (6) + The Waves (6) + Silver Horizon (3) + Velvet Static (3)
    const tracksRegion = screen.getByRole('region', { name: 'Tracks' });
    expect(await within(tracksRegion).findByText('Glass Harbor')).toBeInTheDocument();
    expect(within(tracksRegion).getByText('Saltwater Tape')).toBeInTheDocument();
    expect(within(tracksRegion).getByText('18 results')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more tracks' })).not.toBeInTheDocument();
  });

  it('handles 429 rate-limit with retryAfter, empty results, max-length validation, and offline state', async () => {
    const user = userEvent.setup();

    // 1. 429 with retryAfter + retry recovery
    addMockFaultRule({
      method: 'GET',
      pathPrefix: '/music/search',
      status: 429,
      code: 'RATE_LIMITED',
      message: 'Slow down search rate.',
      retryAfter: 15,
      once: true,
    });

    renderSearch(['/search?q=midnight']);
    expect(await screen.findByText('Too many search requests')).toBeInTheDocument();
    expect(screen.getByText(/Please wait 15s before trying again\./)).toBeInTheDocument();
    expect(screen.getByText('Code: RATE_LIMITED')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('Midnight Dreams')).toBeInTheDocument();

    // 2. Empty search result
    const searchInput = screen.getByRole('searchbox', { name: 'Search catalog query' });
    fireEvent.change(searchInput, { target: { value: 'zzzznonexistent' } });
    fireEvent.submit(searchInput.closest('form')!);
    expect(await screen.findByText('No results for "zzzznonexistent"')).toBeInTheDocument();

    // 3. Max length > 100 validation blocks API
    fireEvent.change(searchInput, { target: { value: 'a'.repeat(101) } });
    expect(screen.getByText('Search query must be 100 characters or fewer.')).toBeInTheDocument();

    // 4. Offline state shows clear alert without firing network requests
    const onlineSpy = vi.spyOn(window.navigator, 'onLine', 'get').mockReturnValue(false);
    act(() => {
      window.dispatchEvent(new Event('offline'));
    });

    fireEvent.change(searchInput, { target: { value: 'luna' } });
    fireEvent.submit(searchInput.closest('form')!);
    expect(await screen.findByText('You appear to be offline')).toBeInTheDocument();

    onlineSpy.mockReturnValue(true);
    act(() => {
      window.dispatchEvent(new Event('online'));
    });
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('link', { name: 'Luna Collective' })).toBeInTheDocument();
  });

  it('shows compact recent search chips and taste-based recommendations for signed-in listeners', async () => {
    const user = userEvent.setup();
    const onPlayTrack = vi.fn();
    const actor = setMockAuthenticatedUser({
      id: 'user-taste-1',
      displayName: 'Taste Listener',
      role: 'USER',
    })!;
    addSearchHistory(actor.id, 'piano');

    renderSearch(['/search'], { onPlayTrack }, undefined, {
      status: 'authenticated',
      user: actor,
    });

    const historyRegion = screen.getByRole('region', { name: 'Recent searches' });
    expect(within(historyRegion).getByRole('button', { name: 'piano' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Recommended for your taste' })).toBeInTheDocument();
    expect(await screen.findByText('Midnight Dreams')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Play Midnight Dreams' }));
    expect(onPlayTrack).toHaveBeenCalledTimes(1);

    await user.click(within(historyRegion).getByRole('button', { name: 'Clear' }));
    expect(screen.queryByRole('region', { name: 'Recent searches' })).not.toBeInTheDocument();
  });
});
