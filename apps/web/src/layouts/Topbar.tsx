import { AudioLines, Menu, PanelRight, User } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { MusicStreakModal, StreakIndicatorButton } from '../features/streak/index.js';
import { IconButton } from '../shared/components/IconButton.js';
import { SearchInput } from '../shared/components/SearchInput.js';
import { useAuthSession } from '../shared/navigation/AuthGuard.js';

export interface TopbarProps {
  onOpenMobileMenu: () => void;
  onOpenRightDrawer: () => void;
  isRightDrawerOpen: boolean;
}

export function Topbar({ onOpenMobileMenu, onOpenRightDrawer, isRightDrawerOpen }: TopbarProps) {
  const { t } = useTranslation();
  const [searchValue, setSearchValue] = useState('');
  const navigate = useNavigate();
  const location = useLocation();
  const isSearchRoute = location.pathname === '/search';
  const { status, user } = useAuthSession();
  const isAdmin = status === 'authenticated' && user?.role === 'ADMIN';
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [isStreakOpen, setIsStreakOpen] = useState(false);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user?.avatarUrl]);

  useEffect(() => {
    if (isAdmin && isStreakOpen) {
      setIsStreakOpen(false);
    }
  }, [isAdmin, isStreakOpen]);

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchValue.trim();
    setSearchValue('');
    if (trimmed.length > 0) {
      navigate(`/search?q=${encodeURIComponent(trimmed)}`);
    } else {
      navigate('/search');
    }
  };

  const accountHref = status === 'authenticated' ? '/settings' : '/login';
  const accountLabel =
    status === 'authenticated' && user ? `Account settings for ${user.displayName}` : 'Sign in';
  const avatarInitial =
    status === 'authenticated' && user ? user.displayName.slice(0, 1).toUpperCase() : 'M';

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-3 sm:px-6">
      <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3">
        <div className="flex items-center gap-2 md:hidden">
          <IconButton
            label="Open navigation menu"
            size="md"
            onClick={onOpenMobileMenu}
            icon={<Menu className="h-5 w-5" aria-hidden="true" />}
          />
          <Link
            to="/"
            aria-label="Melofy home"
            className="flex items-center gap-2 font-semibold tracking-tight text-[var(--melofy-text)]"
          >
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[var(--melofy-primary)] text-white">
              <AudioLines className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-base">melofy.</span>
          </Link>
        </div>

        {!isSearchRoute && (
          <form onSubmit={handleSearchSubmit} className="hidden w-full max-w-md md:block">
            <SearchInput
              value={searchValue}
              onChange={setSearchValue}
              label={t('topbar.quickSearchLabel')}
              placeholder={t('topbar.quickSearchPlaceholder')}
            />
          </form>
        )}
      </div>

      <div className="flex shrink-0 items-center gap-2">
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
