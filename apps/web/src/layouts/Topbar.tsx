import { AudioLines, Home, Menu, PanelRight, User } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { QuickSearchBar } from '../features/search/components/QuickSearchBar.js';
import { MusicStreakModal, StreakIndicatorButton } from '../features/streak/index.js';
import { IconButton } from '../shared/components/IconButton.js';
import { TooltipIconButton } from '../shared/components/TooltipIconButton.js';
import { useAuthSession } from '../shared/navigation/AuthGuard.js';
import { cn } from '../shared/utils/cn.js';

export interface TopbarProps {
  onOpenMobileMenu: () => void;
  onOpenRightDrawer: () => void;
  isRightDrawerOpen: boolean;
}

export function Topbar({ onOpenMobileMenu, onOpenRightDrawer, isRightDrawerOpen }: TopbarProps) {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const isSearchRoute = location.pathname === '/search';
  const isHomeRoute = location.pathname === '/';
  const { status, user } = useAuthSession();
  const isAdmin = status === 'authenticated' && user?.role === 'ADMIN';
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [isStreakOpen, setIsStreakOpen] = useState(false);

  const scrollMainToTop = () => {
    const main = document.getElementById('main-content');
    if (main) {
      if (typeof main.scrollTo === 'function') {
        main.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        main.scrollTop = 0;
      }
    }
    if (
      typeof window !== 'undefined' &&
      (window.scrollY > 0 || document.documentElement.scrollTop > 0) &&
      typeof window.scrollTo === 'function'
    ) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleGoHome = () => {
    if (!isHomeRoute) {
      const main = document.getElementById('main-content');
      if (main) {
        main.scrollTop = 0;
      }
      void navigate('/');
      window.requestAnimationFrame(scrollMainToTop);
    } else {
      scrollMainToTop();
    }
  };

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.avatarUrl]);

  useEffect(() => {
    if (isAdmin && isStreakOpen) {
      setIsStreakOpen(false);
    }
  }, [isAdmin, isStreakOpen]);

  const accountHref = status === 'authenticated' ? '/settings' : '/login';
  const accountLabel =
    status === 'authenticated' && user ? `Account settings for ${user.displayName}` : 'Sign in';
  const avatarInitial =
    status === 'authenticated' && user ? user.displayName.slice(0, 1).toUpperCase() : 'M';

  return (
    <header className="relative z-30 flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--melofy-border)]/45 bg-[var(--melofy-surface)]/80 px-3 backdrop-blur-md sm:px-6">
      <div className="flex min-w-0 items-center gap-2 md:flex-1">
        <div className="flex items-center gap-2 md:hidden">
          <IconButton
            label="Open navigation menu"
            size="md"
            onClick={onOpenMobileMenu}
            icon={<Menu className="h-5 w-5" aria-hidden="true" />}
          />
          <Link
            to="/"
            onClick={scrollMainToTop}
            aria-label="Melofy home"
            className="flex items-center gap-2 font-semibold tracking-tight text-[var(--melofy-text)]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--melofy-primary)] text-white">
              <AudioLines className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base">melofy.</span>
          </Link>
        </div>
      </div>

      <div className="hidden min-w-0 flex-[2] items-center justify-center gap-2.5 md:flex md:max-w-[32rem] lg:max-w-[38rem]">
        {!isSearchRoute && (
          <>
            <span aria-hidden="true" className="hidden w-11 shrink-0 lg:block" />
            <QuickSearchBar className="min-w-0 max-w-lg flex-1" />
          </>
        )}
        <TooltipIconButton
          label={t('nav.home')}
          tooltipSide="bottom"
          size="lg"
          variant="secondary"
          aria-current={isHomeRoute ? 'page' : undefined}
          onClick={handleGoHome}
          className={cn(
            'shadow-sm',
            isHomeRoute
              ? 'border-[var(--melofy-accent)]/60 bg-[var(--melofy-accent-soft)] text-[var(--melofy-text)] hover:bg-[var(--melofy-accent-soft)] hover:text-[var(--melofy-text)]'
              : 'border-[var(--melofy-border)]/80 bg-[var(--melofy-surface-elevated)] text-[var(--melofy-text)] hover:border-[var(--melofy-accent)]/70 hover:bg-[var(--melofy-surface-hover)] hover:text-[var(--melofy-text)]',
          )}
          icon={<Home className="h-5 w-5" aria-hidden="true" />}
        />
      </div>

      <div className="flex shrink-0 items-center justify-end gap-2 md:flex-1">
        <div className="hidden md:block xl:hidden">
          <IconButton
            label="Toggle Now Playing drawer"
            variant="surface"
            size="sm"
            aria-expanded={isRightDrawerOpen}
            onClick={onOpenRightDrawer}
            icon={<PanelRight className="h-4 w-4" aria-hidden="true" />}
          />
        </div>

        {!isAdmin && (
          <StreakIndicatorButton isModalOpen={isStreakOpen} onClick={() => setIsStreakOpen(true)} />
        )}

        <Link
          to={accountHref}
          aria-label={accountLabel}
          className="inline-flex h-10 w-10 items-center justify-center overflow-hidden rounded-full bg-[var(--melofy-primary)] text-sm font-semibold text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
        >
          {status === 'authenticated' && user?.avatarUrl && !avatarFailed ? (
            <img
              src={user.avatarUrl}
              alt={user.displayName}
              referrerPolicy="no-referrer"
              onError={() => setAvatarFailed(true)}
              className="h-full w-full object-cover"
            />
          ) : status === 'authenticated' ? (
            <span>{avatarInitial}</span>
          ) : (
            <User className="h-4 w-4" aria-hidden="true" />
          )}
        </Link>
      </div>

      {!isAdmin && <MusicStreakModal open={isStreakOpen} onClose={() => setIsStreakOpen(false)} />}
    </header>
  );
}
