import { DEMO_ALBUMS, DEMO_TRACKS } from '@melofy/shared';
import { AudioLines } from 'lucide-react';
import { Link, Route, Routes } from 'react-router-dom';
import { getApiBaseUrl } from '../shared/config/env.js';

interface ScaffoldPageProps {
  title: string;
  description: string;
  routePath: string;
}

function ScaffoldPage({ title, description, routePath }: ScaffoldPageProps) {
  const apiBase = getApiBaseUrl();

  return (
    <div className="min-h-screen bg-[var(--melofy-bg)] text-[var(--melofy-text)]">
      <header className="border-b border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-6 py-4">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3 font-semibold tracking-tight">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-[var(--melofy-primary)] text-white">
              <AudioLines className="h-5 w-5" aria-hidden="true" />
            </span>
            <span className="text-lg">melofy.</span>
          </Link>
          <div className="flex items-center gap-3 text-xs">
            <span className="rounded-full border border-[var(--melofy-border)] px-3 py-1 font-medium text-[var(--melofy-accent)]">
              Demo Mode
            </span>
            <span className="rounded-full border border-[var(--melofy-border)] px-3 py-1 text-[var(--melofy-muted)]">
              SIMULATION · NO AUDIO
            </span>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-5xl px-6 py-8">
        <nav aria-label="Scaffold routes" className="mb-8 flex flex-wrap gap-2 text-sm">
          {[
            { to: '/', label: 'Home' },
            { to: '/search', label: 'Search' },
            { to: '/top', label: 'Top Music' },
            { to: '/library', label: 'Library' },
            { to: '/liked', label: 'Liked Songs' },
            { to: '/recently-played', label: 'Recently Played' },
            { to: '/queue', label: 'Queue' },
            { to: '/settings', label: 'Settings' },
            { to: '/login', label: 'Login' },
          ].map((item) => (
            <Link
              key={item.to}
              to={item.to}
              className="rounded-lg border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-3 py-1.5 transition-colors hover:border-[var(--melofy-accent)]"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <section className="rounded-2xl border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--melofy-accent)]">
            Route {routePath}
          </p>
          <h1 className="mt-2 text-2xl font-bold">{title}</h1>
          <p className="mt-2 text-sm text-[var(--melofy-muted)]">{description}</p>

          <dl className="mt-6 grid grid-cols-1 gap-4 text-sm sm:grid-cols-3">
            <div className="rounded-xl border border-[var(--melofy-border)] p-4">
              <dt className="text-[var(--melofy-muted)]">Demo Tracks</dt>
              <dd className="mt-1 text-lg font-semibold">{DEMO_TRACKS.length}</dd>
            </div>
            <div className="rounded-xl border border-[var(--melofy-border)] p-4">
              <dt className="text-[var(--melofy-muted)]">Demo Albums</dt>
              <dd className="mt-1 text-lg font-semibold">{DEMO_ALBUMS.length}</dd>
            </div>
            <div className="rounded-xl border border-[var(--melofy-border)] p-4">
              <dt className="text-[var(--melofy-muted)]">API Proxy Base</dt>
              <dd className="mt-1 font-mono text-sm">{apiBase}</dd>
            </div>
          </dl>
        </section>
      </main>
    </div>
  );
}

function NotFoundPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[var(--melofy-bg)] px-6 text-center text-[var(--melofy-text)]">
      <h1 className="text-3xl font-bold">Page not found</h1>
      <p className="mt-2 text-sm text-[var(--melofy-muted)]">
        The requested route does not exist in Melofy.
      </p>
      <Link
        to="/"
        className="mt-6 rounded-lg bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
      >
        Back home
      </Link>
    </main>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/"
        element={
          <ScaffoldPage
            title="Music for every mood."
            description="Frontend scaffold ready. Design system, full shell, and feature pages follow in A02–A22."
            routePath="/"
          />
        }
      />
      <Route
        path="/search"
        element={
          <ScaffoldPage
            title="Search"
            description="Debounced demo/gated search route placeholder (implemented in A07)."
            routePath="/search"
          />
        }
      />
      <Route
        path="/artist/:id"
        element={
          <ScaffoldPage
            title="Artist Detail"
            description="Artist discography and tracks route placeholder (implemented in A08)."
            routePath="/artist/:id"
          />
        }
      />
      <Route
        path="/album/:id"
        element={
          <ScaffoldPage
            title="Album Detail"
            description="Album tracklist and demo play route placeholder (implemented in A09)."
            routePath="/album/:id"
          />
        }
      />
      <Route
        path="/login"
        element={
          <ScaffoldPage
            title="Sign in"
            description="Google, gated Spotify, and demo entry route placeholder (implemented in A14)."
            routePath="/login"
          />
        }
      />
      <Route
        path="/auth/result"
        element={
          <ScaffoldPage
            title="Authentication Result"
            description="OAuth callback result handler placeholder (implemented in A14)."
            routePath="/auth/result"
          />
        }
      />
      <Route
        path="/library"
        element={
          <ScaffoldPage
            title="Your Library"
            description="Personal demo playlists route placeholder (implemented in A15)."
            routePath="/library"
          />
        }
      />
      <Route
        path="/liked"
        element={
          <ScaffoldPage
            title="Liked Songs"
            description="Saved demo favorites route placeholder (implemented in A18)."
            routePath="/liked"
          />
        }
      />
      <Route
        path="/playlist/:id"
        element={
          <ScaffoldPage
            title="Playlist Detail"
            description="Playlist editor and track reorder route placeholder (implemented in A16–A17)."
            routePath="/playlist/:id"
          />
        }
      />
      <Route
        path="/recently-played"
        element={
          <ScaffoldPage
            title="Recently Played"
            description="Simulated demo session history route placeholder (implemented in A19)."
            routePath="/recently-played"
          />
        }
      />
      <Route
        path="/top"
        element={
          <ScaffoldPage
            title="Top Music"
            description="Demo sample rankings and gated Spotify top items route placeholder (implemented in A20)."
            routePath="/top"
          />
        }
      />
      <Route
        path="/queue"
        element={
          <ScaffoldPage
            title="Play Queue"
            description="Simulation queue route placeholder (implemented in A12)."
            routePath="/queue"
          />
        }
      />
      <Route
        path="/settings"
        element={
          <ScaffoldPage
            title="Settings"
            description="Theme, account, and gated Spotify connection route placeholder (implemented in A21)."
            routePath="/settings"
          />
        }
      />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
