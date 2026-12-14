import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { QuickSearchBar, addSearchHistory } from '../src/features/search/index.js';
import { api } from '../src/shared/services/index.js';
import { clearMockFaultRules, resetMockApiState } from './helpers/mocks/index.js';

function LocationOutput() {
  const location = useLocation();
  return (
    <output data-testid="quick-search-location">{`${location.pathname}${location.search}`}</output>
  );
}

function renderQuickSearch(initialEntry = '/') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders>
        <QuickSearchBar />
        <LocationOutput />
        <Routes>
          <Route path="*" element={null} />
        </Routes>
      </AppProviders>
    </MemoryRouter>,
  );
}

describe('QuickSearchBar history & live suggestions', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
    window.localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('shows recent search history on focus, supports removing/clearing, and navigates on click', async () => {
    const user = userEvent.setup();
    addSearchHistory(null, 'Midnight');
    addSearchHistory(null, 'Luna');

    renderQuickSearch('/');

    const input = screen.getByRole('searchbox', {
      name: 'Quick search tracks, albums, and artists',
    });
    await user.click(input);

    const panel = await screen.findByRole('region', {
      name: 'Search history and suggestions',
    });
    expect(within(panel).getByText('Recent searches')).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'Luna' })).toBeInTheDocument();
    expect(within(panel).getByRole('button', { name: 'Midnight' })).toBeInTheDocument();

    await user.click(
      within(panel).getByRole('button', { name: 'Remove "Luna" from search history' }),
    );
    expect(within(panel).queryByRole('button', { name: 'Luna' })).not.toBeInTheDocument();

    await user.click(within(panel).getByRole('button', { name: 'Midnight' }));
    await waitFor(() => {
      expect(screen.getByTestId('quick-search-location')).toHaveTextContent('/search?q=Midnight');
    });

    await user.click(input);
    const panelAfter = await screen.findByRole('region', {
      name: 'Search history and suggestions',
    });
    await user.click(within(panelAfter).getByRole('button', { name: 'Clear all' }));
    expect(within(panelAfter).getByText('No recent searches yet.')).toBeInTheDocument();
  });

  it('shows instant 1-char local suggestions without calling /music/search and live API suggestions at >= 2 chars', async () => {
    const user = userEvent.setup();
    const apiGetSpy = vi.spyOn(api, 'get');
    addSearchHistory(null, 'Midnight Echo');

    renderQuickSearch('/');

    const input = screen.getByRole('searchbox', {
      name: 'Quick search tracks, albums, and artists',
    });
    await user.click(input);
    await user.type(input, 'M');

    const panel = await screen.findByRole('region', {
      name: 'Search history and suggestions',
    });
    expect(within(panel).getByRole('button', { name: 'Midnight Echo' })).toBeInTheDocument();
    expect(
      apiGetSpy.mock.calls.some(
        ([url]) => typeof url === 'string' && url.includes('/music/search'),
      ),
    ).toBe(false);

    await user.type(input, 'id');

    await waitFor(() => {
      expect(
        apiGetSpy.mock.calls.some(
          ([url]) => typeof url === 'string' && url.includes('/music/search'),
        ),
      ).toBe(true);
    });

    expect(await within(panel).findByText('Tracks')).toBeInTheDocument();
    expect(await within(panel).findByText('Midnight Dreams')).toBeInTheDocument();

    const searchFooter = within(panel).getByRole('button', { name: 'Search for "Mid"' });
    await user.click(searchFooter);

    await waitFor(() => {
      expect(screen.getByTestId('quick-search-location')).toHaveTextContent('/search?q=Mid');
    });
    expect(window.localStorage.getItem('melofy_search_history_guest')).toContain('"Mid"');

    // Selecting an artist suggestion saves a rich history item with artwork/label
    await user.click(input);
    await user.type(input, 'Lu');
    const artistItem = await within(
      await screen.findByRole('region', { name: 'Search history and suggestions' }),
    ).findByText('Luna Collective');
    await user.click(artistItem);
    await waitFor(() => {
      expect(screen.getByTestId('quick-search-location')).toHaveTextContent(
        '/artist/demo-artist-001',
      );
    });

    await user.click(input);
    const panelRich = await screen.findByRole('region', {
      name: 'Search history and suggestions',
    });
    expect(within(panelRich).getByRole('button', { name: 'Luna Collective' })).toBeInTheDocument();
    expect(within(panelRich).getByText('Artist')).toBeInTheDocument();
  });
});
