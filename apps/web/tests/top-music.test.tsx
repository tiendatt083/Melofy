import type { TopTrackItemDto } from '@melofy/shared';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { TopMusicPage } from '../src/features/top-music/index.js';
import { api, type PaginatedResult } from '../src/shared/services/index.js';
import {
  addMockFaultRule,
  clearMockFaultRules,
  getMockState,
  resetMockApiState,
} from './helpers/mocks/index.js';

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="top-location">{`${location.pathname}${location.search}`}</output>;
}

function renderTopPage(initialEntry = '/top', props: Parameters<typeof TopMusicPage>[0] = {}) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <LocationProbe />
      <Routes>
        <Route path="/top" element={<TopMusicPage {...props} />} />
        <Route path="/artist/:id" element={<h1>Artist Target Stub</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('A20 Top Tracks & Top Artists public real charts', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearMockFaultRules();
    resetMockApiState();
  });

  it('allows Guest access, displays rank badges and real playCount, wires Play & Add to queue, and omits Spotify/sample disclaimers', async () => {
    const user = userEvent.setup();
    const onPlayAll = vi.fn();
    const onPlayTrack = vi.fn();
    const onAddToQueue = vi.fn();

    renderTopPage('/top', { pageSize: 4, onPlayAll, onPlayTrack, onAddToQueue });

    expect(screen.getByRole('heading', { name: 'Top Music' })).toBeInTheDocument();
    expect(await screen.findByText('#1')).toBeInTheDocument();
    const chartSection = screen.getByRole('region', { name: 'Top tracks chart' });
    expect(within(chartSection).queryByText('01')).not.toBeInTheDocument();
    expect(within(chartSection).getByText('#')).toBeInTheDocument();
    expect(within(chartSection).getByText('Track')).toBeInTheDocument();
    expect(within(chartSection).getByText('Album')).toBeInTheDocument();
    expect(within(chartSection).getByText('Plays')).toBeInTheDocument();
    expect(within(chartSection).getByText('Time')).toBeInTheDocument();
    expect(within(chartSection).getByText('Actions')).toBeInTheDocument();
    expect(screen.getByTestId('track-play-count-demo-track-001')).toHaveTextContent(/^1,480$/);
    expect(
      screen.queryByText(/sample only|illustrative rankings|spotify/i),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Play top tracks' }));
    expect(onPlayAll).toHaveBeenCalledTimes(1);
    expect(onPlayAll.mock.calls[0]?.[0]).toHaveLength(4);

    await user.click(screen.getByRole('button', { name: 'Play Midnight Dreams' }));
    expect(onPlayTrack).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole('button', { name: 'More actions for Midnight Dreams' }));
    await user.click(screen.getByRole('menuitem', { name: 'Add to queue' }));
    expect(onAddToQueue).toHaveBeenCalledWith(expect.objectContaining({ id: 'demo-track-001' }));

    await user.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('#5')).toBeInTheDocument();
  });

  it('syncs Top Tracks / Top Artists tabs and time range with URL search params', async () => {
    const user = userEvent.setup();

    renderTopPage('/top?type=tracks&range=medium_term');
    expect(await screen.findByText('#1')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Chart time range/i }));
    await user.click(screen.getByRole('menuitem', { name: 'All time' }));
    expect(screen.getByTestId('top-location')).toHaveTextContent(
      '/top?type=tracks&range=long_term',
    );

    await user.click(screen.getByRole('tab', { name: 'Top Artists' }));
    expect(screen.getByTestId('top-location')).toHaveTextContent(
      '/top?type=artists&range=long_term',
    );

    expect(await screen.findByRole('link', { name: 'Luna Collective' })).toBeInTheDocument();
    expect(screen.getByTestId('top-artist-plays-demo-artist-001')).toHaveTextContent('plays');
  });

  it('cancels in-flight request with AbortController when switching time ranges rapidly', async () => {
    const user = userEvent.setup();
    const signals: Array<{ aborted: boolean }> = [];
    const realGetPaginated = api.getPaginated.bind(api);

    let resolveFirst!: (val: PaginatedResult<TopTrackItemDto>) => void;
    vi.spyOn(api, 'getPaginated').mockImplementation((url, config) => {
      if (url === '/music/top/tracks' && config?.signal) {
        signals.push(config.signal as AbortSignal);
        if (signals.length === 1) {
          return new Promise((resolve) => {
            resolveFirst = resolve as typeof resolveFirst;
          }) as ReturnType<typeof api.getPaginated>;
        }
      }
      return realGetPaginated(url, config);
    });

    renderTopPage('/top?type=tracks&range=medium_term');

    await waitFor(() => {
      expect(signals).toHaveLength(1);
    });
    expect(signals[0]?.aborted).toBe(false);

    await user.click(screen.getByRole('button', { name: /Chart time range/i }));
    await user.click(screen.getByRole('menuitem', { name: '7 days' }));

    await waitFor(() => {
      expect(signals[0]?.aborted).toBe(true);
    });

    // Resolve stale aborted call — UI must remain on latest 7-days result without stale overwrite
    resolveFirst({
      items: [],
      pagination: { limit: 20, offset: 0, hasMore: false },
    });

    expect(await screen.findByText('#1')).toBeInTheDocument();
  });

  it('renders error retry and empty state cleanly and wires connected /top route', async () => {
    const user = userEvent.setup();

    addMockFaultRule({
      method: 'GET',
      pathPrefix: '/music/top/tracks',
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Chart aggregation offline',
      once: true,
    });

    renderTopPage('/top');
    expect(
      await screen.findByRole('heading', { name: 'Unable to load Top charts' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('#1')).toBeInTheDocument();

    cleanup();
    getMockState().tracks = [];
    renderTopPage('/top');
    expect(
      await screen.findByRole('heading', { name: 'No chart rankings yet' }),
    ).toBeInTheDocument();

    cleanup();
    resetMockApiState();
    render(
      <MemoryRouter initialEntries={['/top']}>
        <AppProviders>
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );
    expect(await screen.findByRole('heading', { name: 'Top Music' })).toBeInTheDocument();
    expect(
      within(screen.getByRole('complementary', { name: 'Primary sidebar' })).getByText('Guest'),
    ).toBeInTheDocument();
  });
});
