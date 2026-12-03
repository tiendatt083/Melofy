import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { getApiBaseUrl } from '../src/shared/config/env.js';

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
  it('renders home shell with demo mode indicators and shared catalog counts', () => {
    renderAtRoute('/');

    expect(screen.getByRole('heading', { name: 'Music for every mood.' })).toBeInTheDocument();
    expect(screen.getByText('Demo Mode')).toBeInTheDocument();
    expect(screen.getAllByText('SIMULATION · NO AUDIO').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('28')).toBeInTheDocument();
    expect(screen.getByText('8')).toBeInTheDocument();
  });

  it('renders deep-linked scaffold routes directly', () => {
    renderAtRoute('/search');
    expect(screen.getByRole('heading', { name: 'Search' })).toBeInTheDocument();

    renderAtRoute('/queue');
    expect(screen.getByRole('heading', { name: 'Play Queue' })).toBeInTheDocument();
  });

  it('renders 404 page on unknown routes and navigates back home', async () => {
    const user = userEvent.setup();
    renderAtRoute('/unknown-route');

    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: 'Back home' }));
    expect(screen.getByRole('heading', { name: 'Music for every mood.' })).toBeInTheDocument();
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
