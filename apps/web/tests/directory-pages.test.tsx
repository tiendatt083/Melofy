import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AlbumsDirectoryPage } from '../src/features/album/pages/AlbumsDirectoryPage.js';
import { ArtistsDirectoryPage } from '../src/features/artist/pages/ArtistsDirectoryPage.js';
import { clearMockFaultRules, resetMockApiState } from './helpers/mocks/index.js';

describe('Public /albums and /artists directory pages', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('renders all public albums, supports filtering by query, and triggers onPlayAlbum', async () => {
    const user = userEvent.setup();
    const onPlayAlbum = vi.fn();

    render(
      <MemoryRouter initialEntries={['/albums']}>
        <Routes>
          <Route path="/albums" element={<AlbumsDirectoryPage onPlayAlbum={onPlayAlbum} />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Discover albums' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Velvet Nights' })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Play Velvet Nights' }));
    expect(onPlayAlbum).toHaveBeenCalledTimes(1);
    expect(onPlayAlbum.mock.calls[0]?.[0].id).toBe('demo-album-001');

    const filterInput = screen.getByRole('searchbox', { name: 'Filter albums by title or artist' });
    await user.type(filterInput, 'Daydream');
    await waitFor(() => {
      expect(screen.queryByRole('link', { name: 'Velvet Nights' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: 'Daydream' })).toBeInTheDocument();
  });

  it('renders all public artists and filters by artist name', async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={['/artists']}>
        <Routes>
          <Route path="/artists" element={<ArtistsDirectoryPage />} />
        </Routes>
      </MemoryRouter>,
    );

    expect(await screen.findByRole('heading', { name: 'Featured artists' })).toBeInTheDocument();
    expect(await screen.findByRole('link', { name: 'Luna Collective' })).toBeInTheDocument();

    const filterInput = screen.getByRole('searchbox', { name: 'Filter artists by name' });
    await user.type(filterInput, 'Solstice');
    await waitFor(() => {
      expect(screen.queryByRole('link', { name: 'Luna Collective' })).not.toBeInTheDocument();
    });
    expect(screen.getByRole('link', { name: 'Solstice' })).toBeInTheDocument();
  });
});
