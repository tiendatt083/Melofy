import { DEMO_TRACKS, type AuthMeDto, type MusicSource } from '@melofy/shared';
import { act, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import {
  HISTORY_RETRY_DELAY_MS,
  usePlayerActions,
  usePlayerProgress,
  usePlayerState,
} from '../src/features/player/index.js';
import {
  addMockFaultRule,
  clearMockFaultRules,
  getMockState,
  resetMockApiState,
  setMockAuthenticatedUser,
} from '../src/mocks/index.js';
import { setMockApiEnabled } from '../src/shared/config/env.js';
import type { AuthSessionContextValue } from '../src/shared/navigation/AuthGuard.js';
import { api, clearCsrfToken, setCsrfToken } from '../src/shared/services/index.js';

const track1 = DEMO_TRACKS[0]!; // 222_000ms
const shortTrack = DEMO_TRACKS.find((t) => t.id === 'demo-track-028')!; // 8_000ms (< 10s)

const AUTHENTICATED_USER: AuthMeDto = {
  id: '550e8400-e29b-41d4-a716-446655440000',
  displayName: 'Melofy Demo User',
  avatarUrl: null,
  providers: ['GOOGLE'],
  connected: { google: true, spotify: false },
  preferences: { theme: 'SYSTEM' },
  csrfToken: 'csrf_mock_session_token',
  lastAuthenticatedAt: '2026-12-04T00:00:00.000Z',
  reauthRequiredForDelete: false,
};

function PlayerProbe() {
  const { activeTrack, isPlaying, playbackSessionId, repeatMode } = usePlayerState();
  const { positionMs, accumulatedPlayedMs } = usePlayerProgress();
  const actions = usePlayerActions();

  return (
    <div>
      <output data-testid="probe-track">{activeTrack?.id ?? 'none'}</output>
      <output data-testid="probe-playing">{String(isPlaying)}</output>
      <output data-testid="probe-pos">{positionMs}</output>
      <output data-testid="probe-acc">{accumulatedPlayedMs}</output>
      <output data-testid="probe-session">{playbackSessionId ?? 'none'}</output>
      <output data-testid="probe-repeat">{repeatMode}</output>
      <button type="button" onClick={() => actions.playTrack(track1, [track1, shortTrack])}>
        Play Long
      </button>
      <button type="button" onClick={() => actions.playTrack(shortTrack, [shortTrack, track1])}>
        Play Short
      </button>
      <button type="button" onClick={() => actions.pause()}>
        Pause
      </button>
      <button type="button" onClick={() => actions.play()}>
        Resume
      </button>
      <button type="button" onClick={() => actions.seek(60_000)}>
        Seek 60s
      </button>
      <button type="button" onClick={() => actions.setRepeatMode('one')}>
        Repeat One
      </button>
    </div>
  );
}

function renderPlayerRuntime(
  options: {
    authState?: AuthSessionContextValue;
    playerSource?: MusicSource;
    strict?: boolean;
  } = {},
) {
  const tree = (
    <MemoryRouter>
      <AppProviders
        authState={options.authState ?? { status: 'unauthenticated', user: null }}
        playerSource={options.playerSource ?? 'demo'}
      >
        <PlayerProbe />
      </AppProviders>
    </MemoryRouter>
  );

  return render(options.strict ? <StrictMode>{tree}</StrictMode> : tree);
}

describe('A11 Playback timer and session tracking', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    resetMockApiState();
    clearMockFaultRules();
    clearCsrfToken();
    setMockApiEnabled(true);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    clearCsrfToken();
    setMockApiEnabled(null);
  });

  it('tracks monotonic elapsed time, ignores pause/seek in listenedMs, and emits history once at 10s', async () => {
    setMockAuthenticatedUser(AUTHENTICATED_USER);
    setCsrfToken(AUTHENTICATED_USER.csrfToken);
    const postSpy = vi.spyOn(api, 'post');

    renderPlayerRuntime({
      authState: { status: 'authenticated', user: AUTHENTICATED_USER },
    });

    // No autoplay on mount/reload
    expect(screen.getByTestId('probe-playing')).toHaveTextContent('false');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(screen.getByTestId('probe-pos')).toHaveTextContent('0');
    expect(postSpy).not.toHaveBeenCalled();

    // Start playing track1 (222s, threshold 10s)
    act(() => {
      screen.getByRole('button', { name: 'Play Long' }).click();
    });
    const sessionUuid = screen.getByTestId('probe-session').textContent;
    expect(sessionUuid).toMatch(/^[0-9a-f-]{36}$/i);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(screen.getByTestId('probe-pos')).toHaveTextContent('5000');
    expect(screen.getByTestId('probe-acc')).toHaveTextContent('5000');
    expect(postSpy).not.toHaveBeenCalled();

    // Seek forward must NOT count toward accumulatedPlayedMs
    act(() => {
      screen.getByRole('button', { name: 'Seek 60s' }).click();
    });
    expect(screen.getByTestId('probe-pos')).toHaveTextContent('60000');
    expect(screen.getByTestId('probe-acc')).toHaveTextContent('5000');
    expect(postSpy).not.toHaveBeenCalled();

    // Pause stops clock ticks completely
    act(() => {
      screen.getByRole('button', { name: 'Pause' }).click();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(15_000);
    });
    expect(screen.getByTestId('probe-pos')).toHaveTextContent('60000');
    expect(screen.getByTestId('probe-acc')).toHaveTextContent('5000');
    expect(postSpy).not.toHaveBeenCalled();

    // Resume and play 4.75s -> total 9.75s (still < 10s threshold)
    act(() => {
      screen.getByRole('button', { name: 'Resume' }).click();
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(4_750);
    });
    expect(screen.getByTestId('probe-acc')).toHaveTextContent('9750');
    expect(postSpy).not.toHaveBeenCalled();

    // Final 250ms tick reaches 10_000ms -> emits POST /history exactly once
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(screen.getByTestId('probe-acc')).toHaveTextContent('10000');
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy).toHaveBeenCalledWith('/history', {
      demoTrackId: track1.id,
      playbackSessionId: sessionUuid,
      listenedMs: 10_000,
    });

    // Continued playing emits NO duplicate event for same session
    await act(async () => {
      await vi.advanceTimersByTimeAsync(6_000);
    });
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(getMockState().history).toHaveLength(1);
  });

  it('tracks min(10s, duration) on short track auto-advance and creates fresh session UUIDs under repeat one', async () => {
    setMockAuthenticatedUser(AUTHENTICATED_USER);
    setCsrfToken(AUTHENTICATED_USER.csrfToken);
    const postSpy = vi.spyOn(api, 'post');

    renderPlayerRuntime({
      authState: { status: 'authenticated', user: AUTHENTICATED_USER },
    });

    act(() => {
      screen.getByRole('button', { name: 'Play Short' }).click();
    });
    const session1 = screen.getByTestId('probe-session').textContent!;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(7_750);
    });
    expect(postSpy).not.toHaveBeenCalled();

    // At 8000ms, Short Signal completes and auto-advances to track1, yet still reports its 8s session!
    await act(async () => {
      await vi.advanceTimersByTimeAsync(250);
    });
    expect(screen.getByTestId('probe-track')).toHaveTextContent(track1.id);
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(postSpy).toHaveBeenLastCalledWith('/history', {
      demoTrackId: shortTrack.id,
      playbackSessionId: session1,
      listenedMs: 8_000,
    });

    // Repeat One on Short Signal creates a brand new session UUID per loop
    act(() => {
      screen.getByRole('button', { name: 'Play Short' }).click();
      screen.getByRole('button', { name: 'Repeat One' }).click();
    });
    const loopSessionA = screen.getByTestId('probe-session').textContent!;
    expect(loopSessionA).not.toBe(session1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8_000);
    });
    const loopSessionB = screen.getByTestId('probe-session').textContent!;
    expect(loopSessionB).not.toBe(loopSessionA);
    expect(postSpy).toHaveBeenCalledTimes(2);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(8_000);
    });
    expect(postSpy).toHaveBeenCalledTimes(3);
    expect(postSpy).toHaveBeenLastCalledWith('/history', {
      demoTrackId: shortTrack.id,
      playbackSessionId: loopSessionB,
      listenedMs: 8_000,
    });
  });

  it('never writes DB history for guests and cleans timers under StrictMode, unmount, and source switch', async () => {
    const postSpy = vi.spyOn(api, 'post');
    const clearIntervalSpy = vi.spyOn(window, 'clearInterval');

    const { rerender, unmount } = renderPlayerRuntime({
      authState: { status: 'unauthenticated', user: null },
      playerSource: 'demo',
      strict: true,
    });

    act(() => {
      screen.getByRole('button', { name: 'Play Long' }).click();
    });

    await act(async () => {
      await vi.advanceTimersByTimeAsync(12_000);
    });

    expect(screen.getByTestId('probe-pos')).toHaveTextContent('12000');
    expect(postSpy).not.toHaveBeenCalled();
    expect(getMockState().history).toHaveLength(0);

    // Switching source away from demo pauses and clears active interval
    rerender(
      <StrictMode>
        <MemoryRouter>
          <AppProviders
            authState={{ status: 'unauthenticated', user: null }}
            playerSource="spotify"
          >
            <PlayerProbe />
          </AppProviders>
        </MemoryRouter>
      </StrictMode>,
    );

    expect(screen.getByTestId('probe-playing')).toHaveTextContent('false');
    await act(async () => {
      await vi.advanceTimersByTimeAsync(5_000);
    });
    expect(screen.getByTestId('probe-pos')).toHaveTextContent('12000');
    expect(clearIntervalSpy).toHaveBeenCalled();

    unmount();
  });

  it('reuses exact playbackSessionId UUID on transient history retry', async () => {
    setMockAuthenticatedUser(AUTHENTICATED_USER);
    setCsrfToken(AUTHENTICATED_USER.csrfToken);

    addMockFaultRule({
      method: 'POST',
      pathPrefix: '/history',
      status: 502,
      code: 'UPSTREAM_ERROR',
      message: 'Temporary history write failure',
      once: true,
    });

    const postSpy = vi.spyOn(api, 'post');

    renderPlayerRuntime({
      authState: { status: 'authenticated', user: AUTHENTICATED_USER },
    });

    act(() => {
      screen.getByRole('button', { name: 'Play Long' }).click();
    });
    const sessionUuid = screen.getByTestId('probe-session').textContent!;

    await act(async () => {
      await vi.advanceTimersByTimeAsync(10_000);
    });
    expect(postSpy).toHaveBeenCalledTimes(1);
    expect(getMockState().history).toHaveLength(0);

    // Scheduled retry fires with identical playbackSessionId and persists once
    await act(async () => {
      await vi.advanceTimersByTimeAsync(HISTORY_RETRY_DELAY_MS + 50);
    });
    expect(postSpy).toHaveBeenCalledTimes(2);
    expect(postSpy.mock.calls[0]?.[1]).toEqual(postSpy.mock.calls[1]?.[1]);
    expect(postSpy.mock.calls[1]?.[1]).toEqual({
      demoTrackId: track1.id,
      playbackSessionId: sessionUuid,
      listenedMs: 10_000,
    });
    expect(getMockState().history).toHaveLength(1);
  });
});
