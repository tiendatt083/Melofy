import { usePlayerActions, usePlayerProgress } from '../context/PlayerContext.js';
import { cn } from '../../../shared/utils/cn.js';
import { formatDuration } from '../../../shared/utils/format.js';

export interface PlayerProgressBarProps {
  disabled: boolean;
  compact?: boolean;
  className?: string;
}

/**
 * Isolated progress subscriber so playback ticks only re-render this slider,
 * avoiding re-renders across the rest of the PlayerBar or application shell.
 */
export function PlayerProgressBar({
  disabled,
  compact = false,
  className,
}: PlayerProgressBarProps) {
  const { positionMs, durationMs } = usePlayerProgress();
  const { seek } = usePlayerActions();

  const maxMs = Math.max(0, durationMs);
  const clampedPos = Math.min(maxMs, Math.max(0, positionMs));
  const percent = maxMs > 0 ? Math.min(100, Math.round((clampedPos / maxMs) * 100)) : 0;

  return (
    <div className={cn('flex w-full items-center gap-2', className)}>
      <span
        data-testid="player-position-time"
        className={cn(
          'w-9 shrink-0 text-right tabular-nums text-[var(--melofy-muted)]',
          compact ? 'text-[11px]' : 'text-xs',
        )}
      >
        {formatDuration(clampedPos)}
      </span>

      <input
        type="range"
        min={0}
        max={maxMs > 0 ? maxMs : 100}
        step={500}
        value={maxMs > 0 ? clampedPos : 0}
        disabled={disabled || maxMs <= 0}
        aria-label="Seek playback position"
        aria-valuetext={`${formatDuration(clampedPos)} of ${formatDuration(maxMs)}`}
        onChange={(event) => seek(Number(event.target.value))}
        style={{
          background: `linear-gradient(to right, var(--melofy-primary) ${percent}%, var(--melofy-border) ${percent}%)`,
        }}
        className="melofy-slider h-1.5 w-full cursor-pointer appearance-none rounded-full accent-[var(--melofy-primary)] disabled:cursor-not-allowed disabled:opacity-50"
      />

      <span
        data-testid="player-duration-time"
        className={cn(
          'w-9 shrink-0 tabular-nums text-[var(--melofy-muted)]',
          compact ? 'text-[11px]' : 'text-xs',
        )}
      >
        {formatDuration(maxMs)}
      </span>
    </div>
  );
}
