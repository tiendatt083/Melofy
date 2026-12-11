import type { ArtistDto } from '@melofy/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { cn } from '../utils/cn.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface ArtistCardProps {
  artist: ArtistDto;
  className?: string;
}

export function ArtistCard({ artist, className }: ArtistCardProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const href = `/artist/${encodeURIComponent(artist.id)}`;

  return (
    <article
      className={cn(
        'group flex flex-col items-center rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4 text-center transition-colors duration-200 hover:border-[var(--melofy-accent)]/60 hover:bg-[var(--melofy-surface-hover)]',
        className,
      )}
    >
      <Link
        to={href}
        tabIndex={-1}
        aria-hidden="true"
        className="block aspect-square w-full overflow-hidden rounded-full border border-[var(--melofy-border)] bg-[var(--melofy-bg)] shadow-md"
      >
        <img
          src={artist.coverUrl ?? PLACEHOLDER_COVER}
          alt={artist.name}
          loading="lazy"
          onError={(event) => {
            event.currentTarget.src = PLACEHOLDER_COVER;
          }}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.03]"
        />
      </Link>
      <div className="mt-3 w-full min-w-0">
        <Link
          to={href}
          className="block truncate text-sm font-semibold text-[var(--melofy-text)] hover:underline"
        >
          {artist.name}
        </Link>
        <p className="mt-0.5 text-xs text-[var(--melofy-muted)]">{isVi ? 'Nghệ sĩ' : 'Artist'}</p>
      </div>
    </article>
  );
}
