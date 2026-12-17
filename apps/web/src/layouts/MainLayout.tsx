import { X } from 'lucide-react';
import { Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { NowPlayingPanel, PlayerBar } from '../features/player/index.js';
import { IconButton } from '../shared/components/IconButton.js';
import { RouteSkeleton } from '../shared/components/Skeleton.js';
import { MobileBottomChrome, MobileNavDrawer } from './MobileLayout.js';
import { Sidebar } from './Sidebar.js';
import { Topbar } from './Topbar.js';

export interface MainLayoutProps {
  children?: ReactNode;
}

export function MainLayout({ children }: MainLayoutProps) {
  const location = useLocation();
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
            className="min-w-0 flex-1 overflow-y-auto bg-[radial-gradient(ellipse_at_top,_rgba(124,58,237,0.08),_transparent_58%)] px-4 py-5 sm:px-6 lg:px-8"
          >
            <Suspense fallback={<RouteSkeleton />}>
              <div key={location.pathname} className="melofy-page-enter">
                {children ?? <Outlet />}
              </div>
            </Suspense>
          </main>
        </div>

        <aside
          aria-label="Now Playing panel"
          data-testid="now-playing-panel"
          className="hidden w-[300px] shrink-0 border-l border-[var(--melofy-border)]/45 bg-[var(--melofy-surface)]/75 backdrop-blur-md xl:flex xl:flex-col"
        >
          <NowPlayingPanel />
        </aside>
      </div>

      <PlayerBar />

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
              <NowPlayingPanel onNavigate={() => setTabletDrawerOpen(false)} />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
