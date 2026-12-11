import { AudioLines, LogOut, Menu, PanelRight, User } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useOptionalAuth } from '../features/auth/context/AuthContext.js';
import { ThemeToggle } from '../features/settings/components/ThemeToggle.js';
import { Badge } from '../shared/components/Badge.js';
import { IconButton } from '../shared/components/IconButton.js';
import { SearchInput } from '../shared/components/SearchInput.js';
import { useAuthSession } from '../shared/navigation/AuthGuard.js';

export interface TopbarProps {
  onOpenMobileMenu: () => void;
  onOpenRightDrawer: () => void;
  isRightDrawerOpen: boolean;
}

export function Topbar({ onOpenMobileMenu, onOpenRightDrawer, isRightDrawerOpen }: TopbarProps) {
  const [searchValue, setSearchValue] = useState('');
  const navigate = useNavigate();
  const { status, user } = useAuthSession();
  const auth = useOptionalAuth();

  const handleSearchSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = searchValue.trim();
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

        <form onSubmit={handleSearchSubmit} className="hidden w-full max-w-md md:block">
          <SearchInput
            value={searchValue}
            onChange={setSearchValue}
            label="Quick search tracks, albums, and artists"
            placeholder="Search tracks, albums, artists"
          />
        </form>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <ThemeToggle />

        <div className="hidden sm:block">
          <Badge tone="demo">Demo Mode</Badge>
        </div>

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

        <Link
          to={accountHref}
          aria-label={accountLabel}
          className="inline-flex h-10 w-10 items-center justify-center rounded-full bg-[var(--melofy-primary)] text-sm font-semibold text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
        >
          {status === 'authenticated' ? (
            <span>{avatarInitial}</span>
          ) : (
            <User className="h-4 w-4" aria-hidden="true" />
          )}
        </Link>

        {status === 'authenticated' && auth && (
          <IconButton
            label="Sign out"
            variant="surface"
            size="sm"
            disabled={auth.isMutating}
            onClick={() => void auth.logout()}
            icon={<LogOut className="h-4 w-4" aria-hidden="true" />}
          />
        )}
      </div>
    </header>
  );
}
