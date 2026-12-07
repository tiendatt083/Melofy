import { Link, NavLink } from 'react-router-dom';
import { MobileMiniPlayer } from '../features/player/index.js';
import { Badge } from '../shared/components/Badge.js';
import { Modal } from '../shared/components/Modal.js';
import { useAuthSession } from '../shared/navigation/AuthGuard.js';
import {
  LIBRARY_NAV_ITEMS,
  MOBILE_BOTTOM_NAV_ITEMS,
  ROLE_NAV_ITEMS,
  SETTINGS_NAV_ITEM,
  WORKSPACE_NAV_ITEMS,
} from '../shared/navigation/navConfig.js';
import { cn } from '../shared/utils/cn.js';

export interface MobileNavDrawerProps {
  open: boolean;
  onClose: () => void;
}

export function MobileNavDrawer({ open, onClose }: MobileNavDrawerProps) {
  const { status, user } = useAuthSession();
  const visibleRoleItems = ROLE_NAV_ITEMS.filter(
    (item) =>
      status === 'authenticated' &&
      user &&
      (!item.allowedRoles || item.allowedRoles.includes(user.role)),
  );
  const allItems = [
    ...WORKSPACE_NAV_ITEMS,
    ...LIBRARY_NAV_ITEMS,
    ...visibleRoleItems,
    SETTINGS_NAV_ITEM,
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Navigation"
      description="Explore Melofy catalog and workspace routes."
      size="sm"
    >
      <nav aria-label="Mobile menu navigation">
        <ul className="space-y-1">
          {allItems.map((item) => {
            const Icon = item.icon;
            return (
              <li key={item.to}>
                <NavLink
                  to={item.to}
                  end={item.to === '/'}
                  onClick={onClose}
                  className={({ isActive }) =>
                    cn(
                      'flex min-h-11 items-center gap-3 rounded-[var(--melofy-radius-sm)] border px-3 py-2 text-sm',
                      isActive
                        ? 'border-[var(--melofy-accent)]/60 bg-[var(--melofy-accent-soft)] font-semibold text-[var(--melofy-text)]'
                        : 'border-transparent text-[var(--melofy-muted)] hover:bg-[var(--melofy-surface-hover)] hover:text-[var(--melofy-text)]',
                    )
                  }
                >
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>
    </Modal>
  );
}

export function MobileBottomChrome() {
  return (
    <div className="shrink-0 border-t border-[var(--melofy-border)] bg-[var(--melofy-surface)] pb-[env(safe-area-inset-bottom)] md:hidden">
      <MobileMiniPlayer />

      <nav aria-label="Mobile bottom navigation" className="grid grid-cols-5">
        {MOBILE_BOTTOM_NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              end={item.to === '/'}
              className={({ isActive }) =>
                cn(
                  'flex min-h-12 flex-col items-center justify-center gap-0.5 px-1 py-1.5 text-[11px]',
                  isActive
                    ? 'font-semibold text-[var(--melofy-accent)]'
                    : 'font-medium text-[var(--melofy-muted)] hover:text-[var(--melofy-text)]',
                )
              }
            >
              <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="truncate">{item.shortLabel ?? item.label}</span>
            </NavLink>
          );
        })}
      </nav>
    </div>
  );
}

export function MobileLayout({ children }: { children: React.ReactNode }) {
  const { status, user } = useAuthSession();
  const roleLabel = status === 'authenticated' && user ? user.role : 'Guest';

  return (
    <div className="flex min-h-dvh flex-col bg-[var(--melofy-bg)] text-[var(--melofy-text)]">
      <div className="flex items-center justify-between border-b border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-4 py-3">
        <Link to="/" className="text-base font-semibold">
          melofy.
        </Link>
        <Badge tone={status === 'authenticated' ? 'accent' : 'neutral'}>{roleLabel}</Badge>
      </div>
      <main className="flex-1 overflow-y-auto px-4 py-4">{children}</main>
      <MobileBottomChrome />
    </div>
  );
}
