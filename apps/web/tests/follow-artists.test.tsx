import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { api, clearCsrfToken, setCsrfToken } from '../src/shared/services/index.js';
import {
  addMockFaultRule,
  clearMockFaultRules,
  getMockState,
  resetMockApiState,
  setMockAuthenticatedUser,
} from './helpers/mocks/index.js';

function renderApp(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );
}

describe('Follow / Unfollow Creator & Artist flow', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
    clearCsrfToken();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearCsrfToken();
  });

  it('redirects Guest clicking Follow on /artist/:id to /login with safe returnTo and performs no mutation', async () => {
    const user = userEvent.setup();
    const putSpy = vi.spyOn(api, 'put');

    renderApp('/artist/demo-artist-001');

    const followButton = await screen.findByRole('button', { name: 'Follow Luna Collective' });
    await user.click(followButton);

    expect(await screen.findByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
    expect(putSpy).not.toHaveBeenCalled();
  });

  it('follows an artist on /artist/:id, lists them in /library Following section, unfollows cleanly, and rolls back on failure', async () => {
    const user = userEvent.setup();
    const authed = setMockAuthenticatedUser({
      role: 'USER',
      csrfToken: 'csrf_follow_test_token',
    })!;
    setCsrfToken(authed.csrfToken);

    const putSpy = vi.spyOn(api, 'put');
    const deleteSpy = vi.spyOn(api, 'delete');

    renderApp('/artist/demo-artist-001');

    expect(await screen.findByRole('heading', { name: 'Luna Collective' })).toBeInTheDocument();
    expect(screen.getByText(/0 followers/i)).toBeInTheDocument();

    const followButton = screen.getByRole('button', { name: 'Follow Luna Collective' });
    await user.click(followButton);

    expect(putSpy).toHaveBeenCalledWith('/library/following/artists/demo-artist-001', undefined);
    expect(await screen.findByRole('button', { name: 'Unfollow Luna Collective' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByText(/1 follower\b/i)).toBeInTheDocument();
    expect(getMockState().followedArtists).toHaveLength(1);

    // Navigate to /library -> Following section shows Luna Collective with quick Unfollow icon
    const sidebar = screen.getByRole('complementary', { name: 'Primary sidebar' });
    await user.click(within(sidebar).getByRole('link', { name: 'Library' }));

    const followingSection = await screen.findByRole('region', { name: 'Following' });
    expect(within(followingSection).getByRole('link', { name: 'Luna Collective' })).toBeVisible();

    // Fault rule on DELETE -> optimistic unfollow rolls back cleanly
    addMockFaultRule({
      method: 'DELETE',
      pathPrefix: '/library/following/artists/demo-artist-001',
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Service busy',
      once: true,
    });

    await user.click(
      within(followingSection).getByRole('button', { name: 'Unfollow Luna Collective' }),
    );
    expect(await screen.findByText(/Unable to update follow status: Service busy/i)).toBeVisible();
    expect(getMockState().followedArtists).toHaveLength(1);

    // Successful unfollow removes artist from Following section
    await user.click(
      within(followingSection).getByRole('button', { name: 'Unfollow Luna Collective' }),
    );
    expect(deleteSpy).toHaveBeenCalledWith('/library/following/artists/demo-artist-001');
    await waitFor(() => {
      expect(screen.queryByRole('region', { name: 'Following' })).not.toBeInTheDocument();
    });
    expect(getMockState().followedArtists).toHaveLength(0);
  });

  it('hides Follow button on own Creator artist page and displays follower count in Creator Studio', async () => {
    const creator = setMockAuthenticatedUser({
      id: '770e8400-e29b-41d4-a716-446655440009',
      displayName: 'Studio Owner',
      role: 'CREATOR',
      csrfToken: 'csrf_creator_follow_test',
    })!;
    setCsrfToken(creator.csrfToken);

    const state = getMockState();
    state.artists.unshift({
      id: 'creator-owned-artist',
      name: 'Studio Owner Sound',
      bio: 'Own creator artist profile',
      coverUrl: '/assets/covers/melofy-02.svg',
      status: 'PUBLISHED',
      ownerUserId: creator.id,
      followerCount: 12,
    });

    const ownArtistRender = renderApp('/artist/creator-owned-artist');
    expect(await screen.findByRole('heading', { name: 'Studio Owner Sound' })).toBeInTheDocument();
    expect(screen.getByText(/12 followers/i)).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Follow Studio Owner Sound/i }),
    ).not.toBeInTheDocument();
    ownArtistRender.unmount();

    renderApp('/studio');
    expect(await screen.findByText('Followers')).toBeInTheDocument();
    expect(await screen.findByText('12')).toBeInTheDocument();
  });
});
