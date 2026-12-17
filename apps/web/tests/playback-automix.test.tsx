import { DEMO_TRACKS, type AuthMeDto } from '@melofy/shared';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import {
  DEFAULT_PLAYBACK_PREFERENCES,
  clampCrossfadeSeconds,
  computeEqualPowerGains,
  getPlaybackPreferencesStorageKey,
  parsePlaybackPreferences,
} from '../src/features/player/index.js';
import { setAppLanguage } from '../src/shared/i18n/i18n.js';

const USER_A: AuthMeDto = {
  id: 'automix-user-a',
  displayName: 'Automix Listener A',
  avatarUrl: null,
  role: 'USER',
  creatorRequestStatus: null,
  providers: ['GOOGLE'],
  connected: { google: true },
  csrfToken: 'csrf_automix_a',
  preferences: { theme: 'DARK' },
  lastAuthenticatedAt: '2026-12-04T00:00:00.000Z',
  reauthRequiredForDelete: false,
};

describe('Automix & Crossfade playback settings', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
    window.localStorage.clear();
  });

  it('clamps crossfade seconds, computes equal-power crossfade gains, and parses storage safely', () => {
    expect(clampCrossfadeSeconds(-3)).toBe(1);
    expect(clampCrossfadeSeconds(7.4)).toBe(7);
    expect(clampCrossfadeSeconds(25)).toBe(10);
    expect(clampCrossfadeSeconds(Number.NaN)).toBe(5);

    expect(computeEqualPowerGains(0)).toEqual({ outGain: 1, inGain: 0 });
    const mid = computeEqualPowerGains(0.5);
    expect(mid.outGain).toBeCloseTo(Math.SQRT1_2, 4);
    expect(mid.inGain).toBeCloseTo(Math.SQRT1_2, 4);
    expect(computeEqualPowerGains(1)).toEqual({ outGain: 0, inGain: 1 });

    expect(parsePlaybackPreferences(null)).toEqual(DEFAULT_PLAYBACK_PREFERENCES);
    expect(parsePlaybackPreferences('{bad-json')).toEqual(DEFAULT_PLAYBACK_PREFERENCES);
    expect(
      parsePlaybackPreferences(JSON.stringify({ automixEnabled: true, crossfadeSeconds: 99 })),
    ).toEqual({ automixEnabled: true, crossfadeSeconds: 10 });
  });

  it('toggles Automix and shows 1-10s Crossfade slider only when enabled', async () => {
    await setAppLanguage('vi');
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/settings']}>
        <AppProviders authState={{ status: 'authenticated', user: USER_A }} initialTheme="DARK">
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Tự động phối' })).toBeInTheDocument();

    const automixSwitch = screen.getByTestId('automix-switch');
    expect(automixSwitch).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByRole('slider', { name: 'Thời gian chuyển tiếp' })).not.toBeInTheDocument();

    await user.click(automixSwitch);
    expect(automixSwitch).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('crossfade-value-label')).toHaveTextContent('5 giây');

    const slider = screen.getByRole('slider', { name: 'Thời gian chuyển tiếp' });
    expect(slider).toHaveAttribute('min', '1');
    expect(slider).toHaveAttribute('max', '10');
    fireEvent.change(slider, { target: { value: '9' } });
    expect(screen.getByTestId('crossfade-value-label')).toHaveTextContent('9 giây');

    const saved = parsePlaybackPreferences(
      window.localStorage.getItem(getPlaybackPreferencesStorageKey(USER_A.id)),
    );
    expect(saved).toEqual({ automixEnabled: true, crossfadeSeconds: 9 });

    fireEvent.change(slider, { target: { value: '1' } });
    expect(screen.getByTestId('crossfade-value-label')).toHaveTextContent('1 giây');
    expect(automixSwitch).toHaveAttribute('aria-checked', 'true');

    await user.click(automixSwitch);
    expect(automixSwitch).toHaveAttribute('aria-checked', 'false');
    expect(screen.queryByRole('slider', { name: 'Thời gian chuyển tiếp' })).not.toBeInTheDocument();
  });

  it('overlaps standby Track B during the final N seconds while letting Track A finish to ended cleanly', async () => {
    await setAppLanguage('en');
    vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0');

    const standbyInstances: HTMLAudioElement[] = [];
    const NativeAudio = globalThis.Audio;
    vi.spyOn(globalThis, 'Audio').mockImplementation(function MockAudio() {
      const el = new NativeAudio();
      Object.defineProperty(el, 'play', {
        value: vi.fn().mockResolvedValue(undefined),
        configurable: true,
      });
      Object.defineProperty(el, 'pause', {
        value: vi.fn(),
        configurable: true,
      });
      standbyInstances.push(el);
      return el;
    } as unknown as typeof Audio);

    window.localStorage.setItem(
      getPlaybackPreferencesStorageKey(USER_A.id),
      JSON.stringify({ automixEnabled: true, crossfadeSeconds: 5 }),
    );

    const track1 = DEMO_TRACKS[0]!;
    const track2 = DEMO_TRACKS[1]!;

    const { container } = render(
      <MemoryRouter initialEntries={['/']}>
        <AppProviders
          authState={{ status: 'authenticated', user: USER_A }}
          initialTheme="DARK"
          initialPlayerState={{
            queue: [
              { queueId: 'overlap-q1', track: track1 },
              { queueId: 'overlap-q2', track: track2 },
            ],
            canonicalOrder: [
              { queueId: 'overlap-q1', track: track1 },
              { queueId: 'overlap-q2', track: track2 },
            ],
            activeQueueId: 'overlap-q1',
            activeIndex: 0,
            isPlaying: true,
            repeatMode: 'off',
            durationMs: track1.durationMs,
            playbackSessionId: '00000000-0000-4000-8000-000000000111',
          }}
        >
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    const deck0 = container.querySelector('audio') as HTMLAudioElement;
    expect(deck0).not.toBeNull();
    Object.defineProperty(deck0, 'play', {
      value: vi.fn().mockResolvedValue(undefined),
      configurable: true,
    });
    const deck0Pause = vi.fn();
    Object.defineProperty(deck0, 'pause', { value: deck0Pause, configurable: true });
    Object.defineProperty(deck0, 'paused', { value: false, configurable: true });
    Object.defineProperty(deck0, 'readyState', { value: 4, configurable: true });
    Object.defineProperty(deck0, 'duration', {
      value: track1.durationMs / 1000,
      configurable: true,
    });

    await waitFor(() => {
      expect(standbyInstances.length).toBeGreaterThanOrEqual(1);
    });
    const deck1 = standbyInstances[0]!;
    const deck1Play = deck1.play as ReturnType<typeof vi.fn>;

    // Enter final 5s overlap window (4.5s left on Track 1)
    Object.defineProperty(deck0, 'currentTime', {
      value: track1.durationMs / 1000 - 4.5,
      writable: true,
      configurable: true,
    });
    fireEvent.timeUpdate(deck0);

    // Track 1 MUST stay active on UI & deck0 until ended, while Track 2 starts playing in parallel
    const playerBar = screen.getByRole('contentinfo', { name: 'Player bar' });
    expect(within(playerBar).getByRole('link', { name: track1.title })).toBeInTheDocument();
    expect(deck1.getAttribute('src')).toBe(track2.audioUrl);
    expect(deck1Play).toHaveBeenCalledTimes(1);

    // Simulate Track 2 advancing 4.5s during the overlap before Track 1 fires ended
    Object.defineProperty(deck1, 'paused', { value: false, configurable: true });
    Object.defineProperty(deck1, 'currentTime', {
      value: 4.5,
      writable: true,
      configurable: true,
    });
    Object.defineProperty(deck1, 'duration', {
      value: track2.durationMs / 1000,
      configurable: true,
    });

    deck0Pause.mockClear();
    fireEvent.ended(deck0);

    // Track 1 finishes -> deck0 stops cleanly, Track 2 becomes active without resetting to 0:00
    expect(deck0Pause).toHaveBeenCalled();
    expect(within(playerBar).getByRole('link', { name: track2.title })).toBeInTheDocument();
    expect(deck1.currentTime).toBe(4.5);
    expect(deck1.volume).toBeCloseTo(0.8, 2);
  });
});
