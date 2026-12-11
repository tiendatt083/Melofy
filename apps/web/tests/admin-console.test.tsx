import { DEMO_TRACKS } from '@melofy/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { clearCsrfToken } from '../src/shared/services/index.js';
import {
  clearMockFaultRules,
  getMockState,
  resetMockApiState,
  setMockAuthenticatedUser,
} from './helpers/mocks/index.js';

function renderAdminApp(initialEntry = '/admin') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );
}

describe('A23 Admin Moderation & RBAC UI (/admin)', () => {
  beforeEach(() => {
    resetMockApiState();
    clearMockFaultRules();
    clearCsrfToken();
    window.localStorage.clear();
    window.sessionStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    clearCsrfToken();
  });

  it('denies USER and CREATOR roles from accessing /admin', async () => {
    setMockAuthenticatedUser({
      displayName: 'Listener User',
      role: 'USER',
    });

    const firstRender = renderAdminApp('/admin');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(
      screen.getByText(/Your account role \(USER\) does not have permission/i),
    ).toBeInTheDocument();
    firstRender.unmount();

    setMockAuthenticatedUser({
      displayName: 'Creator User',
      role: 'CREATOR',
    });
    renderAdminApp('/admin');
    expect(await screen.findByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    expect(
      screen.getByText(/Your account role \(CREATOR\) does not have permission/i),
    ).toBeInTheDocument();
  });

  it('moderates tracks cleanly: filters, hides, restores, and permanently deletes with ConfirmDialog', async () => {
    const user = userEvent.setup();
    setMockAuthenticatedUser({
      id: '880e8400-e29b-41d4-a716-446655440003',
      displayName: 'Melofy Admin',
      role: 'ADMIN',
      csrfToken: 'csrf_admin_moderation',
    });

    renderAdminApp('/admin');

    const firstTrack = DEMO_TRACKS[0]!;
    const secondTrack = DEMO_TRACKS[1]!;

    expect(await screen.findByText(firstTrack.title, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.getByTestId(`admin-track-plays-${firstTrack.id}`)).toHaveTextContent(
      '1,480 plays',
    );

    // Hide first track
    await user.click(screen.getByRole('button', { name: `Hide ${firstTrack.title}` }));

    await waitFor(() => {
      expect(getMockState().tracks.find((t) => t.id === firstTrack.id)?.status).toBe('HIDDEN');
    });

    // Filter to Hidden -> sees first track -> Restore
    await user.click(screen.getByRole('tab', { name: 'Hidden' }));
    expect(await screen.findByText(firstTrack.title, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByText(secondTrack.title)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: `Restore ${firstTrack.title}` }));
    await waitFor(() => {
      expect(getMockState().tracks.find((t) => t.id === firstTrack.id)?.status).toBe('PUBLISHED');
    });

    // Switch back to Published -> Delete second track permanently via ConfirmDialog
    await user.click(screen.getByRole('tab', { name: 'Published' }));
    expect(await screen.findByText(secondTrack.title)).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: `Delete permanently ${secondTrack.title}` }),
    );
    const confirmDialog = screen.getByRole('alertdialog');
    await user.click(within(confirmDialog).getByRole('button', { name: 'Delete permanently' }));

    await waitFor(() => {
      expect(screen.queryByText(secondTrack.title)).not.toBeInTheDocument();
    });
  });

  it('approves & rejects Creator requests, updates user roles, and handles self-demotion guard cleanly', async () => {
    const user = userEvent.setup();
    setMockAuthenticatedUser({
      id: '880e8400-e29b-41d4-a716-446655440003',
      displayName: 'Melofy Admin',
      role: 'ADMIN',
      csrfToken: 'csrf_admin_governance',
    });

    renderAdminApp('/admin');

    await user.click(await screen.findByRole('tab', { name: 'Creator Requests & Users' }));

    // Approve Amber Echoes -> promotes Amber Listener to CREATOR
    expect(await screen.findByText('Amber Echoes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve Amber Echoes' }));

    await waitFor(() => {
      expect(screen.queryByText('Amber Echoes')).not.toBeInTheDocument();
    });
    const amberRow = screen.getByTestId('admin-user-row-660e8400-e29b-41d4-a716-446655440001');
    expect(within(amberRow).getByLabelText('Role for Amber Listener')).toHaveValue('CREATOR');

    // Reject LoFi Harbor with note
    await user.click(screen.getByRole('button', { name: 'Reject LoFi Harbor' }));
    await user.type(
      screen.getByLabelText(/review note/i),
      'Please include sample audio links before reapplying.',
    );
    await user.click(screen.getByRole('button', { name: 'Confirm rejection' }));

    await waitFor(() => {
      expect(screen.queryByText('LoFi Harbor')).not.toBeInTheDocument();
    });

    await user.click(screen.getByRole('tab', { name: 'Rejected' }));
    expect(await screen.findByText('LoFi Harbor')).toBeInTheDocument();
    expect(
      screen.getByText(/Please include sample audio links before reapplying/i),
    ).toBeInTheDocument();

    // Change Harbor Beats role to CREATOR
    const harborSelect = screen.getByLabelText('Role for Harbor Beats');
    await user.selectOptions(harborSelect, 'CREATOR');
    await waitFor(() => {
      expect(
        getMockState().adminUsers.find((u) => u.id === '660e8400-e29b-41d4-a716-446655440002')
          ?.role,
      ).toBe('CREATOR');
    });

    // Attempt self-demotion on Melofy Admin -> surfaces 409 error alert & keeps ADMIN
    const selfSelect = screen.getByLabelText('Role for Melofy Admin') as HTMLSelectElement;
    await user.selectOptions(selfSelect, 'USER');

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Admins cannot demote their own account',
    );
    expect(selfSelect.value).toBe('ADMIN');
  });
});
