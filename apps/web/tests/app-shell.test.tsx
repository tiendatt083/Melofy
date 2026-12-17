import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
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
  it('renders shell landmarks and marks active navigation link with aria-current', () => {
    renderRouter('/search');

    expect(screen.getByRole('main')).toBeInTheDocument();
    expect(screen.getByRole('complementary', { name: 'Now Playing panel' })).toBeInTheDocument();
    expect(screen.getByRole('contentinfo', { name: 'Player bar' })).toBeInTheDocument();

    // Left sidebar omits redundant Search link; only one searchbox renders on /search
    const sidebar = screen.getByRole('complementary', { name: 'Primary sidebar' });
    expect(sidebar.querySelector('a[href="/search"]')).toBeNull();
    expect(
      screen.queryByRole('searchbox', { name: 'Quick search tracks, albums, and artists' }),
    ).not.toBeInTheDocument();

    const activeLinks = screen
      .getAllByRole('link', { name: 'Search' })
      .filter((el) => el.getAttribute('aria-current') === 'page');
    expect(activeLinks.length).toBeGreaterThanOrEqual(1);
  });

  it('navigates via Topbar quick search and handles blank search safely', async () => {
    const user = userEvent.setup();
    const firstRender = renderRouter('/');

    const quickSearch = screen.getByRole('searchbox', {
      name: 'Quick search tracks, albums, and artists',
    });
    await user.type(quickSearch, '  midnight  {Enter}');

    expect(await screen.findByRole('heading', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByRole('searchbox', { name: 'Search catalog query' })).toHaveValue('midnight');
    expect(
      screen.queryByRole('searchbox', { name: 'Quick search tracks, albums, and artists' }),
    ).not.toBeInTheDocument();
    firstRender.unmount();

    renderRouter('/');
    const blankQuickSearch = screen.getByRole('searchbox', {
      name: 'Quick search tracks, albums, and artists',
    });
    await user.type(blankQuickSearch, '   {Enter}');
    expect(await screen.findByRole('heading', { name: 'Search' })).toBeInTheDocument();
    expect(screen.getByText('Discover music')).toBeInTheDocument();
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

  it('redirects unauthenticated users to /login with encoded returnTo and sanitizes unsafe values', async () => {
    const { container } = renderRouter('/library?sort=recent', {
      status: 'unauthenticated',
      user: null,
    });
    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
    expect(container.querySelector('[data-return-to="/library?sort=recent"]')).toBeInTheDocument();
  });

  it('sanitizes malicious returnTo values on /login directly', async () => {
    const { container } = renderRouter('/login?returnTo=//evil.example/phish');
    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
    expect(container.querySelector('[data-return-to="/"]')).toBeInTheDocument();
    expect(
      screen.getByText(
        'External redirect target was blocked for safety. Returning home after sign-in.',
      ),
    ).toBeInTheDocument();
  });

  it('renders protected routes when authenticated', async () => {
    renderRouter('/library', {
      status: 'authenticated',
      user: {
        id: '550e8400-e29b-41d4-a716-446655440000',
        displayName: 'Melofy Demo User',
        avatarUrl: null,
        role: 'USER',
        creatorRequestStatus: null,
        providers: ['GOOGLE'],
        connected: { google: true },
        preferences: { theme: 'DARK' },
        csrfToken: 'csrf_test',
        lastAuthenticatedAt: '2026-12-04T00:00:00.000Z',
        reauthRequiredForDelete: false,
      },
    });

    expect(await screen.findByRole('heading', { name: 'Your Library' })).toBeInTheDocument();
  });

  it('navigates to Home and scrolls main content to top via Topbar Home icon button', async () => {
    const user = userEvent.setup();
    renderRouter('/search');

    const mainEl = screen.getByRole('main');
    mainEl.scrollTop = 320;

    const homeButton = screen.getByRole('button', { name: 'Home' });
    await user.click(homeButton);

    expect(
      screen.getByRole('searchbox', { name: 'Quick search tracks, albums, and artists' }),
    ).toBeInTheDocument();
    expect(mainEl.scrollTop).toBe(0);

    mainEl.scrollTop = 240;
    await user.click(homeButton);
    expect(mainEl.scrollTop).toBe(0);
  });
});
