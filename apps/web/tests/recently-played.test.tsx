import type { PlaybackHistoryItemDto } from '@melofy/shared';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RecentlyPlayedPage, groupHistoryByDate } from '../src/features/history/index.js';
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

function makeHistoryItem(
  idSuffix: string,
  trackIndex: number,
  playedAt: string,
): PlaybackHistoryItemDto {
  const track = getMockState().tracks[trackIndex]!;
  return {
    id: `44444444-4444-4444-8444-${idSuffix.padStart(12, '0')}`,
    trackId: track.id,
    playbackSessionId: `55555555-5555-4555-8555-${idSuffix.padStart(12, '0')}`,
    playedAt,
    listenedMs: 15_000,
    track,
  };
}

function renderRecentPage(props: Parameters<typeof RecentlyPlayedPage>[0] = {}) {
  return render(
    <MemoryRouter initialEntries={['/recently-played']}>
      <MelofyToaster />
      <Routes>
        <Route path="/recently-played" element={<RecentlyPlayedPage {...props} />} />
        <Route path="/" element={<h1>Home Stub</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('A19 Recently Played', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
    const user = setMockAuthenticatedUser({
      csrfToken: 'csrf_recent_test_token',
    });
    setCsrfToken(user?.csrfToken ?? null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearCsrfToken();
    clearMockFaultRules();
    resetMockApiState();
  });

  it('groups playback history entries by Today, Yesterday, and formatted older dates', () => {
    const referenceNow = new Date('2026-12-09T12:00:00');
    const items = [
      makeHistoryItem('1', 0, new Date('2026-12-09T09:15:00').toISOString()),
      makeHistoryItem('2', 1, new Date('2026-12-08T18:30:00').toISOString()),
      makeHistoryItem('3', 2, new Date('2026-12-04T14:00:00').toISOString()),
    ];

    const groups = groupHistoryByDate(items, referenceNow);
    expect(groups.map((g) => g.label)).toEqual(['Today', 'Yesterday', 'Dec 4, 2026']);
    expect(groups[0]?.items).toHaveLength(1);
    expect(groups[1]?.items).toHaveLength(1);
    expect(groups[2]?.items).toHaveLength(1);
  });

  it('renders grouped history with play counts, paginates, plays from history, and clears via ConfirmDialog', async () => {
    const user = userEvent.setup();
    const adapterSpy = vi.fn(contractMockAdapter);
    apiClient.defaults.adapter = adapterSpy;
    const onPlayTrack = vi.fn();

    const fixedNow = new Date('2026-12-09T12:00:00');
    getMockState().history = [
      makeHistoryItem('1', 0, new Date('2026-12-09T10:00:00').toISOString()),
      makeHistoryItem('2', 1, new Date('2026-12-08T20:00:00').toISOString()),
      makeHistoryItem('3', 2, new Date('2026-12-01T15:00:00').toISOString()),
    ];

    renderRecentPage({ pageSize: 2, now: fixedNow, onPlayTrack });

    expect(await screen.findByRole('heading', { name: 'Today' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Yesterday' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Dec 1, 2026' })).not.toBeInTheDocument();
    expect(screen.getByTestId('track-play-count-demo-track-001')).toHaveTextContent('1,480 plays');

    await user.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByRole('heading', { name: 'Dec 1, 2026' })).toBeInTheDocument();

    const firstTrack = getMockState().tracks[0]!;
    await user.click(screen.getByRole('button', { name: `Play ${firstTrack.title}` }));
    expect(onPlayTrack).toHaveBeenCalledWith(firstTrack, expect.any(Array));

    await user.click(screen.getByRole('button', { name: 'Clear history' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Clear listening history' });
    await user.click(within(dialog).getByRole('button', { name: 'Clear history' }));

    expect(
      await screen.findByRole('heading', { name: 'No listening history yet' }),
    ).toBeInTheDocument();

    const deleteCall = adapterSpy.mock.calls.find(
      ([cfg]) => (cfg.method ?? '').toUpperCase() === 'DELETE' && cfg.url === '/history',
    );
    expect(deleteCall).toBeDefined();
    expect(AxiosHeaders.from(deleteCall?.[0].headers).get('X-CSRF-Token')).toBe(
      'csrf_recent_test_token',
    );
  });

  it('shows loading skeleton while fetching and recovers from error retry to empty state', async () => {
    const user = userEvent.setup();

    let resolveGet!: (val: {
      items: PlaybackHistoryItemDto[];
      pagination: { limit: number; offset: number; hasMore: boolean };
    }) => void;
    const realGet = api.getPaginated.bind(api);
    const spy = vi.spyOn(api, 'getPaginated').mockImplementation((url, config) => {
      if (url === '/history') {
        return new Promise((resolve) => {
          resolveGet = resolve as typeof resolveGet;
        }) as ReturnType<typeof api.getPaginated>;
      }
      return realGet(url, config);
    });

    renderRecentPage();
    expect(screen.getByRole('status', { name: 'Loading recently played' })).toHaveAttribute(
      'aria-busy',
      'true',
    );

    spy.mockRestore();
    resolveGet({ items: [], pagination: { limit: 20, offset: 0, hasMore: false } });
    expect(
      await screen.findByRole('heading', { name: 'No listening history yet' }),
    ).toBeInTheDocument();

    cleanup();
    addMockFaultRule({
      method: 'GET',
      pathPrefix: '/history',
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'History service unavailable',
      once: true,
    });

    renderRecentPage();
    expect(
      await screen.findByRole('heading', { name: 'Unable to load playback history' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(
      await screen.findByRole('heading', { name: 'No listening history yet' }),
    ).toBeInTheDocument();
  });
});
