import { DEMO_TRACKS } from '@melofy/shared';
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useEffect, useRef } from 'react';
import { Link, MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import {
  usePlayerActions,
  usePlayerDispatch,
  usePlayerProgress,
  usePlayerState,
  type PlayerActions,
} from '../src/features/player/index.js';
import { setMockApiEnabled } from '../src/shared/config/env.js';

const track1 = DEMO_TRACKS[0]!;
const track2 = DEMO_TRACKS[1]!;

function MetaSubscriber({
  onActionsReady,
  onRender,
}: {
  onActionsReady: (actions: PlayerActions) => void;
  onRender: () => void;
}) {
  const { activeTrack, isPlaying, volume, repeatMode } = usePlayerState();
  const actions = usePlayerActions();
  const dispatch = usePlayerDispatch();

  onRender();

  useEffect(() => {
    onActionsReady(actions);
  }, [actions, onActionsReady]);

  return (
    <div>
      <output data-testid="meta-track">{activeTrack?.title ?? 'none'}</output>
      <output data-testid="meta-playing">{String(isPlaying)}</output>
      <output data-testid="meta-volume">{String(volume)}</output>
      <output data-testid="meta-repeat">{repeatMode}</output>
      <button type="button" onClick={() => actions.playTrack(track1, [track1, track2])}>
        Play Demo Track
      </button>
      <button type="button" onClick={() => actions.cycleRepeat()}>
        Cycle Repeat
      </button>
      <button type="button" onClick={() => dispatch({ type: 'TICK', deltaMs: 1_500 })}>
        Simulate Tick
      </button>
      <Link to="/search">Go Search</Link>
      <Link to="/album/demo-album-001?source=demo">Go Album</Link>
    </div>
  );
}

function ProgressSubscriber() {
  const { positionMs, accumulatedPlayedMs } = usePlayerProgress();
  return (
    <div>
      <output data-testid="progress-pos">{positionMs}</output>
      <output data-testid="progress-acc">{accumulatedPlayedMs}</output>
    </div>
  );
}

describe('A10 PlayerProvider mounted outside routes & split contexts', () => {
  beforeEach(() => {
    setMockApiEnabled(true);
  });

  afterEach(() => {
    setMockApiEnabled(null);
  });

  it('preserves playback state across route transitions without audio elements and keeps dispatch stable', async () => {
    const user = userEvent.setup();
    const seenActions: PlayerActions[] = [];
    let metaRenderCount = 0;

    function TestHarness() {
      const actionsRef = useRef<PlayerActions | null>(null);
      return (
        <MemoryRouter initialEntries={['/']}>
          <AppProviders>
            <MetaSubscriber
              onRender={() => {
                metaRenderCount += 1;
              }}
              onActionsReady={(actions) => {
                actionsRef.current = actions;
                seenActions.push(actions);
              }}
            />
            <ProgressSubscriber />
            <AppRoutes />
          </AppProviders>
        </MemoryRouter>
      );
    }

    render(<TestHarness />);

    expect(document.querySelector('audio')).toBeNull();
    expect(screen.getByTestId('meta-track')).toHaveTextContent('none');

    await user.click(screen.getByRole('button', { name: 'Play Demo Track' }));
    await user.click(screen.getByRole('button', { name: 'Cycle Repeat' }));

    expect(screen.getByTestId('meta-track')).toHaveTextContent('Midnight Dreams');
    expect(screen.getByTestId('meta-playing')).toHaveTextContent('true');
    expect(screen.getByTestId('meta-repeat')).toHaveTextContent('all');

    const rendersBeforeTicks = metaRenderCount;

    // Dispatch high-frequency TICK twice -> ProgressSubscriber updates, MetaSubscriber does NOT re-render!
    await user.click(screen.getByRole('button', { name: 'Simulate Tick' }));
    await user.click(screen.getByRole('button', { name: 'Simulate Tick' }));
    const posAfterTicks = Number(screen.getByTestId('progress-pos').textContent);
    const accAfterTicks = Number(screen.getByTestId('progress-acc').textContent);
    expect(posAfterTicks).toBeGreaterThanOrEqual(3000);
    expect(accAfterTicks).toBe(posAfterTicks);
    expect(metaRenderCount).toBe(rendersBeforeTicks);

    // Navigate across multiple routes -> Player state survives intact
    await user.click(screen.getByRole('link', { name: 'Go Search' }));
    expect(await screen.findByRole('heading', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByTestId('meta-track')).toHaveTextContent('Midnight Dreams');
    expect(screen.getByTestId('meta-playing')).toHaveTextContent('true');
    expect(Number(screen.getByTestId('progress-pos').textContent)).toBeGreaterThanOrEqual(
      posAfterTicks,
    );

    await user.click(screen.getByRole('link', { name: 'Go Album' }));
    expect(await screen.findByRole('heading', { name: 'Velvet Nights' })).toBeInTheDocument();
    expect(screen.getByTestId('meta-track')).toHaveTextContent('Midnight Dreams');
    expect(screen.getByTestId('meta-repeat')).toHaveTextContent('all');

    // Actions reference never regenerated after initial mount
    expect(seenActions).toHaveLength(1);
    expect(document.querySelector('audio')).toBeNull();
  });

  it('throws clear errors when player hooks are called outside PlayerProvider', () => {
    function BrokenConsumer() {
      usePlayerState();
      return null;
    }

    expect(() => render(<BrokenConsumer />)).toThrow(
      'usePlayerState must be used within a PlayerProvider',
    );

    function BrokenProgressConsumer() {
      usePlayerProgress();
      return null;
    }
    expect(() => render(<BrokenProgressConsumer />)).toThrow(
      'usePlayerProgress must be used within a PlayerProvider',
    );

    function BrokenActionsConsumer() {
      usePlayerActions();
      return null;
    }
    expect(() => render(<BrokenActionsConsumer />)).toThrow(
      'usePlayerActions must be used within a PlayerProvider',
    );
  });

  it('ignores unused act wrapper warning gracefully during seek clamp checks', async () => {
    const user = userEvent.setup();

    function SeekTester() {
      const { actions } = { actions: usePlayerActions() };
      return (
        <div>
          <button type="button" onClick={() => actions.playTrack(track1)}>
            Start
          </button>
          <button type="button" onClick={() => actions.seek(999_999)}>
            Clamp Seek
          </button>
        </div>
      );
    }

    render(
      <MemoryRouter>
        <AppProviders>
          <SeekTester />
          <ProgressSubscriber />
        </AppProviders>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole('button', { name: 'Start' }));
    await act(async () => {
      await user.click(screen.getByRole('button', { name: 'Clamp Seek' }));
    });
    expect(screen.getByTestId('progress-pos')).toHaveTextContent(String(track1.durationMs));
  });
});
