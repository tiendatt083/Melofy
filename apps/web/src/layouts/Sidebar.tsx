import { AudioLines } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, NavLink } from 'react-router-dom';
import { Badge } from '../shared/components/Badge.js';
import { useAuthSession } from '../shared/navigation/AuthGuard.js';
import {
  LIBRARY_NAV_ITEMS,
  ROLE_NAV_ITEMS,
  SETTINGS_NAV_ITEM,
  WORKSPACE_NAV_ITEMS,
  type NavItem,
} from '../shared/navigation/navConfig.js';
import { cn } from '../shared/utils/cn.js';

function SidebarLink({ item }: { item: NavItem }) {
  const { t } = useTranslation();
  const Icon = item.icon;
  const label = t(item.labelKey, { defaultValue: item.label });
  return (
    <NavLink
      to={item.to}
      end={item.to === '/' || item.to === '/studio'}
      title={label}
      aria-label={label}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-3 rounded-[var(--melofy-radius-sm)] border px-3 py-2 text-sm transition-all duration-200',
          'md:justify-center md:px-2 xl:justify-start xl:px-3',
          isActive
            ? 'border-[var(--melofy-accent)]/50 bg-[var(--melofy-accent-soft)] font-semibold text-[var(--melofy-text)] shadow-sm shadow-[var(--melofy-primary)]/10'
            : 'border-transparent font-medium text-[var(--melofy-muted)] hover:translate-x-0.5 hover:bg-[var(--melofy-surface-hover)] hover:text-[var(--melofy-text)]',
        )
      }
    >
      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
      <span className="truncate md:hidden xl:inline">{label}</span>
    </NavLink>
  );
}

export function Sidebar() {
  const { t } = useTranslation();
  const { status, user } = useAuthSession();
  const visibleRoleItems = ROLE_NAV_ITEMS.filter(
    (item) =>
      status === 'authenticated' &&
      user &&
      (!item.allowedRoles || item.allowedRoles.includes(user.role)),
  );
  const isAdmin = status === 'authenticated' && user?.role === 'ADMIN';
  const roleLabel = status === 'authenticated' && user ? user.role : t('nav.guest');

  return (
    <aside
      aria-label="Primary sidebar"
      className="hidden shrink-0 flex-col border-r border-[var(--melofy-border)]/45 bg-[var(--melofy-surface)]/85 backdrop-blur-md md:flex md:w-[72px] xl:w-[240px]"
    >
      <div className="flex h-16 items-center px-4 md:justify-center xl:justify-start xl:px-5">
        <Link
          to="/"
          aria-label="Melofy home"
          className="flex items-center gap-3 font-semibold tracking-tight text-[var(--melofy-text)]"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] text-white">
            <AudioLines className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-lg md:hidden xl:inline">melofy</span>
        </Link>
      </div>

      <nav aria-label="Main navigation" className="flex-1 space-y-6 overflow-y-auto px-3 py-3">
        <div>
          <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)] md:hidden xl:block">
            {t('nav.workspace')}
          </p>
          <ul className="space-y-1">
            {WORKSPACE_NAV_ITEMS.map((item) => (
              <li key={item.to}>
                <SidebarLink item={item} />
              </li>
            ))}
          </ul>
        </div>

        {!isAdmin && (
          <div>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)] md:hidden xl:block">
              {t('nav.yourLibrary')}
            </p>
            <ul className="space-y-1">
              {LIBRARY_NAV_ITEMS.map((item) => (
                <li key={item.to}>
                  <SidebarLink item={item} />
                </li>
              ))}
            </ul>
          </div>
        )}

        {visibleRoleItems.length > 0 && (
          <div>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)] md:hidden xl:block">
              {t('nav.studioAndAdmin')}
            </p>
            <ul className="space-y-1">
              {visibleRoleItems.map((item) => (
                <li key={`${item.to}-${item.labelKey}`}>
                  <SidebarLink item={item} />
                </li>
              ))}
            </ul>
          </div>
        )}
      </nav>

      <div className="space-y-2 border-t border-[var(--melofy-border)]/45 p-3">
        <SidebarLink item={SETTINGS_NAV_ITEM} />
        <div className="hidden xl:block">
          <Badge
            tone={status === 'authenticated' ? 'accent' : 'neutral'}
            className="w-full justify-start px-3 py-1.5"
          >
            <span className="h-2 w-2 rounded-full bg-[var(--melofy-accent)]" aria-hidden="true" />
            <span>{roleLabel}</span>
          </Badge>
        </div>
      </div>
    </aside>
  );
}
