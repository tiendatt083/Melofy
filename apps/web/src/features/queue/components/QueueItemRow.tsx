import { ArrowDown, ArrowUp, AudioLines, Play, Trash2 } from 'lucide-react';
import { IconButton } from '../../../shared/components/index.js';
import { cn } from '../../../shared/utils/cn.js';
import { formatDuration } from '../../../shared/utils/format.js';
import type { QueueItem } from '../../player/index.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface QueueItemRowProps {
  item: QueueItem;
  displayPosition: number;
  isActive?: boolean;
  isPlaying?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onSelect: (queueId: string) => void;
  onMoveUp?: (queueId: string) => void;
  onMoveDown?: (queueId: string) => void;
  onRemove: (queueId: string) => void;
}

export function QueueItemRow({
  item,
  displayPosition,
  isActive = false,
  isPlaying = false,
  canMoveUp = false,
  canMoveDown = false,
  onSelect,
  onMoveUp,
  onMoveDown,
  onRemove,
}: QueueItemRowProps) {
  const { track, queueId } = item;
  const artistsLabel =
    track.artistNames.length > 0 ? track.artistNames.join(', ') : 'Unknown artist';
  const posLabel = String(displayPosition).padStart(2, '0');

  return (
    <div
      data-queue-id={queueId}
      data-active={isActive ? 'true' : 'false'}
      className={cn(
        'group flex items-center gap-3 rounded-[var(--melofy-radius-sm)] border px-3 py-2 transition-colors duration-150',
        isActive
          ? 'border-[var(--melofy-accent)]/60 bg-[var(--melofy-accent-soft)]'
          : 'border-transparent hover:bg-[var(--melofy-surface-hover)]',
      )}
    >
      <div className="flex w-8 shrink-0 items-center justify-center text-xs font-medium text-[var(--melofy-muted)]">
        {isActive && isPlaying ? (
          <AudioLines className="h-4 w-4 text-[var(--melofy-accent)]" aria-label="Playing" />
        ) : (
          <button
            type="button"
            onClick={() => onSelect(queueId)}
            aria-label={`Play ${track.title} at position ${displayPosition}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-[var(--melofy-text)] hover:bg-[var(--melofy-surface)]"
          >
            <span className="group-hover:hidden group-focus-within:hidden">{posLabel}</span>
            <Play
              className="hidden h-3.5 w-3.5 fill-current group-hover:block group-focus-within:block"
              aria-hidden="true"
            />
          </button>
        )}
      </div>

      <img
        src={track.coverUrl ?? PLACEHOLDER_COVER}
        alt={`${track.title} cover`}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={(event) => {
          if (!event.currentTarget.src.endsWith(PLACEHOLDER_COVER)) {
            event.currentTarget.src = PLACEHOLDER_COVER;
          }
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

      <p className="hidden min-w-0 flex-1 truncate text-xs text-[var(--melofy-muted)] md:block">
        {track.albumTitle ?? '—'}
      </p>

      <span className="w-20 shrink-0 text-right tabular-nums text-xs text-[var(--melofy-muted)]">
        {formatDuration(track.durationMs)}
      </span>

      <div className="flex w-28 shrink-0 items-center justify-end gap-1">
        {!isActive && onMoveUp && (
          <IconButton
            label={`Move ${track.title} up from position ${displayPosition}`}
            size="sm"
            disabled={!canMoveUp}
            onClick={() => onMoveUp(queueId)}
            icon={<ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />}
          />
        )}

        {!isActive && onMoveDown && (
          <IconButton
            label={`Move ${track.title} down from position ${displayPosition}`}
            size="sm"
            disabled={!canMoveDown}
            onClick={() => onMoveDown(queueId)}
            icon={<ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />}
          />
        )}

        <IconButton
          label={`Remove ${track.title} at position ${displayPosition}`}
          size="sm"
          onClick={() => onRemove(queueId)}
          icon={<Trash2 className="h-3.5 w-3.5 text-[var(--melofy-muted)]" aria-hidden="true" />}
        />
      </div>
    </div>
  );
}
