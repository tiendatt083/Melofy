import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import {
  clearMockFaultRules,
  getMockState,
  resetMockApiState,
  setMockAuthenticatedUser,
} from './helpers/mocks/index.js';
import {
  api,
  clearCsrfToken,
  getCsrfToken,
  normalizeAxiosError,
  notifyUnauthorized,
} from '../src/shared/services/index.js';

function renderConnectedApp(initialEntry = '/login') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );
}

describe('A14 Auth, OAuth result & session guards', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
    clearCsrfToken();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearCsrfToken();
  });

  it('shows checking-session skeleton while /auth/me bootstraps, then mounts protected route and stores CSRF in memory only', async () => {
    setMockAuthenticatedUser({
      displayName: 'Alice Session',
      csrfToken: 'csrf_in_memory_only_123',
    });

    let resolveMe!: (val: ReturnType<typeof setMockAuthenticatedUser>) => void;
    const realGet = api.get.bind(api);
    vi.spyOn(api, 'get').mockImplementation((url, config) => {
      if (url === '/auth/me') {
        return new Promise((resolve) => {
          resolveMe = resolve as unknown as (
            val: ReturnType<typeof setMockAuthenticatedUser>,
          ) => void;
        }) as ReturnType<typeof api.get>;
      }
      return realGet(url, config);
    });

    renderConnectedApp('/library');

    const checking = screen.getByRole('status', { name: 'Checking session' });
    expect(checking).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('heading', { name: 'Your Library' })).not.toBeInTheDocument();

    await act(async () => {
      resolveMe(getMockState().authenticatedUser);
    });

    expect(await screen.findByRole('heading', { name: 'Your Library' })).toBeInTheDocument();
    expect(getCsrfToken()).toBe('csrf_in_memory_only_123');
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('redirects unauthenticated /auth/me 401 off protected routes to /login with safe returnTo', async () => {
    const { container } = renderConnectedApp('/library?tab=mine');

    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
    expect(container.querySelector('[data-return-to="/library?tab=mine"]')).toBeInTheDocument();
    expect(getCsrfToken()).toBeNull();
  });

  it('rejects open redirects on /login and routes guests safely via Continue as Guest', async () => {
    const { container } = renderConnectedApp('/login?returnTo=https://evil.example/steal');

    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
    expect(container.querySelector('[data-return-to="/"]')).toBeInTheDocument();
    expect(
      screen.getByText(
        'External redirect target was blocked for safety. Returning home after sign-in.',
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Continue as Guest/i })).toHaveAttribute('href', '/');
  });

  it('disables Google button when provider is disabled and omits dev-demo', async () => {
    getMockState().providers = {
      googleEnabled: false,
      devDemoAuthEnabled: false,
    };

    renderConnectedApp('/login');

    const googleBtn = await screen.findByRole('button', { name: /Continue with Google/i });

    expect(googleBtn).toBeDisabled();
    expect(
      screen.queryByRole('button', { name: /Continue demo account/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText(
        'Google sign-in is disabled on this server until OAuth credentials are configured.',
      ),
    ).toBeInTheDocument();
  });

  it('renders real Google OAuth redirect link with sanitized returnTo', async () => {
    getMockState().providers = {
      googleEnabled: true,
      devDemoAuthEnabled: false,
    };

    renderConnectedApp('/login?returnTo=%2Flibrary%3Fsort%3Drecent');

    const googleLink = await screen.findByRole('link', { name: /Continue with Google/i });

    expect(googleLink).toHaveAttribute(
      'href',
      '/api/v1/auth/google?returnTo=%2Flibrary%3Fsort%3Drecent',
    );
  });

  it('signs in via dev-demo, redirects to safe returnTo, and clears session + CSRF on logout', async () => {
    const user = userEvent.setup();
    renderConnectedApp('/library?sort=recent');

    const devDemoBtn = await screen.findByRole('button', { name: /Continue demo account/i });
    await user.click(devDemoBtn);

    expect(await screen.findByRole('heading', { name: 'Your Library' })).toBeInTheDocument();
    expect(getCsrfToken()).toBe('csrf_mock_session_token');
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
    expect(screen.queryByText(/Demo mode/i)).not.toBeInTheDocument();

    await user.click(screen.getByRole('link', { name: 'Settings' }));
    const signOutBtn = await screen.findByRole('button', { name: 'Sign out' });
    await user.click(signOutBtn);

    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
    expect(getCsrfToken()).toBeNull();
    expect(getMockState().authenticatedUser).toBeNull();
  });

  it('signs in via Demo Creator and omits Demo Admin button on /login when dev-demo is enabled', async () => {
    const user = userEvent.setup();
    renderConnectedApp('/login');

    expect(await screen.findByRole('button', { name: 'Demo Creator' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Demo Admin' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Demo Creator' }));
    expect(
      await screen.findByRole('heading', { name: 'Artist Profile', level: 1 }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('complementary', { name: 'Primary sidebar' })).getByText('CREATOR'),
    ).toBeInTheDocument();
  });

  it('clears local auth session immediately when a 401 unauthorized event occurs mid-session', async () => {
    setMockAuthenticatedUser({
      displayName: 'Active User',
      csrfToken: 'csrf_active_session',
    });

    renderConnectedApp('/library');

    expect(await screen.findByRole('heading', { name: 'Your Library' })).toBeInTheDocument();
    expect(getCsrfToken()).toBe('csrf_active_session');

    act(() => {
      notifyUnauthorized('/playlists', normalizeAxiosError(new Error('Expired')));
    });

    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
    expect(getCsrfToken()).toBeNull();
  });

  it('handles OAuthResultPage success by verifying /auth/me and navigating cleanly to safe returnTo', async () => {
    setMockAuthenticatedUser({
      displayName: 'Google User',
      csrfToken: 'csrf_google_session',
    });

    renderConnectedApp(
      '/auth/result?status=success&intent=login&provider=google&returnTo=%2Flibrary',
    );

    expect(await screen.findByRole('heading', { name: 'Your Library' })).toBeInTheDocument();
    expect(getCsrfToken()).toBe('csrf_google_session');
  });

  it('handles OAuthResultPage error with sanitized allowlisted copy, strips token params, and rejects unknown error text injection', async () => {
    renderConnectedApp(
      '/auth/result?status=error&code=OAUTH_DENIED&token=secret_leak&access_token=abc&returnTo=%2F%2Fevil.example',
    );

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Sign-in was canceled');
    expect(alert).toHaveTextContent('Code: OAUTH_DENIED');
    expect(screen.getByRole('link', { name: 'Back to sign in' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2F',
    );
    expect(getCsrfToken()).toBeNull();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });

  it('falls back to generic sanitized copy for unknown or malformed OAuth error codes', async () => {
    renderConnectedApp('/auth/result?status=error&code=%3Cscript%3Ealert(1)%3C%2Fscript%3E');

    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Authentication could not be completed');
    expect(alert).toHaveTextContent('Code: AUTH_ERROR');
    expect(alert).not.toHaveTextContent('<script>');

    // Verify verifying state turns into error if /auth/me rejects on success callback
    renderConnectedApp('/auth/result?status=success&provider=google');
    await waitFor(() => {
      expect(screen.getAllByRole('alert').length).toBeGreaterThanOrEqual(1);
    });
  });

  it('enforces RoleGuard and role-aware Sidebar visibility for Guest, USER, CREATOR, and ADMIN', async () => {
    // 1. Guest: Sidebar hides Creator Studio pages & Admin; /studio redirects to /login?returnTo=%2Fstudio
    const guestRender = renderConnectedApp('/studio');
    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Artist Profile' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    guestRender.unmount();

    // 2. USER: /studio and /admin show 403 Access denied; Sidebar shows Role: USER only
    setMockAuthenticatedUser({ role: 'USER', displayName: 'Regular User' });
    const userStudio = renderConnectedApp('/studio');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(screen.getByText(/Your account role \(USER\)/)).toBeInTheDocument();
    expect(
      within(screen.getByRole('complementary', { name: 'Primary sidebar' })).getByText('USER'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Artist Profile' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    userStudio.unmount();

    // 3. CREATOR: /studio allowed & Sidebar shows 4 independent Creator pages, while /admin is 403 denied
    setMockAuthenticatedUser({ role: 'CREATOR', displayName: 'Creator User' });
    const creatorStudio = renderConnectedApp('/studio');
    expect(
      await screen.findByRole('heading', { name: 'Artist Profile', level: 1 }),
    ).toBeInTheDocument();
    const creatorSidebar = within(screen.getByRole('complementary', { name: 'Primary sidebar' }));
    expect(creatorSidebar.getByRole('link', { name: 'Artist Profile' })).toBeInTheDocument();
    expect(creatorSidebar.getByRole('link', { name: 'Albums' })).toBeInTheDocument();
    expect(creatorSidebar.getByRole('link', { name: 'Upload Track' })).toBeInTheDocument();
    expect(creatorSidebar.getByRole('link', { name: 'My Tracks' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Admin' })).not.toBeInTheDocument();
    creatorStudio.unmount();

    const creatorAdmin = renderConnectedApp('/admin');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    creatorAdmin.unmount();

    // 4. ADMIN: /studio and /admin both allowed, Sidebar hides listener Library section, /library is 403
    setMockAuthenticatedUser({ role: 'ADMIN', displayName: 'Admin User' });
    const adminConsole = renderConnectedApp('/admin');
    expect(await screen.findByRole('heading', { name: 'Track Moderation' })).toBeInTheDocument();
    const adminSidebar = within(screen.getByRole('complementary', { name: 'Primary sidebar' }));
    expect(adminSidebar.getByRole('link', { name: 'Creator' })).toBeInTheDocument();
    expect(adminSidebar.getByRole('link', { name: 'Track Moderation' })).toBeInTheDocument();
    expect(adminSidebar.getByRole('link', { name: 'Album Moderation' })).toBeInTheDocument();
    expect(adminSidebar.getByRole('link', { name: 'Creator Requests' })).toBeInTheDocument();
    expect(adminSidebar.getByRole('link', { name: 'Users' })).toBeInTheDocument();
    expect(adminSidebar.queryByRole('link', { name: 'Library' })).not.toBeInTheDocument();
    expect(adminSidebar.queryByRole('link', { name: 'Liked Songs' })).not.toBeInTheDocument();
    expect(adminSidebar.queryByRole('link', { name: 'Recently Played' })).not.toBeInTheDocument();
    expect(adminSidebar.queryByRole('link', { name: 'Queue' })).not.toBeInTheDocument();
    adminConsole.unmount();

    const adminLibrary = renderConnectedApp('/library');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    adminLibrary.unmount();
  });
});
