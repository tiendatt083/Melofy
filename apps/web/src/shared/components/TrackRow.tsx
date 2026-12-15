import type { TrackDto } from '@melofy/shared';
import { Heart, ListMusic, MoreHorizontal, Play } from 'lucide-react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../utils/cn.js';
import { formatDuration, formatPlayCountNumber } from '../utils/format.js';
import { Dropdown, type DropdownItem } from './Dropdown.js';
import { IconButton } from './IconButton.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface TrackListHeaderProps {
  showAlbum?: boolean;
  showPlayCount?: boolean;
  hasActions?: boolean;
  actionsLabel?: string;
  leadingWidthClassName?: string;
  actionsWidthClassName?: string;
  className?: string;
}

/**
 * Column header paired with `<TrackRow />` using identical flex widths and padding
 * so `#`, `Title`, `Album`, `Plays`, `Time`, and trailing actions align cleanly.
 */
export function TrackListHeader({
  showAlbum = true,
  showPlayCount = true,
  hasActions = false,
  actionsLabel,
  leadingWidthClassName,
  actionsWidthClassName,
  className,
}: TrackListHeaderProps) {
  const { t } = useTranslation();
  const resolvedActionsLabel = actionsLabel ?? t('common.actions');

  return (
    <div
      className={cn(
        'hidden items-center gap-3 border-x border-b border-x-transparent border-b-[var(--melofy-border)] px-3 py-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)] md:flex md:gap-5 md:px-4',
        className,
      )}
    >
      <span className={cn('shrink-0 text-center', leadingWidthClassName ?? 'w-8')}>#</span>
      <div className="flex min-w-0 flex-[1.6] items-center gap-3">
        <span className="w-10 shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">{t('common.track')}</span>
      </div>
      {showAlbum && <span className="min-w-0 flex-1 truncate">{t('common.album')}</span>}
      {showPlayCount && (
        <span className="w-24 shrink-0 whitespace-nowrap text-center">{t('common.plays')}</span>
      )}
      <span className="w-20 shrink-0 whitespace-nowrap text-center">{t('common.time')}</span>
      {hasActions && (
        <span
          className={cn(
            'shrink-0 whitespace-nowrap text-center',
            actionsWidthClassName ?? 'w-[84px]',
          )}
          aria-hidden={!resolvedActionsLabel || undefined}
        >
          {resolvedActionsLabel || null}
        </span>
      )}
    </div>
  );
}

export interface TrackRowProps {
  track: TrackDto;
  index?: number;
  isActive?: boolean;
  isPlaying?: boolean;
  isLiked?: boolean;
  showAlbum?: boolean;
  showPlayCount?: boolean;
  reserveActionSpace?: boolean;
  leadingWidthClassName?: string;
  actionsWidthClassName?: string;
  onPlay?: (track: TrackDto) => void;
  onToggleLike?: (track: TrackDto) => void;
  onAddToPlaylist?: (track: TrackDto) => void;
  likeDisabled?: boolean;
  subtitleExtra?: ReactNode;
  leadingSlot?: ReactNode;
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
  reserveActionSpace = false,
  leadingWidthClassName,
  actionsWidthClassName,
  onPlay,
  onToggleLike,
  onAddToPlaylist,
  likeDisabled = false,
  subtitleExtra,
  leadingSlot,
  trailingSlot,
  actions,
  className,
}: TrackRowProps) {
  const { t } = useTranslation();
  const artistsLabel =
    track.artistNames.length > 0 ? track.artistNames.join(', ') : 'Unknown artist';
  const canPlay = Boolean(onPlay);
  const mergedActions: DropdownItem[] = [
    ...(actions ?? []),
    ...(onAddToPlaylist
      ? [
          {
            id: 'add-to-playlist',
            label: t('common.addToPlaylist'),
            icon: <ListMusic className="h-4 w-4" aria-hidden="true" />,
            onSelect: () => onAddToPlaylist(track),
          },
        ]
      : []),
  ];
  const hasTrailing =
    reserveActionSpace || Boolean(onToggleLike || trailingSlot || mergedActions.length > 0);

  return (
    <div
      data-active={isActive ? 'true' : 'false'}
      className={cn(
        'group flex items-center gap-3 rounded-[var(--melofy-radius-sm)] border px-3 py-2 transition-all duration-200 md:gap-5 md:px-4',
        isActive
          ? 'border-[var(--melofy-accent)]/40 bg-gradient-to-r from-[var(--melofy-accent-soft)] to-transparent'
          : 'border-transparent hover:bg-[var(--melofy-surface-hover)]/80',
        className,
      )}
    >
      <div
        className={cn(
          'flex shrink-0 items-center justify-center text-xs font-medium text-[var(--melofy-muted)]',
          leadingWidthClassName ?? 'w-8',
        )}
      >
        {isPlaying ? (
          <span
            role="img"
            aria-label="Playing"
            className="inline-flex h-4 items-end justify-center gap-0.5"
          >
            <span className="melofy-eq-bar h-3.5 w-0.5 rounded-full bg-[var(--melofy-accent)]" />
            <span className="melofy-eq-bar melofy-eq-bar-delay-1 h-4 w-0.5 rounded-full bg-[var(--melofy-accent)]" />
            <span className="melofy-eq-bar melofy-eq-bar-delay-2 h-2.5 w-0.5 rounded-full bg-[var(--melofy-accent)]" />
          </span>
        ) : canPlay && onPlay ? (
          <button
            type="button"
            onClick={() => onPlay(track)}
            aria-label={`Play ${track.title}`}
            className="inline-flex h-8 min-w-8 items-center justify-center rounded-full text-[var(--melofy-text)] transition-transform duration-150 hover:scale-105 hover:bg-[var(--melofy-surface)] active:scale-95"
          >
            <span className="group-hover:hidden group-focus-within:hidden">
              {leadingSlot ?? (index !== undefined ? String(index + 1).padStart(2, '0') : '▶')}
            </span>
            <Play
              className="hidden h-3.5 w-3.5 fill-current group-hover:block group-focus-within:block"
              aria-hidden="true"
            />
          </button>
        ) : (
          <span>
            {leadingSlot ?? (index !== undefined ? String(index + 1).padStart(2, '0') : '·')}
          </span>
        )}
      </div>

      <div className="flex min-w-0 flex-[1.6] items-center gap-3">
        <img
          src={track.coverUrl ?? PLACEHOLDER_COVER}
          alt={`${track.title} cover`}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={(event) => {
            event.currentTarget.src = PLACEHOLDER_COVER;
          }}
          className="h-10 w-10 shrink-0 rounded-[var(--melofy-radius-sm)] object-cover transition-transform duration-200 group-hover:scale-105"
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
          {subtitleExtra ? (
            <p className="mt-0.5 truncate text-[11px] font-medium text-[var(--melofy-muted)]/85">
              {subtitleExtra}
            </p>
          ) : null}
        </div>
      </div>

      {showAlbum && (
        <p className="hidden min-w-0 flex-1 truncate text-xs text-[var(--melofy-muted)] md:block">
          {track.albumTitle ?? '—'}
        </p>
      )}

      {showPlayCount && (
        <span
          data-testid={`track-play-count-${track.id}`}
          className="hidden w-24 shrink-0 text-center tabular-nums text-xs text-[var(--melofy-muted)] sm:block"
        >
          {formatPlayCountNumber(track.playCount)}
        </span>
      )}

      <span className="w-20 shrink-0 text-center tabular-nums text-xs text-[var(--melofy-muted)]">
        {formatDuration(track.durationMs)}
      </span>

      {hasTrailing && (
        <div
          className={cn(
            'flex shrink-0 items-center justify-center gap-1',
            actionsWidthClassName ?? 'w-[84px]',
          )}
        >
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

          {trailingSlot}

          {mergedActions.length > 0 && (
            <Dropdown
              triggerLabel={`More actions for ${track.title}`}
              triggerIcon={<MoreHorizontal className="h-4 w-4" aria-hidden="true" />}
              items={mergedActions}
            />
          )}
        </div>
      )}
    </div>
  );
}
