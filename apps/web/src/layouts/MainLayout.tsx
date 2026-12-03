import { Disc3, ListMusic, X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, Outlet } from 'react-router-dom';
import { Badge } from '../shared/components/Badge.js';
import { IconButton } from '../shared/components/IconButton.js';
import { MobileBottomChrome, MobileNavDrawer } from './MobileLayout.js';
import { Sidebar } from './Sidebar.js';
import { Topbar } from './Topbar.js';

function NowPlayingSlotContent() {
  return (
    <div className="flex h-full flex-col justify-between p-5">
      <div>
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--melofy-text)]">Now Playing</h2>
          <Badge tone="simulation">SIMULATION · NO AUDIO</Badge>
        </div>

        <div className="mt-4 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] p-4 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--melofy-accent-soft)] text-[var(--melofy-accent)]">
            <Disc3 className="h-7 w-7" aria-hidden="true" />
          </div>
          <p className="mt-3 text-sm font-semibold text-[var(--melofy-text)]">
            No demo track selected
          </p>
          <p className="mt-1 text-xs text-[var(--melofy-muted)]">
            Silent playback simulation controls mount here in A13.
          </p>
        </div>
      </div>

      <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] p-4">
        <p className="text-xs font-medium text-[var(--melofy-text)]">Play queue</p>
        <p className="mt-1 text-xs text-[var(--melofy-muted)]">
          Your demo queue stays with you as you browse.
        </p>
        <Link
          to="/queue"
          className="mt-3 inline-flex min-h-9 items-center gap-2 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-3 text-xs font-medium text-[var(--melofy-text)] hover:border-[var(--melofy-accent)]"
        >
          <ListMusic className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Open queue</span>
        </Link>
      </div>
    </div>
  );
}

export interface MainLayoutProps {
  children?: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [tabletDrawerOpen, setTabletDrawerOpen] = useState(false);
  const drawerPanelRef = useRef<HTMLDivElement>(null);
  const prevFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!tabletDrawerOpen) {
      return;
    }
    prevFocusRef.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const closeBtn = drawerPanelRef.current?.querySelector<HTMLButtonElement>('button');
    closeBtn?.focus();

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setTabletDrawerOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      if (prevFocusRef.current && prevFocusRef.current.isConnected) {
        prevFocusRef.current.focus();
      }
    };
  }, [tabletDrawerOpen]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden bg-[var(--melofy-bg)] text-[var(--melofy-text)]">
      <div className="flex min-h-0 flex-1 overflow-hidden">
        <Sidebar />

        <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
          <Topbar
            onOpenMobileMenu={() => setMobileMenuOpen(true)}
            onOpenRightDrawer={() => setTabletDrawerOpen((prev) => !prev)}
            isRightDrawerOpen={tabletDrawerOpen}
          />

          <main
            id="main-content"
            tabIndex={-1}
            className="min-w-0 flex-1 overflow-y-auto px-4 py-5 sm:px-6 lg:px-8"
          >
            {children ?? <Outlet />}
          </main>
        </div>

        <aside
          aria-label="Now Playing panel"
          data-testid="now-playing-panel"
          className="hidden w-[300px] shrink-0 border-l border-[var(--melofy-border)] bg-[var(--melofy-surface)] xl:flex xl:flex-col"
        >
          <NowPlayingSlotContent />
        </aside>
      </div>

      {/* Desktop / Tablet fixed-height 88px PlayerBar placeholder slot */}
      <footer
        aria-label="Player bar"
        data-testid="player-bar-slot"
        className="hidden h-[88px] shrink-0 items-center justify-between gap-4 border-t border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-6 md:flex"
      >
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-accent-soft)] text-[var(--melofy-accent)]">
            <Disc3 className="h-5 w-5" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-[var(--melofy-text)]">
              Melofy Simulation Player
            </p>
            <p className="truncate text-xs text-[var(--melofy-muted)]">
              Demo simulation — no audio
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <Badge tone="simulation">SIMULATION · NO AUDIO</Badge>
          <Link
            to="/queue"
            className="inline-flex min-h-10 items-center gap-2 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] px-3 text-xs font-medium text-[var(--melofy-text)] hover:border-[var(--melofy-accent)]"
          >
            <ListMusic className="h-4 w-4" aria-hidden="true" />
            <span>View queue</span>
          </Link>
        </div>
      </footer>

      <MobileBottomChrome />
      <MobileNavDrawer open={mobileMenuOpen} onClose={() => setMobileMenuOpen(false)} />

      {/* Tablet slide-over Now Playing drawer */}
      {tabletDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end bg-black/50 xl:hidden"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setTabletDrawerOpen(false);
            }
          }}
        >
          <div
            ref={drawerPanelRef}
            role="dialog"
            aria-modal="true"
            aria-label="Now Playing drawer"
            className="flex h-full w-[300px] max-w-full flex-col border-l border-[var(--melofy-border)] bg-[var(--melofy-surface)] shadow-2xl"
          >
            <div className="flex items-center justify-end border-b border-[var(--melofy-border)] p-2">
              <IconButton
                label="Close Now Playing drawer"
                size="sm"
                onClick={() => setTabletDrawerOpen(false)}
                icon={<X className="h-4 w-4" aria-hidden="true" />}
              />
            </div>
            <div className="flex-1 overflow-y-auto">
              <NowPlayingSlotContent />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
