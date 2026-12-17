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
    expect(
      screen.queryByRole('searchbox', { name: /Filter tracks by title, artist, or album/i }),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('button', { name: /Filter tracks by title, artist, or album/i }),
    );
    expect(
      screen.getByRole('searchbox', { name: /Filter tracks by title, artist, or album/i }),
    ).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('searchbox', { name: /Filter tracks by title, artist, or album/i }),
    ).not.toBeInTheDocument();

    expect(screen.getByTestId(`admin-track-plays-${firstTrack.id}`)).toHaveTextContent('1,480');

    // Hide first track
    await user.click(screen.getByRole('button', { name: `Hide ${firstTrack.title}` }));

    await waitFor(() => {
      expect(getMockState().tracks.find((t) => t.id === firstTrack.id)?.status).toBe('HIDDEN');
    });

    // Filter to Hidden -> sees first track -> Restore
    await user.click(screen.getByRole('button', { name: /Filter moderation tracks by status/i }));
    await user.click(screen.getByRole('menuitem', { name: 'Hidden' }));
    expect(await screen.findByText(firstTrack.title, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(screen.queryByText(secondTrack.title)).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: `Restore ${firstTrack.title}` }));
    await waitFor(() => {
      expect(getMockState().tracks.find((t) => t.id === firstTrack.id)?.status).toBe('PUBLISHED');
    });

    // Switch back to Published -> Delete second track permanently via ConfirmDialog
    await user.click(screen.getByRole('button', { name: /Filter moderation tracks by status/i }));
    await user.click(screen.getByRole('menuitem', { name: 'Published' }));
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

    const sidebar = screen.getByRole('complementary', { name: 'Primary sidebar' });
    expect(
      await within(sidebar).findByRole('link', { name: 'Track Moderation' }),
    ).toBeInTheDocument();
    expect(within(sidebar).getByRole('link', { name: 'Album Moderation' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('link', { name: 'Creator Requests' })).toBeInTheDocument();
    expect(within(sidebar).getByRole('link', { name: 'Users' })).toBeInTheDocument();
    expect(
      screen.queryByRole('tab', { name: /Track Moderation|Creator Requests|Users/i }),
    ).not.toBeInTheDocument();

    await user.click(within(sidebar).getByRole('link', { name: 'Creator Requests' }));

    // Approve Amber Echoes -> promotes Amber Listener to CREATOR
    expect(await screen.findByText('Amber Echoes')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Approve Amber Echoes' }));

    await waitFor(() => {
      expect(screen.queryByText('Amber Echoes')).not.toBeInTheDocument();
    });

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

    await user.click(
      screen.getByRole('button', { name: /Filter Creator applications by status/i }),
    );
    await user.click(screen.getByRole('menuitem', { name: 'Rejected' }));
    expect(await screen.findByText('LoFi Harbor')).toBeInTheDocument();
    expect(
      screen.getByText(/Please include sample audio links before reapplying/i),
    ).toBeInTheDocument();

    // Navigate to Users page -> verify Amber Listener was promoted and update Harbor Beats role
    await user.click(within(sidebar).getByRole('link', { name: 'Users' }));
    const usersSection = screen.getByRole('region', { name: 'Users & Roles' });
    expect(within(usersSection).getByText('Artist name')).toBeInTheDocument();
    expect(within(usersSection).getAllByText('Tracks').length).toBeGreaterThanOrEqual(1);
    expect(within(usersSection).getAllByText('Albums').length).toBeGreaterThanOrEqual(1);
    expect(within(usersSection).getAllByText('Role').length).toBeGreaterThanOrEqual(1);

    const amberRow = screen.getByTestId('admin-user-row-660e8400-e29b-41d4-a716-446655440001');
    expect(within(amberRow).getByText('Amber Echoes')).toBeInTheDocument();
    expect(within(amberRow).getByText('Amber Listener')).toBeInTheDocument();
    expect(within(amberRow).getByText('2')).toBeInTheDocument();
    expect(within(amberRow).getByText('1')).toBeInTheDocument();
    expect(within(amberRow).getByLabelText('Role for Amber Listener')).toHaveValue('CREATOR');

    // Change Harbor Beats role to CREATOR (only USER & CREATOR in dropdown; ADMIN omitted)
    const harborSelect = screen.getByLabelText('Role for Harbor Beats');
    expect(within(harborSelect).queryByRole('option', { name: 'ADMIN' })).not.toBeInTheDocument();
    await user.selectOptions(harborSelect, 'CREATOR');
    await waitFor(() => {
      expect(
        getMockState().adminUsers.find((u) => u.id === '660e8400-e29b-41d4-a716-446655440002')
          ?.role,
      ).toBe('CREATOR');
    });

    // ADMIN accounts are locked and always pinned first across All / Creator / User filters
    expect(screen.queryByLabelText('Role for Melofy Admin')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Locked ADMIN role for Melofy Admin')).toBeInTheDocument();

    const getOrderedRowTestIds = () =>
      screen.getAllByTestId(/^admin-user-row-/).map((el) => el.getAttribute('data-testid'));

    expect(getOrderedRowTestIds()[0]).toBe('admin-user-row-880e8400-e29b-41d4-a716-446655440003');

    await user.click(screen.getByRole('button', { name: /Filter users by role/i }));
    await user.click(screen.getByRole('menuitem', { name: 'Creator' }));
    expect(getOrderedRowTestIds()[0]).toBe('admin-user-row-880e8400-e29b-41d4-a716-446655440003');
    expect(
      screen.getByTestId('admin-user-row-660e8400-e29b-41d4-a716-446655440002'),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Filter users by role/i }));
    await user.click(screen.getByRole('menuitem', { name: 'User' }));
    expect(getOrderedRowTestIds()[0]).toBe('admin-user-row-880e8400-e29b-41d4-a716-446655440003');
    expect(
      screen.queryByTestId('admin-user-row-660e8400-e29b-41d4-a716-446655440002'),
    ).not.toBeInTheDocument();

    // Clicking a user navigates to their detail page
    await user.click(screen.getByRole('button', { name: /Filter users by role/i }));
    await user.click(screen.getByRole('menuitem', { name: 'All' }));
    await user.click(
      within(screen.getByTestId('admin-user-row-660e8400-e29b-41d4-a716-446655440001')).getByRole(
        'link',
        { name: /Amber Echoes/i },
      ),
    );
    expect(
      await screen.findByRole('heading', { name: 'Amber Echoes', level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText('Latest Creator Application')).toBeInTheDocument();
    await user.click(screen.getByRole('link', { name: /Back to users/i }));
    expect(await screen.findByRole('heading', { name: 'Users', level: 1 })).toBeInTheDocument();
  });

  it('moderates albums cleanly: lists albums, inspects album details & tracks, hides/restores, and deletes with ConfirmDialog', async () => {
    const user = userEvent.setup();
    setMockAuthenticatedUser({
      id: '880e8400-e29b-41d4-a716-446655440003',
      displayName: 'Melofy Admin',
      role: 'ADMIN',
      csrfToken: 'csrf_admin_album_token',
    });

    const firstAlbum = getMockState().albums[0]!;
    renderAdminApp('/admin');

    const sidebar = screen.getByRole('complementary', { name: 'Primary sidebar' });
    const albumNavLink = await within(sidebar).findByRole('link', {
      name: /Album Moderation|Kiểm duyệt album/i,
    });
    await user.click(albumNavLink);

    const row = await screen.findByTestId(`admin-album-row-${firstAlbum.id}`);
    expect(
      screen.queryByRole('searchbox', {
        name: /Filter albums by title or artist|Tìm theo tên album hoặc nghệ sĩ/i,
      }),
    ).not.toBeInTheDocument();
    await user.click(
      screen.getByRole('button', {
        name: /Filter albums by title or artist|Tìm theo tên album hoặc nghệ sĩ/i,
      }),
    );
    expect(
      screen.getByRole('searchbox', {
        name: /Filter albums by title or artist|Tìm theo tên album hoặc nghệ sĩ/i,
      }),
    ).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(within(row).getByText(firstAlbum.title)).toBeInTheDocument();

    await user.click(
      within(row).getByRole('button', {
        name: new RegExp(`(?:View details|Xem chi tiết) ${firstAlbum.title}`),
      }),
    );

    expect(await screen.findByRole('heading', { name: firstAlbum.title })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /Album tracks|Danh sách các bài nhạc/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: `Hide album ${firstAlbum.title}` }));
    expect(
      await screen.findByRole('button', { name: `Restore album ${firstAlbum.title}` }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: `Restore album ${firstAlbum.title}` }));
    expect(
      await screen.findByRole('button', { name: `Hide album ${firstAlbum.title}` }),
    ).toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: `Delete album permanently ${firstAlbum.title}` }),
    );
    const confirmModal = screen.getByRole('alertdialog');
    await user.click(within(confirmModal).getByRole('button', { name: /Delete permanently/i }));

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Album Moderation|Kiểm duyệt album/i }),
      ).toBeInTheDocument();
    });
    expect(screen.queryByTestId(`admin-album-row-${firstAlbum.id}`)).not.toBeInTheDocument();
  });
});
