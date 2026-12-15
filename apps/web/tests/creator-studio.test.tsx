import { MELOFY_LIMITS } from '@melofy/shared';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppProviders } from '../src/app/providers.js';
import { AppRoutes } from '../src/app/router.js';
import { api, clearCsrfToken } from '../src/shared/services/index.js';
import {
  clearMockFaultRules,
  getMockState,
  resetMockApiState,
  setMockAuthenticatedUser,
} from './helpers/mocks/index.js';

function renderStudioApp(initialEntry = '/studio') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AppProviders>
        <AppRoutes />
      </AppProviders>
    </MemoryRouter>,
  );
}

function seedCreatorWorkspace(creatorUserId: string) {
  const state = getMockState();
  state.artists.unshift({
    id: 'creator-artist-seeded',
    name: 'Seeded Creator Artist',
    bio: 'Initial seeded bio',
    coverUrl: null,
    ownerUserId: creatorUserId,
  });
  state.albums.unshift({
    id: 'creator-album-seeded',
    title: 'Seeded Creator Album',
    artistIds: ['creator-artist-seeded'],
    artistNames: ['Seeded Creator Artist'],
    coverUrl: null,
    releaseDate: '2026-12-01',
    totalTracks: 1,
    ownerUserId: creatorUserId,
  });
  state.tracks.unshift({
    id: 'creator-track-hidden',
    title: 'Moderated Draft',
    artistIds: ['creator-artist-seeded'],
    artistNames: ['Seeded Creator Artist'],
    albumId: 'creator-album-seeded',
    albumTitle: 'Seeded Creator Album',
    trackNumber: 1,
    durationMs: 95_000,
    audioUrl: '/api/v1/media/seed/moderated.mp3',
    coverUrl: null,
    playCount: 1250,
    status: 'HIDDEN',
    ownerUserId: creatorUserId,
    createdAt: '2026-12-02T00:00:00.000Z',
  });
}

describe('A22 Creator Studio UI (/studio)', () => {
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

  it('blocks standard USER role from /studio via RoleGuard', async () => {
    setMockAuthenticatedUser({
      displayName: 'Standard Listener',
      role: 'USER',
    });

    renderStudioApp('/studio');

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: 'Access denied' })).toBeInTheDocument();
    });
    expect(
      screen.getByText(/Your account role \(USER\) does not have permission/i),
    ).toBeInTheDocument();
  });

  it('validates cover size/type and creates Artist profile and Album for CREATOR', async () => {
    const user = userEvent.setup({ applyAccept: false });
    setMockAuthenticatedUser({
      id: '770e8400-e29b-41d4-a716-446655440002',
      displayName: 'Creator Owner',
      avatarUrl: 'https://cdn.example.com/creator-avatar.jpg',
      role: 'CREATOR',
      csrfToken: 'csrf_creator_studio_token',
    });

    const postSpy = vi.spyOn(api, 'post');
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:melofy-preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    renderStudioApp('/studio');

    expect(
      await screen.findByRole('heading', { name: 'Artist Profile', level: 1 }, { timeout: 4000 }),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'New artist' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Delete artist' })).not.toBeInTheDocument();
    expect(screen.queryByText('Artists')).not.toBeInTheDocument();
    expect(await screen.findByText('Followers')).toBeInTheDocument();

    // Read-only view displays user's account avatar initially inside Artist Profile circular frame
    const mainArea = screen.getByRole('main');
    expect(await within(mainArea).findByAltText('Creator Owner')).toHaveAttribute(
      'src',
      'https://cdn.example.com/creator-avatar.jpg',
    );
    expect(screen.queryByLabelText(/artist name/i)).not.toBeInTheDocument();

    // Clicking Create/Edit opens the Artist Profile popup modal
    await user.click(await screen.findByRole('button', { name: 'Create artist profile' }));
    const artistDialog = screen.getByRole('dialog');

    const oversizedCover = new File(
      [new Uint8Array(MELOFY_LIMITS.MAX_COVER_SIZE_BYTES + 10)],
      'huge-cover.png',
      { type: 'image/png' },
    );
    const artistCoverInput = within(artistDialog).getByLabelText(
      /choose artist avatar/i,
    ) as HTMLInputElement;
    await user.upload(artistCoverInput, oversizedCover);
    expect(await within(artistDialog).findByText(/exceeds the 2 MB limit/i)).toBeInTheDocument();

    const validCover = new File(['pngbytes'], 'artist-cover.png', { type: 'image/png' });
    await user.upload(artistCoverInput, validCover);
    expect(within(artistDialog).queryByText(/exceeds the 2 MB limit/i)).not.toBeInTheDocument();

    await user.type(within(artistDialog).getByLabelText(/artist name/i), 'Luna Studio');
    await user.type(
      within(artistDialog).getByLabelText(/artist bio/i),
      'Electronic & ambient composer.',
    );
    await user.click(within(artistDialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(postSpy).toHaveBeenCalledWith('/creator/artists', expect.any(FormData));
    });
    await waitFor(() => {
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    });
    expect(screen.getByText('Luna Studio')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Edit artist profile' })).toBeInTheDocument();

    const sidebar = within(screen.getByRole('complementary', { name: 'Primary sidebar' }));
    await user.click(sidebar.getByRole('link', { name: 'Albums' }));
    expect(await screen.findByRole('heading', { name: 'Albums', level: 1 })).toBeInTheDocument();
    expect(screen.queryByText('Followers')).not.toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Create album' })[0]!);
    await user.selectOptions(screen.getByLabelText('Artist'), getMockState().artists[0]!.id);
    await user.type(screen.getByLabelText('Album title'), 'Starlight EP');
    await user.type(screen.getByLabelText(/release date/i), '2026-12-08');

    const dialog = screen.getByRole('dialog');
    await user.click(within(dialog).getByRole('button', { name: 'Create album' }));

    expect(await screen.findByText('Starlight EP')).toBeInTheDocument();
    expect(screen.getByAltText('Starlight EP')).toHaveAttribute(
      'src',
      '/api/v1/media/covers/artist-cover.png',
    );
  });

  it('validates audio file format/size client-side and uploads standalone .mp3 multipart FormData without an album', async () => {
    const user = userEvent.setup({ applyAccept: false });
    setMockAuthenticatedUser({
      id: '770e8400-e29b-41d4-a716-446655440002',
      displayName: 'Creator Owner',
      avatarUrl: 'https://cdn.example.com/creator-account-avatar.jpg',
      role: 'CREATOR',
      csrfToken: 'csrf_creator_upload_token',
    });

    const postSpy = vi.spyOn(api, 'post');
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:melofy-audio-preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);

    renderStudioApp('/studio');

    const sidebar = within(screen.getByRole('complementary', { name: 'Primary sidebar' }));
    await user.click(await sidebar.findByRole('link', { name: 'Upload Track' }));
    expect(screen.queryByLabelText(/track number/i)).not.toBeInTheDocument();
    const audioInput = (await screen.findByLabelText(/audio file/i)) as HTMLInputElement;

    const badAudio = new File(['not audio'], 'notes.txt', { type: 'text/plain' });
    await user.upload(audioInput, badAudio);
    expect(
      await screen.findByText(/Only MP3, OGG, and WAV files are accepted/i),
    ).toBeInTheDocument();

    const tooBigAudio = new File(
      [new Uint8Array(MELOFY_LIMITS.MAX_AUDIO_SIZE_BYTES + 1)],
      'huge.mp3',
      { type: 'audio/mpeg' },
    );
    await user.upload(audioInput, tooBigAudio);
    expect(await screen.findByText(/exceeds the 15 MB limit/i)).toBeInTheDocument();

    const validMp3 = new File(['ID3mockdata'], 'velvet-signal.mp3', { type: 'audio/mpeg' });
    await user.upload(audioInput, validMp3);

    expect(screen.getByLabelText('Audio preview before upload')).toBeInTheDocument();
    const titleInput = screen.getByLabelText('Track title');
    await user.clear(titleInput);
    await user.type(titleInput, 'Velvet Signal');

    await user.click(screen.getByRole('button', { name: /upload & publish track/i }));

    await waitFor(() => {
      expect(screen.getByText('Track published live immediately')).toBeInTheDocument();
    });
    expect(screen.getByText(/as a standalone single/i)).toBeInTheDocument();

    const uploadCall = postSpy.mock.calls.find(([url]) => url === '/creator/tracks');
    expect(uploadCall).toBeTruthy();
    expect(uploadCall?.[1]).toBeInstanceOf(FormData);
    const submittedFormData = uploadCall?.[1] as FormData;
    expect(submittedFormData.get('title')).toBe('Velvet Signal');
    expect(submittedFormData.get('albumId')).toBeNull();
    expect(submittedFormData.get('audio')).toBeInstanceOf(File);

    const secondMp3 = new File(['ID3mockdata2'], 'aurora-pulse.mp3', { type: 'audio/mpeg' });
    await user.upload(audioInput, secondMp3);
    const titleInput2 = screen.getByLabelText('Track title');
    await user.clear(titleInput2);
    await user.type(titleInput2, 'Aurora Pulse');
    await user.click(screen.getByRole('button', { name: /upload & publish track/i }));
    await waitFor(() => {
      expect(screen.getByText(/“Aurora Pulse” is now PUBLISHED/i)).toBeInTheDocument();
    });

    await user.click(sidebar.getByRole('link', { name: 'My Tracks' }));
    expect(await screen.findByAltText('Velvet Signal')).toHaveAttribute(
      'src',
      'https://cdn.example.com/creator-account-avatar.jpg',
    );
    const rows = screen.getAllByTestId(/^creator-track-row-/);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]!).getByText('Aurora Pulse')).toBeInTheDocument();
    expect(within(rows[1]!).getByText('Velvet Signal')).toBeInTheDocument();
  }, 10_000);

  it('displays My Tracks playCount, HIDDEN by Admin badge, Edit modal, and ConfirmDialog delete', async () => {
    const user = userEvent.setup({ applyAccept: false });
    vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:edit-track-cover-preview');
    vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => undefined);
    const creator = setMockAuthenticatedUser({
      id: '770e8400-e29b-41d4-a716-446655440002',
      displayName: 'Creator Owner',
      role: 'CREATOR',
      csrfToken: 'csrf_creator_tracks_token',
    })!;
    seedCreatorWorkspace(creator.id);

    renderStudioApp('/studio');

    const sidebar = within(screen.getByRole('complementary', { name: 'Primary sidebar' }));
    await user.click(await sidebar.findByRole('link', { name: 'My Tracks' }));

    expect(screen.getByText('Moderated Draft')).toBeInTheDocument();
    expect(screen.getByText('HIDDEN by Admin')).toBeInTheDocument();
    expect(screen.getByTestId('creator-track-plays-creator-track-hidden')).toHaveTextContent(
      '1,250 plays',
    );

    await user.click(screen.getByRole('button', { name: 'Edit Moderated Draft' }));
    expect(
      screen.getByText(/This track is currently HIDDEN by Admin moderation/i),
    ).toBeInTheDocument();
    const editTitleInput = screen.getByLabelText('Track title');
    await user.clear(editTitleInput);
    await user.type(editTitleInput, 'Moderated Draft v2');
    const newTrackCover = new File(['pngbytes'], 'updated-track-cover.png', { type: 'image/png' });
    await user.upload(
      document.getElementById('edit-track-cover-input') as HTMLInputElement,
      newTrackCover,
    );
    await user.click(screen.getByRole('button', { name: 'Save track' }));

    await waitFor(() => {
      expect(screen.getByText('Moderated Draft v2')).toBeInTheDocument();
    });
    expect(screen.getByAltText('Moderated Draft v2')).toHaveAttribute(
      'src',
      '/api/v1/media/covers/updated-track-cover.png',
    );
    expect(screen.getByText('HIDDEN by Admin')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Delete Moderated Draft v2' }));
    const confirmModal = screen.getByRole('alertdialog');
    await user.click(within(confirmModal).getByRole('button', { name: 'Delete track' }));

    await waitFor(() => {
      expect(screen.queryByText('Moderated Draft v2')).not.toBeInTheDocument();
    });
  });

  it('renders Artists Directory at /studio for ADMIN and supports viewing, hiding, restoring, and deleting an artist', async () => {
    const user = userEvent.setup();
    setMockAuthenticatedUser({
      id: '880e8400-e29b-41d4-a716-446655440003',
      displayName: 'Melofy Admin',
      role: 'ADMIN',
      csrfToken: 'csrf_admin_artist_studio_token',
    });

    const firstArtist = getMockState().artists[0]!;
    renderStudioApp('/studio');

    expect(
      await screen.findByRole('heading', { name: /Artists Directory|Danh sách nghệ sĩ/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('tab', { name: /Upload Track|Tải nhạc lên/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('tab', { name: /My Tracks|Bài hát của tôi/i }),
    ).not.toBeInTheDocument();

    expect(
      screen.queryByRole('searchbox', { name: /Search artists by name|Tìm nghệ sĩ theo tên/i }),
    ).not.toBeInTheDocument();

    await user.click(
      screen.getByRole('button', { name: /Search artists by name|Tìm nghệ sĩ theo tên/i }),
    );
    const searchInput = screen.getByRole('searchbox', {
      name: /Search artists by name|Tìm nghệ sĩ theo tên/i,
    });
    expect(searchInput).toHaveFocus();
    await user.keyboard('{Escape}');
    expect(
      screen.queryByRole('searchbox', { name: /Search artists by name|Tìm nghệ sĩ theo tên/i }),
    ).not.toBeInTheDocument();

    const row = await screen.findByTestId(`admin-artist-row-${firstArtist.id}`);
    expect(within(row).getByText(firstArtist.name)).toBeInTheDocument();

    await user.click(within(row).getByRole('link', { name: /View|Xem/i }));

    expect(await screen.findByRole('heading', { name: firstArtist.name })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Albums|Danh sách album/i })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: /All tracks|Tất cả bài nhạc/i }),
    ).toBeInTheDocument();

    expect(
      screen.queryByRole('button', { name: /Edit artist|Chỉnh sửa nghệ sĩ/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: /Edit album|Chỉnh sửa album/i }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^(Edit|Chỉnh sửa)$/i })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Hide artist|Ẩn nghệ sĩ/i }));
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Show artist|Hiện nghệ sĩ/i })).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Delete artist|Xóa nghệ sĩ/i }));
    const confirmModal = screen.getByRole('alertdialog');
    await user.click(
      within(confirmModal).getByRole('button', { name: /Delete permanently|Xóa vĩnh viễn/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByRole('heading', { name: /Artists Directory|Danh sách nghệ sĩ/i }),
      ).toBeInTheDocument();
    });
    expect(screen.queryByTestId(`admin-artist-row-${firstArtist.id}`)).not.toBeInTheDocument();
  });

  it('selects tracks when creating an album and reorders or removes tracks when editing an album', async () => {
    const user = userEvent.setup();
    const creatorUserId = '770e8400-e29b-41d4-a716-446655440009';
    setMockAuthenticatedUser({
      id: creatorUserId,
      displayName: 'Album Organizer',
      role: 'CREATOR',
      csrfToken: 'csrf_album_track_picker_token',
    });
    seedCreatorWorkspace(creatorUserId);

    const state = getMockState();
    state.tracks.unshift({
      id: 'creator-track-single-a',
      title: 'Standalone Song A',
      artistIds: ['creator-artist-seeded'],
      artistNames: ['Seeded Creator Artist'],
      albumId: null,
      albumTitle: null,
      trackNumber: 1,
      durationMs: 110_000,
      audioUrl: '/api/v1/media/seed/single-a.mp3',
      coverUrl: null,
      playCount: 15,
      status: 'PUBLISHED',
      ownerUserId: creatorUserId,
      createdAt: '2026-12-03T00:00:00.000Z',
    });

    renderStudioApp('/studio');

    const sidebar = within(screen.getByRole('complementary', { name: 'Primary sidebar' }));
    await user.click(await sidebar.findByRole('link', { name: 'Albums' }));
    await user.click(await screen.findByRole('button', { name: /Create album/i }));

    await user.type(screen.getByLabelText('Album title'), 'Curated Collection');
    await user.click(screen.getByRole('button', { name: 'Add "Standalone Song A" to album' }));

    const selectedListCreate = screen.getByRole('list', { name: 'Selected album tracks' });
    expect(within(selectedListCreate).getByText('Standalone Song A')).toBeInTheDocument();

    const modalCreate = screen.getByRole('dialog');
    await user.click(within(modalCreate).getByRole('button', { name: 'Create album' }));

    await waitFor(() => {
      expect(screen.getByText('Curated Collection')).toBeInTheDocument();
    });
    const curatedCard = screen.getByText('Curated Collection').closest('article')!;
    expect(within(curatedCard).getByText('1 track')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Edit album Curated Collection' }));
    await user.click(screen.getByRole('button', { name: 'Add "Moderated Draft" to album' }));
    await user.click(screen.getByRole('button', { name: 'Move "Moderated Draft" up' }));

    const selectedListEdit = screen.getByRole('list', { name: 'Selected album tracks' });
    const orderedItems = within(selectedListEdit).getAllByRole('listitem');
    expect(orderedItems[0]).toHaveTextContent('Moderated Draft');
    expect(orderedItems[1]).toHaveTextContent('Standalone Song A');

    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(within(curatedCard).getByText('2 tracks')).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: 'Edit album Curated Collection' }));
    const reopenedList = screen.getByRole('list', { name: 'Selected album tracks' });
    const reopenedItems = within(reopenedList).getAllByRole('listitem');
    expect(reopenedItems[0]).toHaveTextContent('Moderated Draft');
    expect(reopenedItems[1]).toHaveTextContent('Standalone Song A');

    await user.click(screen.getByRole('button', { name: 'Remove "Standalone Song A" from album' }));
    await user.click(screen.getByRole('button', { name: 'Save changes' }));

    await waitFor(() => {
      expect(within(curatedCard).getByText('1 track')).toBeInTheDocument();
    });
    expect(
      getMockState().tracks.find((t) => t.id === 'creator-track-single-a')?.albumId,
    ).toBeNull();
    expect(getMockState().tracks.find((t) => t.id === 'creator-track-hidden')?.trackNumber).toBe(1);
  });

  it('uses Google login avatar for Artist Profile and updates account avatar when Artist cover changes', async () => {
    const user = userEvent.setup({ applyAccept: false });
    const googleAvatar = 'https://lh3.googleusercontent.com/a/melofy-creator-avatar';
    const creator = setMockAuthenticatedUser({
      id: '770e8400-e29b-41d4-a716-446655440012',
      displayName: 'Sing Dat',
      avatarUrl: googleAvatar,
      role: 'CREATOR',
      csrfToken: 'csrf_creator_avatar_sync',
    })!;
    seedCreatorWorkspace(creator.id);

    renderStudioApp('/studio');

    const artistAvatarImg = await screen.findByAltText('Seeded Creator Artist');
    expect(artistAvatarImg).toHaveAttribute('src', googleAvatar);
    expect(artistAvatarImg).toHaveAttribute('referrerPolicy', 'no-referrer');

    await user.click(screen.getByRole('button', { name: 'Edit artist profile' }));
    const editArtistDialog = screen.getByRole('dialog');
    const newAvatar = new File(['pngbytes'], 'fresh-avatar.png', { type: 'image/png' });
    await user.upload(within(editArtistDialog).getByLabelText(/Choose artist avatar/i), newAvatar);
    await user.click(within(editArtistDialog).getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(getMockState().authenticatedUser?.avatarUrl).toBe(
        '/api/v1/media/covers/fresh-avatar.png',
      );
      expect(getMockState().artists[0]?.coverUrl).toBe('/api/v1/media/covers/fresh-avatar.png');
    });
  });
});
