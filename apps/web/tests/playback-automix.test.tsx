import type { AuthMeDto } from '@melofy/shared';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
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
    cleanup();
    window.localStorage.clear();
  });

  it('clamps crossfade seconds, computes equal-power crossfade gains, and parses storage safely', () => {
    expect(clampCrossfadeSeconds(-3)).toBe(0);
    expect(clampCrossfadeSeconds(7.4)).toBe(7);
    expect(clampCrossfadeSeconds(25)).toBe(12);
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
    ).toEqual({ automixEnabled: true, crossfadeSeconds: 12 });
  });

  it('toggles Automix and sets Crossfade duration in Settings and persists per user cleanly', async () => {
    await setAppLanguage('vi');
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/settings']}>
        <AppProviders authState={{ status: 'authenticated', user: USER_A }} initialTheme="DARK">
          <AppRoutes />
        </AppProviders>
      </MemoryRouter>,
    );

    expect(
      await screen.findByRole('heading', { name: 'Phát nhạc & Tự động nối' }),
    ).toBeInTheDocument();

    const automixSwitch = screen.getByTestId('automix-switch');
    expect(automixSwitch).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByTestId('crossfade-value-label')).toHaveTextContent('Tắt');

    await user.click(automixSwitch);
    expect(automixSwitch).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByTestId('crossfade-value-label')).toHaveTextContent('5 giây');

    const slider = screen.getByRole('slider', { name: 'Thời gian chuyển tiếp bài hát' });
    fireEvent.change(slider, { target: { value: '9' } });
    expect(screen.getByTestId('crossfade-value-label')).toHaveTextContent('9 giây');

    const saved = parsePlaybackPreferences(
      window.localStorage.getItem(getPlaybackPreferencesStorageKey(USER_A.id)),
    );
    expect(saved).toEqual({ automixEnabled: true, crossfadeSeconds: 9 });

    // Sliding to 0s switches label to Off (gapless Automix mode)
    fireEvent.change(slider, { target: { value: '0' } });
    expect(screen.getByTestId('crossfade-value-label')).toHaveTextContent('Tắt');
    expect(automixSwitch).toHaveAttribute('aria-checked', 'true');
  });
});
