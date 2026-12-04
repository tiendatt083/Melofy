import type { AlbumDto } from '@melofy/shared';
import { Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../utils/cn.js';
import { formatReleaseYear } from '../utils/format.js';
import { Badge } from './Badge.js';
import { IconButton } from './IconButton.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface AlbumCardProps {
  album: AlbumDto;
  onPlay?: (album: AlbumDto) => void;
  showSourceBadge?: boolean;
  className?: string;
}

export function AlbumCard({ album, onPlay, showSourceBadge = false, className }: AlbumCardProps) {
  const year = formatReleaseYear(album.releaseDate);
  const href = `/album/${encodeURIComponent(album.id)}?source=${album.source}`;
  const artistsLabel =
    album.artistNames.length > 0 ? album.artistNames.join(', ') : 'Unknown artist';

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
            src={album.coverUrl ?? PLACEHOLDER_COVER}
            alt={`${album.title} cover`}
            loading="lazy"
            onError={(event) => {
              event.currentTarget.src = PLACEHOLDER_COVER;
            }}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        </Link>
        {onPlay && album.source === 'demo' && (
          <IconButton
            label={`Play ${album.title}`}
            variant="primary"
            size="md"
            onClick={() => onPlay(album)}
            className="absolute right-2.5 bottom-2.5 shadow-lg opacity-95 transition-opacity group-hover:opacity-100"
            icon={<Play className="h-4 w-4 fill-current" aria-hidden="true" />}
          />
        )}
      </div>

      <div className="mt-3 min-w-0 flex-1">
        <div className="flex items-start justify-between gap-2">
          <Link
            to={href}
            className="truncate text-sm font-semibold text-[var(--melofy-text)] hover:underline"
          >
            {album.title}
          </Link>
          {(showSourceBadge || album.source === 'spotify') && (
            <Badge tone={album.source === 'spotify' ? 'spotify' : 'demo'}>
              {album.source === 'spotify' ? 'Spotify' : 'Demo'}
            </Badge>
          )}
        </div>
        <p className="mt-0.5 truncate text-xs text-[var(--melofy-muted)]">
          {artistsLabel}
          {year ? ` · ${year}` : ''}
        </p>
      </div>
    </article>
  );
}
