import { DEMO_TRACKS, type RecommendedTrackItemDto, type TrackDto } from '@melofy/shared';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { HomePage } from '../src/features/home/index.js';
import { QueuePage } from '../src/features/queue/index.js';
import {
  AuthSessionProvider,
  type AuthSessionContextValue,
} from '../src/shared/navigation/index.js';
import { clearCsrfToken, setCsrfToken } from '../src/shared/services/index.js';
import {
  addMockFaultRule,
  getMockState,
  resetMockApiState,
  setMockAuthenticatedUser,
} from './helpers/mocks/index.js';

const byPlays = [...DEMO_TRACKS]
  .filter((track) => track.status === 'PUBLISHED')
  .sort((a, b) => b.playCount - a.playCount);
const [top1, top2] = byPlays as [TrackDto, TrackDto, ...TrackDto[]];

function renderHome(
  authState: AuthSessionContextValue,
  onPlayTrack?: (track: TrackDto, queue?: readonly TrackDto[]) => void,
) {
  return render(
    <MemoryRouter>
      <AuthSessionProvider value={authState}>
        <HomePage onPlayTrack={onPlayTrack} />
      </AuthSessionProvider>
    </MemoryRouter>,
  );
}

function signedIn(): AuthSessionContextValue {
  const user = setMockAuthenticatedUser({})!;
  setCsrfToken(user.csrfToken);
  return { status: 'authenticated', user };
}

function renderQueue(tracks: readonly TrackDto[]) {
  const queue = tracks.map((track, idx) => ({ queueId: `${track.id}::${idx + 1}`, track }));
  return render(
    <MemoryRouter>
      <AppProviders
        initialPlayerState={{
          queue,
          canonicalOrder: queue,
          activeQueueId: queue[0]!.queueId,
          activeIndex: 0,
          durationMs: queue[0]!.track.durationMs,
          isPlaying: false,
          playbackSessionId: '00000000-0000-4000-8000-000000000001',
        }}
      >
        <QueuePage />
      </AppProviders>
    </MemoryRouter>,
  );
}

const item = (
  track: TrackDto,
  reason: RecommendedTrackItemDto['reason'],
  score = 0,
): RecommendedTrackItemDto => ({ track, reason, score });

describe('A26 Home "Recommended for you"', () => {
  beforeEach(() => {
    resetMockApiState();
    clearCsrfToken();
  });

  it('is not rendered for a Guest', async () => {
    renderHome({ status: 'unauthenticated', user: null });
    expect(await screen.findByRole('heading', { name: 'Fresh picks' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Recommended for you' })).not.toBeInTheDocument();
  });

  it('shows items with visible reason labels and plays within the recommended list', async () => {
    const onPlayTrack = vi.fn();
    renderHome(signedIn(), onPlayTrack);

    const section = await screen.findByRole('region', { name: 'Recommended for you' });
    expect(await within(section).findByText('Listeners also played')).toBeInTheDocument();
    expect(within(section).getByText('#')).toBeInTheDocument();
    expect(within(section).getByText('Track')).toBeInTheDocument();
    expect(within(section).getByText('Album')).toBeInTheDocument();
    expect(within(section).getByText('Plays')).toBeInTheDocument();
    expect(within(section).getByText('Time')).toBeInTheDocument();
    expect(within(section).getAllByText('Popular on Melofy').length).toBeGreaterThan(0);
    expect(within(section).queryByText(/%/)).not.toBeInTheDocument();

    await userEvent
      .setup()
      .click(within(section).getByRole('button', { name: `Play ${top1.title}` }));
    expect(onPlayTrack).toHaveBeenCalledTimes(1);
    const [played, queue] = onPlayTrack.mock.calls[0] as [TrackDto, TrackDto[]];
    expect(played.id).toBe(top1.id);
    expect(queue.map((t) => t.id)).toContain(top2.id);
  });

  it('labels all four reasons in plain text', async () => {
    getMockState().recommendations = [
      item(top1, 'co_listened', 0.7),
      item(top2, 'same_album'),
      item(byPlays[2]!, 'same_artist'),
      item(byPlays[3]!, 'popular'),
    ];
    renderHome(signedIn());
    const section = await screen.findByRole('region', { name: 'Recommended for you' });
    for (const label of [
      'Listeners also played',
      'From the same album',
      'More from this artist',
      'Popular on Melofy',
    ]) {
      expect(await within(section).findByText(label)).toBeInTheDocument();
    }
  });

  it('shows an inline error whose retry refetches', async () => {
    addMockFaultRule({
      method: 'GET',
      pathPrefix: '/recommendations/for-you',
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Recommendations unavailable',
      once: true,
    });
    renderHome(signedIn());

    const alert = await screen.findByRole('alert');
    expect(within(alert).getByText('Recommendations unavailable')).toBeInTheDocument();
    await userEvent.setup().click(within(alert).getByRole('button', { name: 'Try again' }));

    const section = await screen.findByRole('region', { name: 'Recommended for you' });
    expect(await within(section).findByText('Listeners also played')).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('hides the section when the list is empty', async () => {
    getMockState().recommendations = [];
    renderHome(signedIn());
    expect(await screen.findByRole('heading', { name: 'Fresh picks' })).toBeInTheDocument();
    // Let the recommendations request settle.
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole('heading', { name: 'Recommended for you' })).not.toBeInTheDocument();
  });

  it('hides the section silently on 401 (expired session)', async () => {
    renderHome({
      status: 'authenticated',
      user: setMockAuthenticatedUser({}),
    });
    setMockAuthenticatedUser(null);
    expect(await screen.findByRole('heading', { name: 'Fresh picks' })).toBeInTheDocument();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(screen.queryByRole('heading', { name: 'Recommended for you' })).not.toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('A26 Queue "Similar tracks"', () => {
  beforeEach(() => {
    resetMockApiState();
  });

  it('lists tracks similar to the current one and refetches when the track changes', async () => {
    const user = userEvent.setup();
    renderQueue([top1, top2]);

    let section = await screen.findByRole('region', { name: 'Similar tracks' });
    expect(within(section).queryByText(top1.title)).not.toBeInTheDocument();
    expect(await within(section).findByText(top2.title)).toBeInTheDocument();

    const upNext = screen.getByRole('region', { name: 'Up next' });
    await user.click(
      within(upNext).getByRole('button', { name: new RegExp(`Play ${top2.title}`) }),
    );

    section = await screen.findByRole('region', { name: 'Similar tracks' });
    expect(await within(section).findByText(top1.title)).toBeInTheDocument();
    expect(within(section).queryByText(top2.title)).not.toBeInTheDocument();
  });

  it('adds a similar track to the end of the queue and plays one on demand', async () => {
    const user = userEvent.setup();
    renderQueue([top1, top2]);
    const third = byPlays[2]!;

    const section = await screen.findByRole('region', { name: 'Similar tracks' });
    await within(section).findByText(third.title);
    expect(screen.getByText('1 track')).toBeInTheDocument();

    await user.click(within(section).getByRole('button', { name: `Add ${third.title} to queue` }));
    expect(screen.getByText('2 tracks')).toBeInTheDocument();

    await user.click(within(section).getByRole('button', { name: `Play ${third.title}` }));
    const nowPlaying = screen.getByRole('region', { name: 'Now playing' });
    expect(await within(nowPlaying).findByText(third.title)).toBeInTheDocument();
  });

  it('is not rendered when nothing is playing', () => {
    render(
      <MemoryRouter>
        <AppProviders>
          <QueuePage />
        </AppProviders>
      </MemoryRouter>,
    );
    expect(screen.queryByRole('region', { name: 'Similar tracks' })).not.toBeInTheDocument();
  });
});
