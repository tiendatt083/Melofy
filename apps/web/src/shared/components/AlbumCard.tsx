import type { AlbumDto } from '@melofy/shared';
import { Play } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '../utils/cn.js';
import { formatReleaseYear } from '../utils/format.js';
import { IconButton } from './IconButton.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface AlbumCardProps {
  album: AlbumDto;
  onPlay?: (album: AlbumDto) => void;
  className?: string;
}

export function AlbumCard({ album, onPlay, className }: AlbumCardProps) {
  const year = formatReleaseYear(album.releaseDate);
  const href = `/album/${encodeURIComponent(album.id)}`;
  const artistsLabel =
    album.artistNames.length > 0 ? album.artistNames.join(', ') : 'Unknown artist';

  return (
    <article
      className={cn(
        'group relative flex flex-col rounded-[var(--melofy-radius-md)] border border-transparent bg-[var(--melofy-surface)]/75 p-3 transition-all duration-300 hover:-translate-y-1 hover:border-[var(--melofy-border)]/60 hover:bg-[var(--melofy-surface-hover)] hover:shadow-[0_16px_36px_-14px_rgba(0,0,0,0.45)]',
        className,
      )}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-bg)] shadow-md">
        <Link to={href} tabIndex={-1} aria-hidden="true" className="block h-full w-full">
          <img
            src={album.coverUrl ?? PLACEHOLDER_COVER}
            alt={`${album.title} cover`}
            loading="lazy"
            onError={(event) => {
              event.currentTarget.src = PLACEHOLDER_COVER;
            }}
            className="h-full w-full object-cover transition-transform duration-300 ease-out group-hover:scale-105"
          />
        </Link>
        {onPlay && (
          <IconButton
            label={`Play ${album.title}`}
            variant="primary"
            size="md"
            onClick={() => onPlay(album)}
            className="absolute right-2.5 bottom-2.5 translate-y-2 opacity-0 shadow-xl shadow-[var(--melofy-primary)]/40 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 hover:scale-105 focus-visible:translate-y-0 focus-visible:opacity-100"
            icon={<Play className="h-4 w-4 fill-current" aria-hidden="true" />}
          />
        )}
      </div>

      <div className="mt-3 min-w-0 flex-1">
        <Link
          to={href}
          className="block truncate text-sm font-semibold text-[var(--melofy-text)] hover:underline"
        >
          {album.title}
        </Link>
        <p className="mt-0.5 truncate text-xs text-[var(--melofy-muted)]">
          {artistsLabel}
          {year ? ` · ${year}` : ''}
        </p>
      </div>
    </article>
  );
}
