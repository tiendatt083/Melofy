import type { TrackDto } from '@melofy/shared';
import { AudioLines, Heart, MoreHorizontal, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { cn } from '../utils/cn.js';
import { formatDuration, formatPlayCount } from '../utils/format.js';
import { Dropdown, type DropdownItem } from './Dropdown.js';
import { IconButton } from './IconButton.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface TrackRowProps {
  track: TrackDto;
  index?: number;
  isActive?: boolean;
  isPlaying?: boolean;
  isLiked?: boolean;
  showAlbum?: boolean;
  showPlayCount?: boolean;
  onPlay?: (track: TrackDto) => void;
  onToggleLike?: (track: TrackDto) => void;
  onAddToPlaylist?: (track: TrackDto) => void;
  likeDisabled?: boolean;
  trailingSlot?: ReactNode;
  actions?: readonly DropdownItem[];
  className?: string;
}

export function TrackRow({
  track,
  index,
  isActive = false,
  isPlaying = false,
  isLiked = false,
  showAlbum = true,
  showPlayCount = true,
  onPlay,
  onToggleLike,
  onAddToPlaylist,
  likeDisabled = false,
  trailingSlot,
  actions,
  className,
}: TrackRowProps) {
  const artistsLabel =
    track.artistNames.length > 0 ? track.artistNames.join(', ') : 'Unknown artist';
  const canPlay = Boolean(onPlay);
  const mergedActions: DropdownItem[] = [
    ...(actions ?? []),
    ...(onAddToPlaylist
      ? [
          {
            id: 'add-to-playlist',
            label: 'Add to playlist',
            onSelect: () => onAddToPlaylist(track),
          },
        ]
      : []),
  ];

  return (
    <div
      data-active={isActive ? 'true' : 'false'}
      className={cn(
        'group flex items-center gap-3 rounded-[var(--melofy-radius-sm)] border px-3 py-2 transition-colors duration-150',
        isActive
          ? 'border-[var(--melofy-accent)]/60 bg-[var(--melofy-accent-soft)]'
          : 'border-transparent hover:bg-[var(--melofy-surface-hover)]',
        className,
      )}
    >
      <div className="flex w-8 shrink-0 items-center justify-center text-xs font-medium text-[var(--melofy-muted)]">
        {isPlaying ? (
          <AudioLines className="h-4 w-4 text-[var(--melofy-accent)]" aria-label="Playing" />
        ) : canPlay && onPlay ? (
          <button
            type="button"
            onClick={() => onPlay(track)}
            aria-label={`Play ${track.title}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--melofy-text)] hover:bg-[var(--melofy-surface)]"
          >
            <span className="group-hover:hidden group-focus-within:hidden">
              {index !== undefined ? String(index + 1).padStart(2, '0') : '▶'}
            </span>
            <Play
              className="hidden h-3.5 w-3.5 fill-current group-hover:block group-focus-within:block"
              aria-hidden="true"
            />
          </button>
        ) : (
          <span>{index !== undefined ? String(index + 1).padStart(2, '0') : '·'}</span>
        )}
      </div>

      <img
        src={track.coverUrl ?? PLACEHOLDER_COVER}
        alt={`${track.title} cover`}
        loading="lazy"
        onError={(event) => {
          event.currentTarget.src = PLACEHOLDER_COVER;
        }}
        className="h-10 w-10 shrink-0 rounded-[var(--melofy-radius-sm)] object-cover"
      />

      <div className="min-w-0 flex-1">
        <p
          className={cn(
            'truncate text-sm font-medium',
            isActive ? 'font-semibold text-[var(--melofy-accent)]' : 'text-[var(--melofy-text)]',
          )}
        >
          {track.title}
        </p>
        <p className="truncate text-xs text-[var(--melofy-muted)]">{artistsLabel}</p>
      </div>

      {showAlbum && (
        <p className="hidden min-w-0 flex-1 truncate text-xs text-[var(--melofy-muted)] md:block">
          {track.albumTitle}
        </p>
      )}

      {showPlayCount && (
        <span
          data-testid={`track-play-count-${track.id}`}
          className="hidden shrink-0 tabular-nums text-xs text-[var(--melofy-muted)] sm:inline-block"
        >
          {formatPlayCount(track.playCount)}
        </span>
      )}

      <span className="shrink-0 tabular-nums text-xs text-[var(--melofy-muted)]">
        {formatDuration(track.durationMs)}
      </span>

      {onToggleLike && (
        <IconButton
          label={isLiked ? `Remove ${track.title} from liked songs` : `Like ${track.title}`}
          aria-pressed={isLiked}
          size="sm"
          disabled={likeDisabled}
          onClick={() => onToggleLike(track)}
          icon={
            <Heart
              className={cn(
                'h-4 w-4',
                isLiked
                  ? 'fill-[var(--melofy-accent)] text-[var(--melofy-accent)]'
                  : 'text-[var(--melofy-muted)]',
              )}
              aria-hidden="true"
            />
          }
        />
      )}

      {trailingSlot && <div className="flex shrink-0 items-center gap-1">{trailingSlot}</div>}

      {mergedActions.length > 0 && (
        <Dropdown
          triggerLabel={`More actions for ${track.title}`}
          triggerIcon={<MoreHorizontal className="h-4 w-4" aria-hidden="true" />}
          items={mergedActions}
        />
      )}
    </div>
  );
}
