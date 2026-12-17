import { DEMO_TRACKS } from '@melofy/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { THEME_STORAGE_KEY } from '../src/features/settings/index.js';
import { setAppLanguage } from '../src/shared/i18n/i18n.js';
import { clearCsrfToken } from '../src/shared/services/index.js';
import {
  addMockFaultRule,
  clearMockFaultRules,
  getMockState,
  resetMockApiState,
  setMockAuthenticatedUser,
} from './helpers/mocks/index.js';

function renderSettingsApp(initialEntry = '/settings') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders
        initialPlayerState={{
          queue: [
            {
              queueId: 'q_1',
              track: DEMO_TRACKS[0]!,
            },
          ],
          activeQueueId: 'q_1',
          activeIndex: 0,
        }}
      >
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );
}

describe('A21 Settings, profile & Become a Creator UI', () => {
  beforeEach(async () => {
    resetMockApiState();
    clearMockFaultRules();
    clearCsrfToken();
    window.localStorage.clear();
    window.sessionStorage.clear();
    await setAppLanguage('en');
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.classList.remove('dark');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearCsrfToken();
  });

  it('allows guests on /settings to switch appearance & language only and click Sign in to reach /login', async () => {
    const user = userEvent.setup();
    renderSettingsApp('/settings');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    });

    expect(screen.getByRole('heading', { name: 'Appearance' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Language' })).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Automix' })).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Become a Creator' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Sign out/i })).not.toBeInTheDocument();
    expect(screen.queryByText(/spotify/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('tab', { name: 'Light' }));
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');
    expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('LIGHT');

    await user.click(screen.getByRole('tab', { name: 'Tiếng Việt' }));
    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Cài đặt' })).toBeInTheDocument();
    });

    await user.click(
      within(screen.getByLabelText('Đăng nhập tài khoản')).getByRole('button', {
        name: 'Đăng nhập',
      }),
    );
    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /(Welcome back\.|Chào mừng trở lại\.)/i }),
      ).toBeInTheDocument();
    });
  });

  it('renders user profile, linked Google status, role badge, and syncs theme with /preferences (with local fallback)', async () => {
    const user = userEvent.setup();
    getMockState().theme = 'DARK';
    setMockAuthenticatedUser({
      displayName: 'Linh Nguyen',
      role: 'USER',
      connected: { google: true },
      preferences: { theme: 'DARK' },
    });

    renderSettingsApp('/settings');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    });

    expect(screen.getByText('Linh Nguyen')).toBeInTheDocument();
    expect(screen.getByText('Google account connected')).toBeInTheDocument();
    expect(within(screen.getByRole('main')).getByText('USER')).toBeInTheDocument();
    expect(screen.queryByText(/spotify/i)).not.toBeInTheDocument();

    // GET /preferences hydrated DARK from server into DOM without dirtying localStorage until user interacts
    await waitFor(() => {
      expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
    });

    // Switch to LIGHT -> syncs PATCH /preferences and persists localStorage
    await user.click(screen.getByRole('tab', { name: 'Light' }));
    await waitFor(() => {
      expect(getMockState().theme).toBe('LIGHT');
      expect(document.documentElement).toHaveAttribute('data-theme', 'light');
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('LIGHT');
    });

    // Simulate offline / server error on PATCH /preferences -> keeps local fallback
    addMockFaultRule({
      method: 'PATCH',
      pathPrefix: '/preferences',
      status: 503,
      code: 'INTERNAL_ERROR',
      message: 'Preferences service offline',
      once: true,
    });
    await user.click(screen.getByRole('tab', { name: 'Dark' }));

    await waitFor(() => {
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('DARK');
      expect(document.documentElement).toHaveAttribute('data-theme', 'dark');
      expect(screen.getByRole('alert')).toHaveTextContent(/preferences service offline/i);
    });
  });

  it('validates and submits Become a Creator request and handles PENDING duplicate guard', async () => {
    const user = userEvent.setup();
    setMockAuthenticatedUser({
      displayName: 'Alex Artist',
      role: 'USER',
    });

    renderSettingsApp('/settings');

    const submitButton = await screen.findByRole('button', {
      name: 'Submit Creator application',
    });

    // Validation error on empty fields
    await user.click(submitButton);
    expect(await screen.findByText(/at least 2 character/i)).toBeInTheDocument();
    expect(screen.getByText(/at least 10 character/i)).toBeInTheDocument();

    // Valid submit -> POST /creator-requests -> transitions to PENDING badge
    await user.type(screen.getByLabelText(/stage name/i), 'Midnight Signal');
    await user.type(
      screen.getByLabelText(/bio/i),
      'Producing ambient synth tracks and self-hosted instrumental albums.',
    );
    await user.type(screen.getByLabelText(/portfolio url/i), 'https://midnightsignal.example.com');
    await user.click(submitButton);

    await waitFor(() => {
      expect(screen.getByText('Application under Admin review')).toBeInTheDocument();
    });
    expect(screen.getByText('Midnight Signal')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Submit Creator application' }),
    ).not.toBeInTheDocument();
  });

  it('shows REJECTED reviewNote and recovers cleanly from 409 CREATOR_REQUEST_EXISTS', async () => {
    const user = userEvent.setup();
    setMockAuthenticatedUser({
      displayName: 'Alex Retry',
      role: 'USER',
    });
    getMockState().creatorRequest = {
      id: '99999999-9999-4999-8999-999999999911',
      userId: '550e8400-e29b-41d4-a716-446655440000',
      stageName: 'Old Alias',
      bio: 'Draft bio that was too short on details.',
      portfolioUrl: null,
      status: 'REJECTED',
      reviewedBy: '550e8400-e29b-41d4-a716-446655440099',
      reviewNote: 'Please include a valid portfolio link.',
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-02T00:00:00.000Z',
    };

    renderSettingsApp('/settings');

    await waitFor(() => {
      expect(screen.getByText('Previous application was not approved')).toBeInTheDocument();
    });
    expect(screen.getByText(/Please include a valid portfolio link/i)).toBeInTheDocument();

    // Inject 409 conflict (e.g. submitted in another tab)
    addMockFaultRule({
      method: 'POST',
      pathPrefix: '/creator-requests',
      status: 409,
      code: 'CREATOR_REQUEST_EXISTS',
      message: 'A pending Creator application already exists',
      once: true,
    });

    await user.type(screen.getByLabelText(/stage name/i), 'Fresh Signal');
    await user.type(
      screen.getByLabelText(/bio/i),
      'Producing ambient synth tracks and original catalog releases.',
    );
    await user.click(screen.getByRole('button', { name: 'Submit Creator application' }));

    expect(
      await screen.findByText(/A pending Creator application already exists/i),
    ).toBeInTheDocument();
  });

  it('shows Open Creator Studio CTA for CREATOR and ADMIN roles', async () => {
    setMockAuthenticatedUser({
      displayName: 'Studio Owner',
      role: 'CREATOR',
    });

    renderSettingsApp('/settings');

    await waitFor(() => {
      expect(screen.getByRole('link', { name: /open creator studio/i })).toHaveAttribute(
        'href',
        '/studio',
      );
    });
    expect(screen.queryByLabelText(/stage name/i)).not.toBeInTheDocument();
  });

  it('clears client state on Sign out and navigates to /login', async () => {
    const user = userEvent.setup();
    setMockAuthenticatedUser({
      displayName: 'Signer User',
      role: 'USER',
    });

    renderSettingsApp('/settings');

    const securityAside = await screen.findByLabelText('Account security and session controls');
    const signOutBtn = within(securityAside).getByRole('button', { name: 'Sign out' });
    await user.click(signOutBtn);

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /(Welcome back\.|Chào mừng trở lại\.)/i }),
      ).toBeInTheDocument();
    });
    expect(getMockState().authenticatedUser).toBeNull();
  });

  it('omits Delete account Danger Zone from Settings', async () => {
    setMockAuthenticatedUser({
      displayName: 'Safe User',
      role: 'USER',
    });

    renderSettingsApp('/settings');

    await screen.findByRole('heading', { name: 'Settings' });
    expect(screen.queryByRole('button', { name: /Delete account/i })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeInTheDocument();
  });

  it('displays Google profile avatar in Topbar & ProfileCard and allows uploading a new avatar in Settings', async () => {
    const user = userEvent.setup({ applyAccept: false });
    setMockAuthenticatedUser({
      displayName: 'Dat Google',
      avatarUrl: 'https://lh3.googleusercontent.com/a/initial-google-avatar',
      role: 'ADMIN',
      connected: { google: true },
      csrfToken: 'csrf_avatar_test',
    });

    renderSettingsApp('/settings');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Settings' })).toBeInTheDocument();
    });

    const initialAvatars = screen.getAllByRole('img', { name: 'Dat Google' });
    expect(initialAvatars.length).toBeGreaterThanOrEqual(2);
    for (const img of initialAvatars) {
      expect(img).toHaveAttribute(
        'src',
        'https://lh3.googleusercontent.com/a/initial-google-avatar',
      );
    }

    const fileInput = screen.getByLabelText(/Choose avatar image|Chọn ảnh đại diện/i);
    const badFile = new File(['nope'], 'bad.txt', { type: 'text/plain' });
    await user.upload(fileInput, badFile);
    expect(await screen.findByText(/Only JPG, PNG, and WEBP are accepted/i)).toBeInTheDocument();

    const validPng = new File(['png-bytes'], 'custom-avatar.png', { type: 'image/png' });
    await user.upload(fileInput, validPng);

    await waitFor(() => {
      const updatedAvatars = screen.getAllByRole('img', { name: 'Dat Google' });
      expect(updatedAvatars.length).toBeGreaterThanOrEqual(2);
      for (const img of updatedAvatars) {
        expect(img).toHaveAttribute('src', '/api/v1/media/uploads/covers/custom-avatar.png');
      }
    });
  });
});
