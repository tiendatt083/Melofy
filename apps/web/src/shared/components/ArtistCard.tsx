import type { ArtistDto } from '@melofy/shared';
import { Link } from 'react-router-dom';
import { cn } from '../utils/cn.js';
import { Badge } from './Badge.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface ArtistCardProps {
  artist: ArtistDto;
  showSourceBadge?: boolean;
  className?: string;
}

export function ArtistCard({ artist, showSourceBadge = false, className }: ArtistCardProps) {
  const href = `/artist/${encodeURIComponent(artist.id)}?source=${artist.source}`;

  return (
    <article
      className={cn(
        'group flex flex-col rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-3 transition-colors duration-200 hover:border-[var(--melofy-accent)]/60 hover:bg-[var(--melofy-surface-hover)]',
        className,
      )}
    >
      <Link
        to={href}
        tabIndex={-1}
        aria-hidden="true"
        className="block aspect-square w-full overflow-hidden rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-bg)]"
      >
        <img
          src={artist.coverUrl ?? PLACEHOLDER_COVER}
          alt={artist.name}
          loading="lazy"
          onError={(event) => {
            event.currentTarget.src = PLACEHOLDER_COVER;
          }}
          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
        />
      </Link>
      <div className="mt-3 min-w-0">
        <div className="flex items-center justify-between gap-2">
          <Link
            to={href}
            className="truncate text-sm font-semibold text-[var(--melofy-text)] hover:underline"
          >
            {artist.name}
          </Link>
          {(showSourceBadge || artist.source === 'spotify') && (
            <Badge tone={artist.source === 'spotify' ? 'spotify' : 'demo'}>
              {artist.source === 'spotify' ? 'Spotify' : 'Demo'}
            </Badge>
          )}
        </div>
        <p className="mt-0.5 text-xs text-[var(--melofy-muted)]">Artist</p>
      </div>
    </article>
  );
}
