import { MELOFY_LIMITS } from '@melofy/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosHeaders } from 'axios';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { notify } from '../src/shared/components/index.js';
import { apiClient, clearCsrfToken, setCsrfToken } from '../src/shared/services/index.js';
import {
  addMockFaultRule,
  clearMockFaultRules,
  contractMockAdapter,
  getMockState,
  resetMockApiState,
  setMockAuthenticatedUser,
} from './helpers/mocks/index.js';

function renderConnected(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );
}

describe('A17 Playlist track add, remove, and reorder', () => {
  const playlistId = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
    clearCsrfToken();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearCsrfToken();
    clearMockFaultRules();
    resetMockApiState();
  });

  it('prompts Guest users to sign in instead of mutating playlists when clicking Add to playlist', async () => {
    const user = userEvent.setup();
    const adapterSpy = vi.fn(contractMockAdapter);
    apiClient.defaults.adapter = adapterSpy;

    renderConnected('/album/demo-album-001');

    await user.click(
      await screen.findByRole('button', { name: 'More actions for Midnight Dreams' }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Add to playlist' }));

    const dialog = screen.getByRole('dialog', { name: 'Add to playlist' });
    expect(
      within(dialog).getByText('Sign in required to save tracks to playlists'),
    ).toBeInTheDocument();
    expect(within(dialog).getByRole('link', { name: 'Sign in' })).toHaveAttribute(
      'href',
      '/login?returnTo=%2Falbum%2Fdemo-album-001',
    );
    expect(adapterSpy.mock.calls.some(([cfg]) => cfg.url?.includes('/playlists'))).toBe(false);
  });

  it('adds a track from Album and Search into a playlist and handles duplicate 409, version 409 refresh, and 422 limit', async () => {
    const user = userEvent.setup();
    const authUser = setMockAuthenticatedUser({
      csrfToken: 'csrf_a17_test_token',
    });
    setCsrfToken(authUser?.csrfToken ?? null);

    const adapterSpy = vi.fn(contractMockAdapter);
    apiClient.defaults.adapter = adapterSpy;
    const toastSpy = vi.spyOn(notify, 'success');

    // 1. Add a track not yet in Study Session from SearchPage
    renderConnected('/search?q=Soft%20Echoes&type=track');

    await user.click(await screen.findByRole('button', { name: 'More actions for Slow Motion' }));
    await user.click(screen.getByRole('menuitem', { name: 'Add to playlist' }));

    const dialog = screen.getByRole('dialog', { name: 'Add to playlist' });
    await user.click(await within(dialog).findByRole('button', { name: /Study Session/i }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Add to playlist' })).not.toBeInTheDocument();
    });
    expect(toastSpy).toHaveBeenCalledWith('Added "Slow Motion" to "Study Session".');

    const postAdd = adapterSpy.mock.calls.find(
      ([cfg]) =>
        (cfg.method ?? '').toUpperCase() === 'POST' &&
        cfg.url === `/playlists/${playlistId}/tracks`,
    );
    expect(JSON.parse(String(postAdd?.[0].data))).toEqual({
      trackId: 'demo-track-008',
      version: 0,
    });
    expect(AxiosHeaders.from(postAdd?.[0].headers).get('X-CSRF-Token')).toBe('csrf_a17_test_token');

    // 2. Trigger 409 TRACK_ALREADY_IN_PLAYLIST when re-adding demo-track-008
    await user.click(screen.getByRole('button', { name: 'More actions for Slow Motion' }));
    await user.click(screen.getByRole('menuitem', { name: 'Add to playlist' }));
    const dupDialog = screen.getByRole('dialog', { name: 'Add to playlist' });
    await user.click(await within(dupDialog).findByRole('button', { name: /Study Session/i }));

    expect(await within(dupDialog).findByRole('alert')).toHaveTextContent(
      '"Slow Motion" is already in "Study Session".',
    );

    // 3. Simulate 409 VERSION_CONFLICT while modal is open, click Refresh playlists, then trigger 422 TRACK_LIMIT_REACHED
    getMockState().playlists[0]!.version = 9;
    await user.click(within(dupDialog).getByRole('button', { name: /Study Session/i }));
    expect(await within(dupDialog).findByRole('alert')).toHaveTextContent('was updated elsewhere');

    await user.click(within(dupDialog).getByRole('button', { name: 'Refresh playlists' }));
    await waitFor(() => {
      expect(within(dupDialog).queryByRole('alert')).not.toBeInTheDocument();
    });

    addMockFaultRule({
      method: 'POST',
      pathPrefix: `/playlists/${playlistId}/tracks`,
      status: 422,
      code: 'TRACK_LIMIT_REACHED',
      message: 'Playlist track limit reached',
      once: true,
    });

    await user.click(within(dupDialog).getByRole('button', { name: /Study Session/i }));
    expect(await within(dupDialog).findByRole('alert')).toHaveTextContent(
      `reached the maximum of ${MELOFY_LIMITS.MAX_TRACKS_PER_PLAYLIST} tracks.`,
    );
  });

  it('reorders tracks via accessible Up/Down controls, removes a track with X-Playlist-Version, and auto-refreshes on 409 conflict', async () => {
    const user = userEvent.setup();
    const authUser = setMockAuthenticatedUser({
      csrfToken: 'csrf_a17_playlist_token',
    });
    setCsrfToken(authUser?.csrfToken ?? null);

    const adapterSpy = vi.fn(contractMockAdapter);
    apiClient.defaults.adapter = adapterSpy;

    renderConnected(`/playlist/${playlistId}`);
    expect(await screen.findByRole('heading', { name: 'Study Session' })).toBeInTheDocument();

    const moveFirstUp = screen.getByRole('button', {
      name: 'Move Midnight Dreams up from position 1',
    });
    const moveLastDown = screen.getByRole('button', {
      name: 'Move Ocean Lights down from position 3',
    });
    expect(moveFirstUp).toBeDisabled();
    expect(moveLastDown).toBeDisabled();

    // Move track 2 ("Purple Horizon") up via keyboard Enter
    const moveSecondUp = screen.getByRole('button', {
      name: 'Move Purple Horizon up from position 2',
    });
    moveSecondUp.focus();
    await user.keyboard('{Enter}');

    expect(
      await screen.findByRole('button', { name: 'Move Purple Horizon up from position 1' }),
    ).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Move Midnight Dreams down from position 2' }),
    ).toBeEnabled();
    expect(screen.getByText('v1')).toBeInTheDocument();

    const reorderCall = adapterSpy.mock.calls.find(
      ([cfg]) =>
        (cfg.method ?? '').toUpperCase() === 'PATCH' &&
        cfg.url === `/playlists/${playlistId}/tracks/reorder`,
    );
    expect(JSON.parse(String(reorderCall?.[0].data))).toEqual({
      itemIds: [
        '22222222-2222-4222-8222-222222222202',
        '22222222-2222-4222-8222-222222222201',
        '22222222-2222-4222-8222-222222222203',
      ],
      version: 0,
    });

    // Simulate 409 conflict before Move down -> auto-refreshes with notice
    getMockState().playlists[0]!.version = 4;
    await user.click(
      screen.getByRole('button', { name: 'Move Midnight Dreams down from position 2' }),
    );
    expect(
      await screen.findByText(/Playlist order was updated elsewhere\. Automatically reloaded/),
    ).toBeInTheDocument();
    expect(screen.getByText('v4')).toBeInTheDocument();

    // Remove track ("Purple Horizon") -> sends DELETE with ?version=4 and bumps to v5 via X-Playlist-Version
    await user.click(screen.getByRole('button', { name: 'Remove Purple Horizon from playlist' }));

    await waitFor(() => {
      expect(screen.queryByText('Purple Horizon')).not.toBeInTheDocument();
    });
    expect(screen.getByText('v5')).toBeInTheDocument();
    expect(screen.getAllByText('2 tracks')).toHaveLength(2);
  });
});
