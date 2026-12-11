import type { PlaylistSummaryDto } from '@melofy/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { cn } from '../../../shared/utils/cn.js';
import { formatShortDate } from '../../../shared/utils/format.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface PlaylistCardProps {
  playlist: PlaylistSummaryDto;
  className?: string;
}

export function PlaylistCard({ playlist, className }: PlaylistCardProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const href = `/playlist/${encodeURIComponent(playlist.id)}`;
  const trackCountLabel = isVi
    ? `${playlist.trackCount} bài hát`
    : `${playlist.trackCount} ${playlist.trackCount === 1 ? 'track' : 'tracks'}`;
  const updatedLabel = formatShortDate(playlist.updatedAt);

  return (
    <article
      className={cn(
        'group flex flex-col rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-3 transition-colors duration-200 hover:border-[var(--melofy-accent)]/60 hover:bg-[var(--melofy-surface-hover)]',
        className,
      )}
    >
      <div className="relative aspect-square w-full overflow-hidden rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-bg)]">
        <Link to={href} tabIndex={-1} aria-hidden="true" className="block h-full w-full">
          <img
            src={playlist.coverUrl ?? PLACEHOLDER_COVER}
            alt={`${playlist.name} cover`}
            onError={(event) => {
              event.currentTarget.src = PLACEHOLDER_COVER;
            }}
            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        </Link>
      </div>

      <div className="mt-3 min-w-0 flex-1 space-y-1">
        <Link
          to={href}
          className="block truncate text-sm font-semibold text-[var(--melofy-text)] hover:underline"
        >
          {playlist.name}
        </Link>
        <p className="truncate text-xs text-[var(--melofy-muted)]">
          {trackCountLabel}
          {updatedLabel ? ` · ${isVi ? 'Cập nhật' : 'Updated'} ${updatedLabel}` : ''}
        </p>
        {playlist.description && (
          <p className="truncate text-xs text-[var(--melofy-muted)]">{playlist.description}</p>
        )}
      </div>
    </article>
  );
}
