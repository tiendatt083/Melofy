import { DEMO_ALBUMS, DEMO_TRACKS, sanitizeReturnTo } from '@melofy/shared';
import { Link, Route, Routes, useSearchParams } from 'react-router-dom';
import { ThemeSegmentedControl } from '../features/settings/index.js';
import { AuthLayout, MainLayout } from '../layouts/index.js';
import { Badge, SectionHeader } from '../shared/components/index.js';
import { getApiBaseUrl } from '../shared/config/env.js';
import { AuthGuard } from '../shared/navigation/AuthGuard.js';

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
          <dt className="text-[var(--melofy-muted)]">Demo Tracks</dt>
          <dd className="mt-1 text-lg font-semibold">{DEMO_TRACKS.length}</dd>
        </div>
        <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4">
          <dt className="text-[var(--melofy-muted)]">Demo Albums</dt>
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

function SearchShellView() {
  const [params] = useSearchParams();
  const query = params.get('q') ?? '';
  const description = query
    ? `Search placeholder for query "${query}" (debounced discovery implemented in A07).`
    : 'Debounced demo/gated search route placeholder (implemented in A07).';

  return (
    <ShellRouteView
      eyebrow="Discover"
      title="Search"
      description={description}
      routePath="/search"
    />
  );
}

function LoginShellView() {
  const [params] = useSearchParams();
  const returnTo = sanitizeReturnTo(params.get('returnTo'));

  return (
    <div className="space-y-6 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-6">
      <div>
        <h2 className="text-2xl font-bold">Welcome back.</h2>
        <p className="mt-1 text-sm text-[var(--melofy-muted)]">
          Sign in flows (Google, gated Spotify, and demo entry) arrive in A14.
        </p>
        <p className="mt-2 font-mono text-xs text-[var(--melofy-muted)]">
          Safe returnTo: {returnTo}
        </p>
      </div>

      <Link
        to={returnTo === '/' || returnTo.startsWith('/library') ? '/' : returnTo}
        className="inline-flex min-h-11 w-full items-center justify-center rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] px-4 text-sm font-medium text-[var(--melofy-text)] hover:border-[var(--melofy-accent)]"
      >
        Try Demo Mode
      </Link>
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

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route
          path="/"
          element={
            <ShellRouteView
              eyebrow="Find your frequency"
              title="Music for every mood."
              description="App shell and responsive navigation ready. Feature pages follow in A04–A22."
              routePath="/"
            />
          }
        />
        <Route path="/search" element={<SearchShellView />} />
        <Route
          path="/artist/:id"
          element={
            <ShellRouteView
              eyebrow="Demo Artist"
              title="Artist Detail"
              description="Artist discography and tracks route placeholder (implemented in A08)."
              routePath="/artist/:id"
            />
          }
        />
        <Route
          path="/album/:id"
          element={
            <ShellRouteView
              eyebrow="Demo Album"
              title="Album Detail"
              description="Album tracklist and demo play route placeholder (implemented in A09)."
              routePath="/album/:id"
            />
          }
        />
        <Route
          path="/queue"
          element={
            <ShellRouteView
              eyebrow="Demo Player"
              title="Play Queue"
              description="Simulation queue route placeholder (implemented in A12)."
              routePath="/queue"
            />
          }
        />

        <Route element={<AuthGuard />}>
          <Route
            path="/library"
            element={
              <ShellRouteView
                eyebrow="Your Library"
                title="Your Library"
                description="Personal demo playlists route placeholder (implemented in A15)."
                routePath="/library"
              />
            }
          />
          <Route
            path="/liked"
            element={
              <ShellRouteView
                eyebrow="Your Library"
                title="Liked Songs"
                description="Saved demo favorites route placeholder (implemented in A18)."
                routePath="/liked"
              />
            }
          />
          <Route
            path="/playlist/:id"
            element={
              <ShellRouteView
                eyebrow="Private Playlist"
                title="Playlist Detail"
                description="Playlist editor and track reorder route placeholder (implemented in A16–A17)."
                routePath="/playlist/:id"
              />
            }
          />
          <Route
            path="/recently-played"
            element={
              <ShellRouteView
                eyebrow="Your Activity"
                title="Recently Played"
                description="Simulated demo session history route placeholder (implemented in A19)."
                routePath="/recently-played"
              />
            }
          />
          <Route
            path="/top"
            element={
              <ShellRouteView
                eyebrow="Demo Data"
                title="Top Music"
                description="Demo sample rankings and gated Spotify top items route placeholder (implemented in A20)."
                routePath="/top"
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
                  description="Theme, account, and gated Spotify connection route placeholder (full account UI in A21)."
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
        </Route>
      </Route>

      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginShellView />} />
        <Route
          path="/auth/result"
          element={
            <ShellRouteView
              eyebrow="Authentication"
              title="Authentication Result"
              description="OAuth callback result handler placeholder (implemented in A14)."
              routePath="/auth/result"
            />
          }
        />
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
