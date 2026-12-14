import type { TopArtistItemDto } from '@melofy/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge } from '../../../shared/components/index.js';
import { cn } from '../../../shared/utils/cn.js';
import { formatPlayCount } from '../../../shared/utils/format.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface TopArtistCardProps {
  item: TopArtistItemDto;
  className?: string;
}

export function TopArtistCard({ item, className }: TopArtistCardProps) {
  useTranslation();
  const { artist, rank, totalPlayCount } = item;
  const href = `/artist/${encodeURIComponent(artist.id)}`;

  return (
    <article
      className={cn(
        'group relative flex flex-col rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-3 transition-colors duration-200 hover:border-[var(--melofy-accent)]/60 hover:bg-[var(--melofy-surface-hover)]',
        className,
      )}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-bg)]">
        <Link to={href} tabIndex={-1} aria-hidden="true" className="block h-full w-full">
          <img
            src={artist.coverUrl ?? PLACEHOLDER_COVER}
            alt={artist.name}
            referrerPolicy="no-referrer"
            onError={(event) => {
              event.currentTarget.src = PLACEHOLDER_COVER;
            }}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        </Link>
        <Badge
          tone={rank <= 3 ? 'accent' : 'neutral'}
          className="absolute top-2.5 left-2.5 shadow-sm"
        >
          #{rank}
        </Badge>
      </div>

      <div className="mt-3 min-w-0 space-y-0.5">
        <Link
          to={href}
          className="block truncate text-sm font-semibold text-[var(--melofy-text)] hover:underline"
        >
          {artist.name}
        </Link>
        <p
          data-testid={`top-artist-plays-${artist.id}`}
          className="truncate text-xs tabular-nums text-[var(--melofy-muted)]"
        >
          {formatPlayCount(totalPlayCount)}
        </p>
      </div>
    </article>
  );
}
