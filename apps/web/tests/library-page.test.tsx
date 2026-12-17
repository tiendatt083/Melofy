import { MELOFY_LIMITS, type PlaylistDetailDto } from '@melofy/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LibraryPage } from '../src/features/library/index.js';
import { MelofyToaster, notify } from '../src/shared/components/index.js';
import { AxiosHeaders } from 'axios';
import { api, apiClient, clearCsrfToken, setCsrfToken } from '../src/shared/services/index.js';
import {
  addMockFaultRule,
  clearMockFaultRules,
  contractMockAdapter,
  getMockState,
  resetMockApiState,
  setMockAuthenticatedUser,
} from './helpers/mocks/index.js';

function makePlaylist(id: string, name: string, trackCount = 0): PlaylistDetailDto {
  const tracks = getMockState()
    .tracks.slice(0, trackCount)
    .map((track, idx) => ({
      itemId: `99999999-9999-4999-8999-${id.slice(-4).padStart(4, '0')}${String(idx).padStart(8, '0')}`,
      position: idx,
      addedAt: '2026-12-05T00:00:00.000Z',
      track,
    }));

  return {
    id,
    name,
    description: `${name} description`,
    version: 0,
    createdAt: '2026-12-05T00:00:00.000Z',
    updatedAt: '2026-12-06T00:00:00.000Z',
    tracks,
  };
}

function renderLibraryPage(pageSize?: number) {
  return render(
    <MemoryRouter initialEntries={['/library']}>
      <MelofyToaster />
      <Routes>
        <Route path="/library" element={<LibraryPage pageSize={pageSize} />} />
        <Route path="/playlist/:id" element={<h1>Playlist Route Stub</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('A15 Library page and CreatePlaylistModal', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
    const user = setMockAuthenticatedUser({
      csrfToken: 'csrf_library_test_token',
    });
    setCsrfToken(user?.csrfToken ?? null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearCsrfToken();
    clearMockFaultRules();
    resetMockApiState();
  });

  it('shows loading skeleton, recovers from error retry, and paginates playlists with Load more', async () => {
    const user = userEvent.setup();

    getMockState().playlists = [
      makePlaylist('11111111-1111-4111-8111-000000000001', 'Morning Focus', 2),
      makePlaylist('11111111-1111-4111-8111-000000000002', 'Deep Work', 1),
      makePlaylist('11111111-1111-4111-8111-000000000003', 'Night Drive', 0),
    ];

    addMockFaultRule({
      method: 'GET',
      pathPrefix: '/playlists',
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Temporary library outage',
      once: true,
    });

    renderLibraryPage(2);

    expect(screen.getByRole('heading', { name: 'Your Library' })).toBeInTheDocument();
    expect(
      await screen.findByRole('heading', { name: 'Unable to load your library' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Temporary library outage')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Try again' }));

    expect(await screen.findByRole('link', { name: 'Morning Focus' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Deep Work' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Night Drive' })).not.toBeInTheDocument();

    const firstLink = screen.getByRole('link', { name: 'Morning Focus' });
    expect(firstLink).toHaveAttribute('href', '/playlist/11111111-1111-4111-8111-000000000001');
    expect(screen.getByText(/2 tracks · Updated Dec 6, 2026/)).toBeInTheDocument();
    expect(screen.getByText(/1 track · Updated Dec 6, 2026/)).toBeInTheDocument();

    const nightCardImg = screen.getByAltText('Morning Focus cover');
    expect(nightCardImg).toHaveAttribute('src', expect.stringContaining('/assets/covers/'));

    await user.click(screen.getByRole('button', { name: 'Load more' }));
    expect(await screen.findByRole('link', { name: 'Night Drive' })).toBeInTheDocument();
    expect(screen.getByAltText('Night Drive cover')).toHaveAttribute(
      'src',
      '/assets/covers/melofy-placeholder.svg',
    );
    expect(screen.queryByRole('button', { name: 'Load more' })).not.toBeInTheDocument();
  });

  it('shows accessible loading skeleton while initial /playlists request is pending', () => {
    vi.spyOn(api, 'getPaginated').mockImplementation(
      () => new Promise(() => undefined) as ReturnType<typeof api.getPaginated>,
    );

    renderLibraryPage();

    const loadingStatus = screen.getByRole('status', { name: 'Loading playlists' });
    expect(loadingStatus).toHaveAttribute('aria-busy', 'true');
  });

  it('renders clean empty state CTA when user has no playlists', async () => {
    const user = userEvent.setup();
    getMockState().playlists = [];

    renderLibraryPage();

    expect(await screen.findByRole('heading', { name: 'No playlists yet' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create playlist' }));

    expect(screen.getByRole('dialog', { name: 'Create playlist' })).toBeInTheDocument();
  });

  it('validates empty name client-side and creates playlist with CSRF header + toast', async () => {
    const user = userEvent.setup();
    const adapterSpy = vi.fn(contractMockAdapter);
    apiClient.defaults.adapter = adapterSpy;
    const toastSpy = vi.spyOn(notify, 'success');

    renderLibraryPage();
    expect(await screen.findByRole('link', { name: 'Study Session' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'New playlist' }));
    const dialog = screen.getByRole('dialog', { name: 'Create playlist' });

    const nameInput = within(dialog).getByLabelText(/Playlist name/i);
    await user.type(nameInput, '   ');
    await user.click(within(dialog).getByRole('button', { name: 'Create playlist' }));

    expect(within(dialog).getByRole('alert')).toHaveTextContent('Playlist name is required.');
    expect(
      adapterSpy.mock.calls.some(
        ([cfg]) => (cfg.method ?? '').toUpperCase() === 'POST' && cfg.url === '/playlists',
      ),
    ).toBe(false);

    await user.clear(nameInput);
    await user.type(nameInput, 'Chill Coding');
    await user.type(within(dialog).getByLabelText('Description'), 'Lo-fi ambient instrumental');
    await user.click(within(dialog).getByRole('button', { name: 'Create playlist' }));

    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Create playlist' })).not.toBeInTheDocument();
    });

    expect(await screen.findByRole('link', { name: 'Chill Coding' })).toBeInTheDocument();
    expect(toastSpy).toHaveBeenCalledWith('Created playlist "Chill Coding".');

    const postCall = adapterSpy.mock.calls.find(
      ([cfg]) => (cfg.method ?? '').toUpperCase() === 'POST' && cfg.url === '/playlists',
    );
    expect(postCall).toBeDefined();
    const headers = AxiosHeaders.from(postCall?.[0].headers);
    expect(headers.get('X-CSRF-Token')).toBe('csrf_library_test_token');
  });

  it('handles 422 PLAYLIST_LIMIT_REACHED and 400 VALIDATION_ERROR inline inside modal', async () => {
    const user = userEvent.setup();

    getMockState().playlists = Array.from(
      { length: MELOFY_LIMITS.MAX_PLAYLISTS_PER_USER },
      (_, idx) =>
        makePlaylist(`11111111-1111-4111-8111-${String(idx).padStart(12, '0')}`, `Mix ${idx}`),
    );

    renderLibraryPage();
    expect(await screen.findByRole('link', { name: 'Mix 0' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'New playlist' }));
    const dialog = screen.getByRole('dialog', { name: 'Create playlist' });

    await user.type(within(dialog).getByLabelText(/Playlist name/i), 'Overflow Playlist');
    await user.click(within(dialog).getByRole('button', { name: 'Create playlist' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      `You have reached the maximum of ${MELOFY_LIMITS.MAX_PLAYLISTS_PER_USER} playlists.`,
    );
    expect(screen.getByRole('dialog', { name: 'Create playlist' })).toBeInTheDocument();
    expect(within(dialog).getByLabelText(/Playlist name/i)).toHaveValue('Overflow Playlist');

    addMockFaultRule({
      method: 'POST',
      pathPrefix: '/playlists',
      status: 400,
      code: 'VALIDATION_ERROR',
      message: 'Playlist name contains invalid characters',
      once: true,
    });

    await user.click(within(dialog).getByRole('button', { name: 'Create playlist' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'Playlist name contains invalid characters',
    );
  });

  it('enforces keyboard focus trap and Escape restore inside CreatePlaylistModal', async () => {
    const user = userEvent.setup();

    renderLibraryPage();
    const triggerButton = await screen.findByRole('button', { name: 'New playlist' });
    await user.click(triggerButton);

    const dialog = screen.getByRole('dialog', { name: 'Create playlist' });
    const closeIconBtn = within(dialog).getByRole('button', { name: 'Close dialog' });
    const nameInput = within(dialog).getByLabelText(/Playlist name/i);
    const descInput = within(dialog).getByLabelText('Description');
    const cancelBtn = within(dialog).getByRole('button', { name: 'Cancel' });
    const submitBtn = within(dialog).getByRole('button', { name: 'Create playlist' });

    expect(closeIconBtn).toHaveFocus();

    await user.tab({ shift: true });
    expect(submitBtn).toHaveFocus();

    await user.tab();
    expect(closeIconBtn).toHaveFocus();

    await user.tab();
    expect(nameInput).toHaveFocus();

    await user.tab();
    expect(descInput).toHaveFocus();

    await user.tab();
    expect(cancelBtn).toHaveFocus();

    await user.tab();
    expect(submitBtn).toHaveFocus();

    await user.keyboard('{Escape}');
    await waitFor(() => {
      expect(screen.queryByRole('dialog', { name: 'Create playlist' })).not.toBeInTheDocument();
    });
    expect(triggerButton).toHaveFocus();
  });
});
