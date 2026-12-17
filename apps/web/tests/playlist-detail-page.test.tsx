import type { PlaylistDetailDto } from '@melofy/shared';
import { cleanup, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosHeaders } from 'axios';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PlaylistPage } from '../src/features/playlist/index.js';
import { MelofyToaster, notify } from '../src/shared/components/index.js';
import { api, apiClient, clearCsrfToken, setCsrfToken } from '../src/shared/services/index.js';
import {
  addMockFaultRule,
  clearMockFaultRules,
  contractMockAdapter,
  getMockState,
  resetMockApiState,
  setMockAuthenticatedUser,
} from './helpers/mocks/index.js';

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="playlist-location">{location.pathname}</output>;
}

function makePlaylist(id: string, name: string, trackCount: number): PlaylistDetailDto {
  const tracks = getMockState()
    .tracks.slice(0, trackCount)
    .map((track, index) => ({
      itemId: `99999999-9999-4999-8999-${String(index + 1).padStart(12, '0')}`,
      position: index,
      addedAt: '2026-12-06T00:00:00.000Z',
      track,
    }));

  return {
    id,
    name,
    description: `${name} mix`,
    version: 0,
    createdAt: '2026-12-06T00:00:00.000Z',
    updatedAt: '2026-12-06T00:00:00.000Z',
    tracks,
  };
}

function renderPlaylistRoute(initialEntry: string, props: Parameters<typeof PlaylistPage>[0] = {}) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <MelofyToaster />
      <LocationProbe />
      <Routes>
        <Route path="/playlist/:id" element={<PlaylistPage {...props} />} />
        <Route path="/library" element={<h1>Your Library Stub</h1>} />
        <Route path="/search" element={<h1>Search Stub</h1>} />
      </Routes>
    </MemoryRouter>,
  );
}

describe('A16 Playlist detail edit and delete', () => {
  const playlistId = '11111111-1111-4111-8111-111111111111';

  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
    const user = setMockAuthenticatedUser({
      csrfToken: 'csrf_playlist_detail_token',
    });
    setCsrfToken(user?.csrfToken ?? null);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearCsrfToken();
    clearMockFaultRules();
    resetMockApiState();
  });

  it('loads playlist detail with 2x2 mosaic, metadata, total duration, Play all, and track playback', async () => {
    const user = userEvent.setup();
    const onPlayAll = vi.fn();
    const onPlayTrack = vi.fn();

    getMockState().playlists = [makePlaylist(playlistId, 'Mosaic Sessions', 4)];

    renderPlaylistRoute(`/playlist/${playlistId}`, { onPlayAll, onPlayTrack });

    expect(await screen.findByRole('heading', { name: 'Mosaic Sessions' })).toBeInTheDocument();
    expect(screen.getByTestId('playlist-cover-mosaic')).toBeInTheDocument();
    const headerRegion = screen.getByRole('region', { name: 'Mosaic Sessions' });
    expect(within(headerRegion).getByText('4 tracks')).toBeInTheDocument();
    expect(within(headerRegion).getByText('Updated Dec 6, 2026')).toBeInTheDocument();
    expect(within(headerRegion).getByText('Mosaic Sessions mix')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Play all' }));
    expect(onPlayAll).toHaveBeenCalledTimes(1);
    expect(onPlayAll.mock.calls[0]?.[0]).toHaveLength(4);

    const firstTrack = getMockState().playlists[0]!.tracks[0]!.track;
    await user.click(screen.getByRole('button', { name: `Play ${firstTrack.title}` }));
    expect(onPlayTrack).toHaveBeenCalledWith(firstTrack, expect.any(Array));
  });

  it('shows accessible loading skeleton and recovers cleanly from 500 retry', async () => {
    const user = userEvent.setup();

    let resolveGet!: (val: PlaylistDetailDto) => void;
    const realGet = api.get.bind(api);
    const getSpy = vi.spyOn(api, 'get').mockImplementation((url, config) => {
      if (url === `/playlists/${playlistId}`) {
        return new Promise((resolve) => {
          resolveGet = resolve as (val: PlaylistDetailDto) => void;
        }) as ReturnType<typeof api.get>;
      }
      return realGet(url, config);
    });

    renderPlaylistRoute(`/playlist/${playlistId}`);
    expect(screen.getByRole('status', { name: 'Loading playlist' })).toHaveAttribute(
      'aria-busy',
      'true',
    );

    getSpy.mockRestore();
    resolveGet(getMockState().playlists[0]!);
    expect(await screen.findByRole('heading', { name: 'Study Session' })).toBeInTheDocument();

    cleanup();
    addMockFaultRule({
      method: 'GET',
      pathPrefix: `/playlists/${playlistId}`,
      status: 500,
      code: 'INTERNAL_ERROR',
      message: 'Backend unavailable',
      once: true,
    });

    renderPlaylistRoute(`/playlist/${playlistId}`);
    expect(
      await screen.findByRole('heading', { name: 'Unable to load playlist' }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByRole('heading', { name: 'Study Session' })).toBeInTheDocument();
  });

  it('edits playlist metadata with PATCH, validates empty name, and sends optimistic version + CSRF', async () => {
    const user = userEvent.setup();
    const adapterSpy = vi.fn(contractMockAdapter);
    apiClient.defaults.adapter = adapterSpy;
    const toastSpy = vi.spyOn(notify, 'success');

    renderPlaylistRoute(`/playlist/${playlistId}`);
    expect(await screen.findByRole('heading', { name: 'Study Session' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit details' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit playlist details' });

    const nameInput = within(dialog).getByLabelText(/Playlist name/i);
    await user.clear(nameInput);
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Playlist name is required.');

    await user.type(nameInput, 'Evening Ambient');
    const descInput = within(dialog).getByLabelText('Description');
    await user.clear(descInput);
    await user.type(descInput, 'Warm analog synths');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(
        screen.queryByRole('dialog', { name: 'Edit playlist details' }),
      ).not.toBeInTheDocument();
    });

    expect(await screen.findByRole('heading', { name: 'Evening Ambient' })).toBeInTheDocument();
    expect(screen.getByText('Warm analog synths')).toBeInTheDocument();
    expect(screen.getByText('v1')).toBeInTheDocument();
    expect(toastSpy).toHaveBeenCalledWith('Updated playlist "Evening Ambient".');

    const patchCall = adapterSpy.mock.calls.find(
      ([cfg]) =>
        (cfg.method ?? '').toUpperCase() === 'PATCH' && cfg.url === `/playlists/${playlistId}`,
    );
    expect(patchCall).toBeDefined();
    expect(JSON.parse(String(patchCall?.[0].data))).toEqual({
      name: 'Evening Ambient',
      description: 'Warm analog synths',
      version: 0,
    });
    expect(AxiosHeaders.from(patchCall?.[0].headers).get('X-CSRF-Token')).toBe(
      'csrf_playlist_detail_token',
    );
  });

  it('handles 409 VERSION_CONFLICT in edit modal with one-click Refresh playlist and recovers cleanly', async () => {
    const user = userEvent.setup();

    renderPlaylistRoute(`/playlist/${playlistId}`);
    expect(await screen.findByRole('heading', { name: 'Study Session' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit details' }));
    const dialog = screen.getByRole('dialog', { name: 'Edit playlist details' });

    // Simulate concurrent edit incrementing server version & name
    const serverPlaylist = getMockState().playlists[0]!;
    serverPlaylist.version = 2;
    serverPlaylist.name = 'Study Session Remote';

    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'This playlist was updated elsewhere.',
    );

    const refreshBtn = within(dialog).getByRole('button', { name: 'Refresh playlist' });
    await user.click(refreshBtn);

    await waitFor(() => {
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    });

    const nameInput = within(dialog).getByLabelText(/Playlist name/i);
    expect(nameInput).toHaveValue('Study Session Remote');

    await user.clear(nameInput);
    await user.type(nameInput, 'Study Session Merged');
    await user.click(within(dialog).getByRole('button', { name: 'Save changes' }));

    expect(
      await screen.findByRole('heading', { name: 'Study Session Merged' }),
    ).toBeInTheDocument();
    expect(screen.getByText('v3')).toBeInTheDocument();
  });

  it('confirms playlist deletion with version, handles 409 conflict refresh, and navigates to /library on 204', async () => {
    const user = userEvent.setup();
    const adapterSpy = vi.fn(contractMockAdapter);
    apiClient.defaults.adapter = adapterSpy;

    renderPlaylistRoute(`/playlist/${playlistId}`);
    expect(await screen.findByRole('heading', { name: 'Study Session' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete playlist' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Delete playlist' });

    // Simulate remote version bump before user confirms delete
    getMockState().playlists[0]!.version = 1;
    await user.click(within(dialog).getByRole('button', { name: 'Delete playlist' }));

    expect(await within(dialog).findByRole('alert')).toHaveTextContent(
      'This playlist was updated elsewhere.',
    );
    await user.click(within(dialog).getByRole('button', { name: 'Refresh playlist' }));

    await waitFor(() => {
      expect(within(dialog).queryByRole('alert')).not.toBeInTheDocument();
    });

    await user.click(within(dialog).getByRole('button', { name: 'Delete playlist' }));

    expect(await screen.findByRole('heading', { name: 'Your Library Stub' })).toBeInTheDocument();
    expect(screen.getByTestId('playlist-location')).toHaveTextContent('/library');

    const deleteCalls = adapterSpy.mock.calls.filter(
      ([cfg]) =>
        (cfg.method ?? '').toUpperCase() === 'DELETE' && cfg.url === `/playlists/${playlistId}`,
    );
    expect(deleteCalls).toHaveLength(2);
    expect(deleteCalls[0]?.[0].params).toEqual({ version: 0 });
    expect(deleteCalls[1]?.[0].params).toEqual({ version: 1 });
    expect(AxiosHeaders.from(deleteCalls[1]?.[0].headers).get('X-CSRF-Token')).toBe(
      'csrf_playlist_detail_token',
    );
  });

  it('renders clean 404 PLAYLIST_NOT_FOUND recovery state linking back to /library', async () => {
    renderPlaylistRoute('/playlist/00000000-0000-4000-8000-000000000404');

    expect(await screen.findByRole('heading', { name: 'Playlist not found' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Back to library' })).toHaveAttribute(
      'href',
      '/library',
    );
  });
});
