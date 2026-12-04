import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { setMockApiEnabled } from '../src/shared/config/env.js';
import type { AuthSessionContextValue } from '../src/shared/navigation/AuthGuard.js';

function renderRouter(initialEntry: string, authState?: AuthSessionContextValue) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders authState={authState}>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );
}

describe('A03 App shell, navigation & auth guard', () => {
  beforeEach(() => {
    setMockApiEnabled(true);
  });

  afterEach(() => {
    setMockApiEnabled(null);
  });

  it('renders shell landmarks and marks active navigation link with aria-current', () => {
    renderRouter('/search');

    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Now Playing panel' })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo', { name: 'Player bar' })).toBeInTheDocument();

    const activeLinks = screen
      .getAllByRole('link', { name: 'Search' })
      .filter((el) => el.getAttribute('aria-current') === 'page');
    expect(activeLinks.length).toBeGreaterThanOrEqual(1);
  });

  it('navigates via Topbar quick search and handles blank search safely', async () => {
    const user = userEvent.setup();
    renderRouter('/');

    const quickSearch = screen.getByRole('searchbox', {
      name: 'Quick search tracks, albums, and artists',
    });
    await user.type(quickSearch, '  midnight  {Enter}');

    expect(screen.getByRole('heading', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search catalog query' })).toHaveValue('midnight');

    await user.clear(quickSearch);
    await user.type(quickSearch, '   {Enter}');
    expect(screen.getByText('Discover demo music')).toBeInTheDocument();
  });

  it('opens and closes Tablet Now Playing drawer with Escape and restores focus', async () => {
    const user = userEvent.setup();
    renderRouter('/');

    const drawerToggle = screen.getByRole('button', { name: 'Toggle Now Playing drawer' });
    await user.click(drawerToggle);

    expect(screen.getByRole('dialog', { name: 'Now Playing drawer' })).toBeInTheDocument();

    await user.keyboard('{Escape}');
    expect(screen.queryByRole('dialog', { name: 'Now Playing drawer' })).not.toBeInTheDocument();
    expect(drawerToggle).toHaveFocus();
  });

  it('shows skeleton while auth status is unknown', () => {
    renderRouter('/library', { status: 'unknown', user: null });

    const checking = screen.getByRole('status', { name: 'Checking session' });
    expect(checking).toHaveAttribute('aria-busy', 'true');
    expect(screen.queryByRole('heading', { name: 'Your Library' })).not.toBeInTheDocument();
  });

  it('redirects unauthenticated users to /login with encoded returnTo and sanitizes unsafe values', () => {
    renderRouter('/library?sort=recent', { status: 'unauthenticated', user: null });
    expect(screen.getByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
    expect(screen.getByText('Safe returnTo: /library?sort=recent')).toBeInTheDocument();
  });

  it('sanitizes malicious returnTo values on /login directly', () => {
    renderRouter('/login?returnTo=//evil.example/phish');
    expect(screen.getByText('Safe returnTo: /')).toBeInTheDocument();
  });

  it('renders protected routes when authenticated', () => {
    renderRouter('/library', {
      status: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        displayName: 'Melofy Demo User',
        avatarUrl: null,
        providers: ['GOOGLE'],
        connected: { google: true, spotify: false },
        preferences: { theme: 'DARK' },
        csrfToken: 'csrf_test',
        lastAuthenticatedAt: '2026-12-04T00:00:00.000Z',
        reauthRequiredForDelete: false,
      },
    });

    expect(screen.getByRole('heading', { name: 'Your Library' })).toBeInTheDocument();
  });
});
