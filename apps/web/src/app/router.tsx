import { DEMO_ALBUMS, DEMO_TRACKS } from '@melofy/shared';
import { Link, Route, Routes } from 'react-router-dom';
import { AlbumPage } from '../features/album/index.js';
import { ArtistPage } from '../features/artist/index.js';
import { LoginPage, OAuthResultPage } from '../features/auth/index.js';
import { HomePage } from '../features/home/index.js';
import { LibraryPage } from '../features/library/index.js';
import { useDiscoveryPlayback, usePlayerState } from '../features/player/index.js';
import { PlaylistPage, useAddToPlaylist } from '../features/playlist/index.js';
import { QueuePage } from '../features/queue/index.js';
import { SearchPage } from '../features/search/index.js';
import { ThemeSegmentedControl } from '../features/settings/index.js';
import { AuthLayout, MainLayout } from '../layouts/index.js';
import { Badge, SectionHeader } from '../shared/components/index.js';
import { getApiBaseUrl } from '../shared/config/env.js';
import { AuthGuard, RoleGuard } from '../shared/navigation/AuthGuard.js';

interface ShellRouteViewProps {
  title: string;
  description: string;
  routePath: string;
  eyebrow?: string;
}

function ShellRouteView({
  title,
  description,
  routePath,
  eyebrow = 'Melofy Workspace',
}: ShellRouteViewProps) {
  const apiBase = getApiBaseUrl();

  return (
    <div className="space-y-6">
      <SectionHeader
        as="h1"
        eyebrow={eyebrow}
        title={title}
        subtitle={description}
        action={<Badge tone="demo">Route {routePath}</Badge>}
      />

      <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
        <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4">
          <dt className="text-[var(--melofy-muted)]">Catalog Tracks</dt>
          <dd className="mt-1 text-lg font-semibold">{DEMO_TRACKS.length}</dd>
        </div>
        <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4">
          <dt className="text-[var(--melofy-muted)]">Catalog Albums</dt>
          <dd className="mt-1 text-lg font-semibold">{DEMO_ALBUMS.length}</dd>
        </div>
        <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4">
          <dt className="text-[var(--melofy-muted)]">API Proxy Base</dt>
          <dd className="mt-1 font-mono text-sm">{apiBase}</dd>
        </div>
      </dl>
    </div>
  );
}

function NotFoundPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center bg-[var(--melofy-bg)] px-6 text-center text-[var(--melofy-text)]">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-2 text-sm text-[var(--melofy-muted)]">
        The requested route does not exist in Melofy.
      </p>
      <Link
        to="/"
        className="mt-6 inline-flex min-h-11 items-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
      >
        Back home
      </Link>
    </main>
  );
}

function ConnectedHomePage() {
  const { playTrack, playAlbum } = useDiscoveryPlayback();
  const { openAddToPlaylist } = useAddToPlaylist();
  return (
    <HomePage
      onPlayTrack={playTrack}
      onPlayAlbum={playAlbum}
      onAddTrackToPlaylist={openAddToPlaylist}
    />
  );
}

function ConnectedSearchPage() {
  const { playTrack, playAlbum } = useDiscoveryPlayback();
  const { openAddToPlaylist } = useAddToPlaylist();
  return (
    <SearchPage
      onPlayTrack={playTrack}
      onPlayAlbum={playAlbum}
      onAddTrackToPlaylist={openAddToPlaylist}
    />
  );
}

function ConnectedArtistPage() {
  const { playTrack, playAlbum } = useDiscoveryPlayback();
  const { openAddToPlaylist } = useAddToPlaylist();
  return (
    <ArtistPage
      onPlayTrack={playTrack}
      onPlayAlbum={playAlbum}
      onAddTrackToPlaylist={openAddToPlaylist}
    />
  );
}

function ConnectedAlbumPage() {
  const { playTrack, playAlbumTracks } = useDiscoveryPlayback();
  const { openAddToPlaylist } = useAddToPlaylist();
  return (
    <AlbumPage
      onPlayTrack={playTrack}
      onPlayAlbum={playAlbumTracks}
      onAddTrackToPlaylist={openAddToPlaylist}
    />
  );
}

function ConnectedPlaylistPage() {
  const { playTrack, playAlbumTracks } = useDiscoveryPlayback();
  const { activeTrack, isPlaying } = usePlayerState();
  return (
    <PlaylistPage
      onPlayAll={playAlbumTracks}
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
        <Route path="/artist/:id" element={<ConnectedArtistPage />} />
        <Route path="/album/:id" element={<ConnectedAlbumPage />} />
        <Route path="/queue" element={<QueuePage />} />
        <Route
          path="/top"
          element={
            <ShellRouteView
              eyebrow="Charts"
              title="Top Music"
              description="Public Top tracks and artists ranked by real plays (full UI in A20)."
              routePath="/top"
            />
          }
        />

        <Route element={<AuthGuard />}>
          <Route path="/library" element={<LibraryPage />} />
          <Route
            path="/liked"
            element={
              <ShellRouteView
                eyebrow="Your Library"
                title="Liked Songs"
                description="Saved favorite tracks (full UI in A18)."
                routePath="/liked"
              />
            }
          />
          <Route path="/playlist/:id" element={<ConnectedPlaylistPage />} />
          <Route
            path="/recently-played"
            element={
              <ShellRouteView
                eyebrow="Your Activity"
                title="Recently Played"
                description="Playback history log (full UI in A19)."
                routePath="/recently-played"
              />
            }
          />
          <Route
            path="/settings"
            element={
              <div className="space-y-6">
                <ShellRouteView
                  eyebrow="Your Music Space"
                  title="Settings"
                  description="Theme, account preferences, and Creator role request (full UI in A21)."
                  routePath="/settings"
                />
                <section className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5">
                  <h2 className="text-base font-semibold">Appearance</h2>
                  <p className="mt-1 mb-4 text-sm text-[var(--melofy-muted)]">
                    Choose your preferred theme.
                  </p>
                  <ThemeSegmentedControl />
                </section>
              </div>
            }
          />

          <Route element={<RoleGuard allowedRoles={['CREATOR', 'ADMIN']} />}>
            <Route
              path="/studio"
              element={
                <ShellRouteView
                  eyebrow="Creator Studio"
                  title="Creator Studio"
                  description="Artist profile, album manager, and audio upload workspace (full UI in A22)."
                  routePath="/studio"
                />
              }
            />
          </Route>

          <Route element={<RoleGuard allowedRoles={['ADMIN']} />}>
            <Route
              path="/admin"
              element={
                <ShellRouteView
                  eyebrow="Administration"
                  title="Admin Console"
                  description="Track moderation, Creator approval requests, and user roles (full UI in A23)."
                  routePath="/admin"
                />
              }
            />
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
