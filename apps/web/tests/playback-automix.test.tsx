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
});
