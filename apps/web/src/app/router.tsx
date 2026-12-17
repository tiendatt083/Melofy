import { lazy } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, Route, Routes } from 'react-router-dom';
import type { AdminSection } from '../features/admin/pages/AdminConsolePage.js';
import type { StudioSection } from '../features/creator/pages/CreatorStudioPage.js';
import { HomePage } from '../features/home/index.js';
import { useLikedSongs } from '../features/library/context/LikedSongsContext.js';
import {
  useDiscoveryPlayback,
  usePlayerActions,
  usePlayerState,
} from '../features/player/index.js';
import { useAddToPlaylist } from '../features/playlist/context/AddToPlaylistContext.js';
import { AuthLayout, MainLayout } from '../layouts/index.js';
import { AuthGuard, RoleGuard, useAuthSession } from '../shared/navigation/AuthGuard.js';

const SearchPage = lazy(() =>
  import('../features/search/pages/SearchPage.js').then((m) => ({ default: m.SearchPage })),
);
const ArtistPage = lazy(() =>
  import('../features/artist/pages/ArtistPage.js').then((m) => ({ default: m.ArtistPage })),
);
const ArtistsDirectoryPage = lazy(() =>
  import('../features/artist/pages/ArtistsDirectoryPage.js').then((m) => ({
    default: m.ArtistsDirectoryPage,
  })),
);
const AlbumPage = lazy(() =>
  import('../features/album/pages/AlbumPage.js').then((m) => ({ default: m.AlbumPage })),
);
const AlbumsDirectoryPage = lazy(() =>
  import('../features/album/pages/AlbumsDirectoryPage.js').then((m) => ({
    default: m.AlbumsDirectoryPage,
  })),
);
const QueuePage = lazy(() =>
  import('../features/queue/pages/QueuePage.js').then((m) => ({ default: m.QueuePage })),
);
const TopMusicPage = lazy(() =>
  import('../features/top-music/pages/TopMusicPage.js').then((m) => ({
    default: m.TopMusicPage,
  })),
);
const LibraryPage = lazy(() =>
  import('../features/library/pages/LibraryPage.js').then((m) => ({ default: m.LibraryPage })),
);
const LikedSongsPage = lazy(() =>
  import('../features/library/pages/LikedSongsPage.js').then((m) => ({
    default: m.LikedSongsPage,
  })),
);
const PlaylistPage = lazy(() =>
  import('../features/playlist/pages/PlaylistPage.js').then((m) => ({
    default: m.PlaylistPage,
  })),
);
const RecentlyPlayedPage = lazy(() =>
  import('../features/history/pages/RecentlyPlayedPage.js').then((m) => ({
    default: m.RecentlyPlayedPage,
  })),
);
const SettingsPage = lazy(() =>
  import('../features/settings/pages/SettingsPage.js').then((m) => ({ default: m.SettingsPage })),
);
const AdminArtistDetailPage = lazy(() =>
  import('../features/creator/pages/AdminArtistDetailPage.js').then((m) => ({
    default: m.AdminArtistDetailPage,
  })),
);
const CreatorStudioPage = lazy(() =>
  import('../features/creator/pages/CreatorStudioPage.js').then((m) => ({
    default: m.CreatorStudioPage,
  })),
);
const AdminConsolePage = lazy(() =>
  import('../features/admin/pages/AdminConsolePage.js').then((m) => ({
    default: m.AdminConsolePage,
  })),
);
const AdminUserDetailPage = lazy(() =>
  import('../features/admin/pages/AdminUserDetailPage.js').then((m) => ({
    default: m.AdminUserDetailPage,
  })),
);
const LoginPage = lazy(() =>
  import('../features/auth/pages/LoginPage.js').then((m) => ({ default: m.LoginPage })),
);
const OAuthResultPage = lazy(() =>
  import('../features/auth/pages/OAuthResultPage.js').then((m) => ({
    default: m.OAuthResultPage,
  })),
);

function NotFoundPage() {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[var(--melofy-bg)] px-6 text-center text-[var(--melofy-text)]">
      <h1 className="text-3xl font-bold">{isVi ? 'Không tìm thấy trang' : 'Page not found'}</h1>
      <p className="mt-2 text-sm text-[var(--melofy-muted)]">
        {isVi
          ? 'Đường dẫn bạn yêu cầu không tồn tại trong Melofy.'
          : 'The requested route does not exist in Melofy.'}
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
      >
        {t('common.backHome')}
      </Link>
    </main>
  );
}

function useIsAdminRole(): boolean {
  const { status, user } = useAuthSession();
  return status === 'authenticated' && user?.role === 'ADMIN';
}

function ConnectedHomePage() {
  const isAdmin = useIsAdminRole();
  const { playTrack, playAlbum } = useDiscoveryPlayback();
  const { openAddToPlaylist } = useAddToPlaylist();
  const { likedTrackIds, toggleLike } = useLikedSongs();
  return (
    <HomePage
      onPlayTrack={playTrack}
      onPlayAlbum={playAlbum}
      onAddTrackToPlaylist={isAdmin ? undefined : openAddToPlaylist}
      likedTrackIds={isAdmin ? undefined : likedTrackIds}
      onToggleLikeTrack={isAdmin ? undefined : (track) => void toggleLike(track)}
    />
  );
}

function ConnectedSearchPage() {
  const isAdmin = useIsAdminRole();
  const { playTrack, playAlbum } = useDiscoveryPlayback();
  const { openAddToPlaylist } = useAddToPlaylist();
  const { likedTrackIds, toggleLike } = useLikedSongs();
  return (
    <SearchPage
      onPlayTrack={playTrack}
      onPlayAlbum={playAlbum}
      onAddTrackToPlaylist={isAdmin ? undefined : openAddToPlaylist}
      likedTrackIds={isAdmin ? undefined : likedTrackIds}
      onToggleLikeTrack={isAdmin ? undefined : (track) => void toggleLike(track)}
    />
  );
}

function ConnectedArtistPage() {
  const isAdmin = useIsAdminRole();
  const { playTrack, playAlbum } = useDiscoveryPlayback();
  const { openAddToPlaylist } = useAddToPlaylist();
  const { likedTrackIds, toggleLike } = useLikedSongs();
  return (
    <ArtistPage
      onPlayTrack={playTrack}
      onPlayAlbum={playAlbum}
      onAddTrackToPlaylist={isAdmin ? undefined : openAddToPlaylist}
      likedTrackIds={isAdmin ? undefined : likedTrackIds}
      onToggleLikeTrack={isAdmin ? undefined : (track) => void toggleLike(track)}
      canFollow={!isAdmin}
    />
  );
}

function ConnectedAlbumPage() {
  const isAdmin = useIsAdminRole();
  const { playTrack, playAlbumTracks } = useDiscoveryPlayback();
  const { openAddToPlaylist } = useAddToPlaylist();
  const { likedTrackIds, toggleLike } = useLikedSongs();
  return (
    <AlbumPage
      onPlayTrack={playTrack}
      onPlayAlbum={playAlbumTracks}
      onAddTrackToPlaylist={isAdmin ? undefined : openAddToPlaylist}
      likedTrackIds={isAdmin ? undefined : likedTrackIds}
      onToggleLikeTrack={isAdmin ? undefined : (track) => void toggleLike(track)}
    />
  );
}

function ConnectedAlbumsDirectoryPage() {
  const { playAlbum } = useDiscoveryPlayback();
  return <AlbumsDirectoryPage onPlayAlbum={playAlbum} />;
}

function ConnectedPlaylistPage() {
  const { playTrack, playAlbumTracks } = useDiscoveryPlayback();
  const { activeTrack, isPlaying } = usePlayerState();
  const { likedTrackIds, toggleLike } = useLikedSongs();
  return (
    <PlaylistPage
      onPlayAll={playAlbumTracks}
      onPlayTrack={playTrack}
      likedTrackIds={likedTrackIds}
      onToggleLikeTrack={(track) => void toggleLike(track)}
      activeTrackId={activeTrack?.id ?? null}
      isPlayerPlaying={isPlaying}
    />
  );
}

function ConnectedLikedSongsPage() {
  const { playTrack, playAlbumTracks } = useDiscoveryPlayback();
  const playerActions = usePlayerActions();
  const { activeTrack, isPlaying } = usePlayerState();
  const { openAddToPlaylist } = useAddToPlaylist();
  return (
    <LikedSongsPage
      onPlayAll={playAlbumTracks}
      onShufflePlay={(tracks) => {
        if (tracks.length === 0) return;
        const shuffled = [...tracks].sort(() => Math.random() - 0.5);
        playerActions.setQueue(shuffled, { startIndex: 0, autoplay: true });
      }}
      onPlayTrack={playTrack}
      onAddTrackToPlaylist={openAddToPlaylist}
      activeTrackId={activeTrack?.id ?? null}
      isPlayerPlaying={isPlaying}
    />
  );
}

function ConnectedRecentlyPlayedPage() {
  const { playTrack } = useDiscoveryPlayback();
  const { activeTrack, isPlaying } = usePlayerState();
  const { openAddToPlaylist } = useAddToPlaylist();
  const { likedTrackIds, toggleLike } = useLikedSongs();
  return (
    <RecentlyPlayedPage
      onPlayTrack={playTrack}
      onAddTrackToPlaylist={openAddToPlaylist}
      likedTrackIds={likedTrackIds}
      onToggleLikeTrack={(track) => void toggleLike(track)}
      activeTrackId={activeTrack?.id ?? null}
      isPlayerPlaying={isPlaying}
    />
  );
}

function ConnectedTopMusicPage() {
  const isAdmin = useIsAdminRole();
  const { playTrack, playAlbumTracks } = useDiscoveryPlayback();
  const playerActions = usePlayerActions();
  const { activeTrack, isPlaying } = usePlayerState();
  const { openAddToPlaylist } = useAddToPlaylist();
  const { likedTrackIds, toggleLike } = useLikedSongs();
  return (
    <TopMusicPage
      onPlayAll={playAlbumTracks}
      onPlayTrack={playTrack}
      onAddToQueue={(track) => {
        playerActions.addToQueue(track, 'end');
      }}
      onAddTrackToPlaylist={isAdmin ? undefined : openAddToPlaylist}
      likedTrackIds={isAdmin ? undefined : likedTrackIds}
      onToggleLikeTrack={isAdmin ? undefined : (track) => void toggleLike(track)}
      activeTrackId={activeTrack?.id ?? null}
      isPlayerPlaying={isPlaying}
    />
  );
}

function ConnectedCreatorStudioPage({ section = 'artist' }: { section?: StudioSection }) {
  const { playTrack } = useDiscoveryPlayback();
  const { activeTrack, isPlaying } = usePlayerState();
  return (
    <CreatorStudioPage
      section={section}
      onPlayTrack={playTrack}
      activeTrackId={activeTrack?.id ?? null}
      isPlayerPlaying={isPlaying}
    />
  );
}

function ConnectedAdminArtistDetailPage() {
  const { playTrack } = useDiscoveryPlayback();
  const { activeTrack, isPlaying } = usePlayerState();
  return (
    <AdminArtistDetailPage
      onPlayTrack={playTrack}
      activeTrackId={activeTrack?.id ?? null}
      isPlayerPlaying={isPlaying}
    />
  );
}

function ConnectedAdminConsolePage({ section }: { section: AdminSection }) {
  const { playTrack } = useDiscoveryPlayback();
  const { activeTrack, isPlaying } = usePlayerState();
  return (
    <AdminConsolePage
      section={section}
      onPlayTrack={playTrack}
      activeTrackId={activeTrack?.id ?? null}
      isPlayerPlaying={isPlaying}
    />
  );
}

function ConnectedAdminUserDetailPage() {
  const { playTrack } = useDiscoveryPlayback();
  const { activeTrack, isPlaying } = usePlayerState();
  return (
    <AdminUserDetailPage
      onPlayTrack={playTrack}
      activeTrackId={activeTrack?.id ?? null}
      isPlayerPlaying={isPlaying}
    />
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route path="/" element={<ConnectedHomePage />} />
        <Route path="/search" element={<ConnectedSearchPage />} />
        <Route path="/albums" element={<ConnectedAlbumsDirectoryPage />} />
        <Route path="/artists" element={<ArtistsDirectoryPage />} />
        <Route path="/artist/:id" element={<ConnectedArtistPage />} />
        <Route path="/album/:id" element={<ConnectedAlbumPage />} />
        <Route path="/queue" element={<QueuePage />} />
        <Route path="/top" element={<ConnectedTopMusicPage />} />
        <Route path="/settings" element={<SettingsPage />} />

        <Route element={<AuthGuard />}>
          <Route element={<RoleGuard allowedRoles={['USER', 'CREATOR']} />}>
            <Route path="/library" element={<LibraryPage />} />
            <Route path="/liked" element={<ConnectedLikedSongsPage />} />
            <Route path="/playlist/:id" element={<ConnectedPlaylistPage />} />
            <Route path="/recently-played" element={<ConnectedRecentlyPlayedPage />} />
          </Route>

          <Route element={<RoleGuard allowedRoles={['CREATOR', 'ADMIN']} />}>
            <Route path="/studio" element={<ConnectedCreatorStudioPage section="artist" />} />
          </Route>

          <Route element={<RoleGuard allowedRoles={['CREATOR']} />}>
            <Route path="/studio/artist" element={<Navigate to="/studio" replace />} />
            <Route
              path="/studio/albums"
              element={<ConnectedCreatorStudioPage section="albums" />}
            />
            <Route
              path="/studio/upload"
              element={<ConnectedCreatorStudioPage section="upload" />}
            />
            <Route
              path="/studio/tracks"
              element={<ConnectedCreatorStudioPage section="tracks" />}
            />
          </Route>

          <Route element={<RoleGuard allowedRoles={['ADMIN']} />}>
            <Route path="/studio/artists/:id" element={<ConnectedAdminArtistDetailPage />} />
            <Route path="/admin" element={<Navigate to="/admin/tracks" replace />} />
            <Route path="/admin/tracks" element={<ConnectedAdminConsolePage section="tracks" />} />
            <Route path="/admin/albums" element={<ConnectedAdminConsolePage section="albums" />} />
            <Route
              path="/admin/creator-requests"
              element={<ConnectedAdminConsolePage section="creatorRequests" />}
            />
            <Route path="/admin/users" element={<ConnectedAdminConsolePage section="users" />} />
            <Route path="/admin/users/:id" element={<ConnectedAdminUserDetailPage />} />
          </Route>
        </Route>
      </Route>

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/auth/result" element={<OAuthResultPage />} />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
