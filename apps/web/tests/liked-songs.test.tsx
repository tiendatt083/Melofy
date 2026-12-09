import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { LikedSongsPage } from '../src/features/library/index.js';
import { MelofyToaster } from '../src/shared/components/index.js';
import { api, apiClient, clearCsrfToken, setCsrfToken } from '../src/shared/services/index.js';
import {
  addMockFaultRule,
  clearMockFaultRules,
  contractMockAdapter,
  getMockState,
  resetMockApiState,
  setMockAuthenticatedUser,
} from './helpers/mocks/index.js';

function renderConnected(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );
}

describe('A18 Liked Songs & reusable heart toggle', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
    clearCsrfToken();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearCsrfToken();
    clearMockFaultRules();
    resetMockApiState();
  });

  it('redirects Guest clicking heart icon to /login with safe returnTo and performs no mutation', async () => {
    const user = userEvent.setup();
    const adapterSpy = vi.fn(contractMockAdapter);
    apiClient.defaults.adapter = adapterSpy;

    renderConnected('/album/demo-album-001');

    const likeBtn = await screen.findByRole('button', { name: 'Like Midnight Dreams' });
    await user.click(likeBtn);

    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
    expect(adapterSpy.mock.calls.some(([cfg]) => cfg.url?.includes('/library/liked/tracks/'))).toBe(
      false,
    );
  });

  it('toggles like optimistically with PUT/DELETE + CSRF and rolls back cleanly on server failure', async () => {
    const user = userEvent.setup();
    const authUser = setMockAuthenticatedUser({
      csrfToken: 'csrf_liked_test_token',
    });
    setCsrfToken(authUser?.csrfToken ?? null);

    const adapterSpy = vi.fn(contractMockAdapter);
    apiClient.defaults.adapter = adapterSpy;

    renderConnected('/album/demo-album-001');

    const likeBtn = await screen.findByRole('button', { name: 'Like Midnight Dreams' });
    expect(likeBtn).toHaveAttribute('aria-pressed', 'false');

    await user.click(likeBtn);

    const unlikeBtn = await screen.findByRole('button', {
      name: 'Remove Midnight Dreams from liked songs',
    });
    expect(unlikeBtn).toHaveAttribute('aria-pressed', 'true');

    const putCall = adapterSpy.mock.calls.find(
      ([cfg]) =>
        (cfg.method ?? '').toUpperCase() === 'PUT' &&
        cfg.url === '/library/liked/tracks/demo-track-001',
    );
    expect(putCall).toBeDefined();
    expect(AxiosHeaders.from(putCall?.[0].headers).get('X-CSRF-Token')).toBe(
      'csrf_liked_test_token',
    );

    // Inject failure on DELETE -> optimistic unlike rolls back to liked state
    addMockFaultRule({
      method: 'DELETE',
      pathPrefix: '/library/liked/tracks/demo-track-001',
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Temporary storage error',
      once: true,
    });

    await user.click(unlikeBtn);

    await waitFor(() => {
      expect(
        screen.getByRole('button', { name: 'Remove Midnight Dreams from liked songs' }),
      ).toHaveAttribute('aria-pressed', 'true');
    });

    // Next DELETE succeeds cleanly
    await user.click(
      screen.getByRole('button', { name: 'Remove Midnight Dreams from liked songs' }),
    );
    expect(await screen.findByRole('button', { name: 'Like Midnight Dreams' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );
  });

  it('renders /liked loading skeleton, pagination with Load more, Play all, playCount, and inline unlike', async () => {
    const user = userEvent.setup();
    const authUser = setMockAuthenticatedUser({
      csrfToken: 'csrf_liked_page_token',
    });
    setCsrfToken(authUser?.csrfToken ?? null);

    const onPlayAll = vi.fn();
    getMockState().liked = getMockState()
      .tracks.slice(0, 3)
      .map((track, idx) => ({
        id: `88888888-8888-4888-8888-00000000000${idx + 1}`,
        likedAt: '2026-12-06T00:00:00.000Z',
        track,
      }));

    render(
      <MemoryRouter initialEntries={['/liked']}>
        <MelofyToaster />
        <Routes>
          <Route path="/liked" element={<LikedSongsPage pageSize={2} onPlayAll={onPlayAll} />} />
          <Route path="/search" element={<h1>Search Stub</h1>} />
        </Routes>
      </MemoryRouter>,
    );

    expect(screen.getByRole('heading', { name: 'Liked Songs' })).toBeInTheDocument();
    expect(await screen.findByText('Midnight Dreams')).toBeInTheDocument();
    expect(screen.getByText('Quiet Signals')).toBeInTheDocument();
    expect(screen.queryByText('Violet Dusk')).not.toBeInTheDocument();
    expect(screen.getByTestId('track-play-count-demo-track-001')).toHaveTextContent('1,480 plays');

    await user.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByText('Violet Dusk')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Play all' }));
    expect(onPlayAll).toHaveBeenCalledTimes(1);
    expect(onPlayAll.mock.calls[0]?.[0]).toHaveLength(3);

    await user.click(screen.getByRole('button', { name: 'Remove Quiet Signals from liked songs' }));
    await waitFor(() => {
      expect(screen.queryByText('Quiet Signals')).not.toBeInTheDocument();
    });
  });

  it('renders loading skeleton while pending and clean empty state CTA when user has no liked songs', async () => {
    const authUser = setMockAuthenticatedUser({
      csrfToken: 'csrf_liked_empty_token',
    });
    setCsrfToken(authUser?.csrfToken ?? null);

    const spy = vi
      .spyOn(api, 'getPaginated')
      .mockImplementation(
        () => new Promise(() => undefined) as ReturnType<typeof api.getPaginated>,
      );

    const { unmount } = render(
      <MemoryRouter initialEntries={['/liked']}>
        <LikedSongsPage />
      </MemoryRouter>,
    );
    expect(screen.getByRole('status', { name: 'Loading liked songs' })).toHaveAttribute(
      'aria-busy',
      'true',
    );
    unmount();
    spy.mockRestore();

    getMockState().liked = [];
    render(
      <MemoryRouter initialEntries={['/liked']}>
        <LikedSongsPage />
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'No liked songs yet' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Explore catalog' })).toHaveAttribute(
      'href',
      '/search',
    );
  });
});
