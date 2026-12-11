import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { getApiBaseUrl } from '../src/shared/config/env.js';
import { resetMockApiState } from './helpers/mocks/index.js';

function renderAtRoute(initialEntry: string) {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );
}

describe('A01 frontend scaffold', () => {
  beforeEach(() => {
    resetMockApiState();
  });

  afterEach(() => {
    resetMockApiState();
  });

  it('renders home shell with role badge, audio player bar, and home sections', async () => {
    renderAtRoute('/');

    expect(
      await screen.findByRole('heading', { name: 'Music for every mood.' }),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('complementary', { name: 'Primary sidebar' })).getByText('Guest'),
    ).toBeInTheDocument();
    expect(screen.getByText('Melofy Audio Player')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Discover albums' })).toBeInTheDocument();
  });

  it('renders deep-linked scaffold routes directly', async () => {
    renderAtRoute('/search');
    expect(await screen.findByRole('heading', { name: 'Search' })).toBeInTheDocument();

    renderAtRoute('/queue');
    expect(await screen.findByRole('heading', { name: 'Play queue' })).toBeInTheDocument();
  });

  it('renders 404 page on unknown routes and navigates back home', async () => {
    const user = userEvent.setup();
    renderAtRoute('/unknown-route');

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Back home' }));
    expect(
      await screen.findByRole('heading', { name: 'Music for every mood.' }),
    ).toBeInTheDocument();
  });

  it('validates API base URL config with safe fallback on invalid inputs', () => {
    expect(getApiBaseUrl()).toBe('/api/v1');
    expect(getApiBaseUrl(' /api/v1/ ')).toBe('/api/v1');
    expect(getApiBaseUrl('')).toBe('/api/v1');
    expect(getApiBaseUrl('//evil.example/api')).toBe('/api/v1');
    expect(getApiBaseUrl('https://evil.example/api')).toBe('/api/v1');
    expect(getApiBaseUrl('/api/v1 invalid')).toBe('/api/v1');
  });
});
