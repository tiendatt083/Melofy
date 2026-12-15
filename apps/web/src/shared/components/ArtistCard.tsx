import type { ArtistDto } from '@melofy/shared';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { cn } from '../utils/cn.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface ArtistCardProps {
  artist: ArtistDto;
  followerCount?: number;
  actionSlot?: ReactNode;
  className?: string;
}

export function ArtistCard({ artist, followerCount, actionSlot, className }: ArtistCardProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const href = `/artist/${encodeURIComponent(artist.id)}`;
  const resolvedFollowers = followerCount ?? artist.followerCount;

  return (
    <article
      className={cn(
        'group relative flex flex-col items-center rounded-[var(--melofy-radius-md)] border border-transparent bg-[var(--melofy-surface)]/75 p-4 text-center transition-all duration-300 hover:-translate-y-1 hover:border-[var(--melofy-border)]/60 hover:bg-[var(--melofy-surface-hover)] hover:shadow-[0_16px_36px_-14px_rgba(0,0,0,0.45)]',
        className,
      )}
    >
      {actionSlot ? <div className="absolute right-2.5 top-2.5 z-10">{actionSlot}</div> : null}

      <Link
        to={href}
        tabIndex={-1}
        aria-hidden="true"
        className="block aspect-square w-full overflow-hidden rounded-full bg-[var(--melofy-bg)] shadow-lg ring-1 ring-white/10 transition-shadow duration-300 group-hover:ring-[var(--melofy-accent)]/50"
      >
        <img
          src={artist.coverUrl ?? PLACEHOLDER_COVER}
          alt={artist.name}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(event) => {
            event.currentTarget.src = PLACEHOLDER_COVER;
          }}
          className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
        />
      </Link>
      <div className="mt-3 w-full min-w-0">
        <Link
          to={href}
          className="block truncate text-sm font-semibold text-[var(--melofy-text)] hover:underline"
        >
          {artist.name}
        </Link>
        <p className="mt-0.5 text-xs text-[var(--melofy-muted)]">
          {resolvedFollowers !== undefined
            ? `${resolvedFollowers.toLocaleString()} ${
                isVi ? 'người theo dõi' : resolvedFollowers === 1 ? 'follower' : 'followers'
              }`
            : isVi
              ? 'Nghệ sĩ'
              : 'Artist'}
        </p>
      </div>
    </article>
  );
}
