import {
  ChevronDown,
  ChevronUp,
  Disc3,
  ListMusic,
  Pause,
  Play,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge, IconButton } from '../../../shared/components/index.js';
import { usePlayerActions, usePlayerProgress, usePlayerState } from '../context/PlayerContext.js';
import { DEFAULT_PLAYER_VOLUME } from '../types/player.types.js';
import { PlayerProgressBar } from './PlayerProgressBar.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

function MiniProgressStrip() {
  const { positionMs, durationMs } = usePlayerProgress();
  const percent = durationMs > 0 ? Math.min(100, Math.round((positionMs / durationMs) * 100)) : 0;

  return (
    <div aria-hidden="true" className="h-0.5 w-full overflow-hidden bg-[var(--melofy-border)]">
      <div
        className="h-full bg-[var(--melofy-primary)] transition-[width] duration-200 motion-reduce:transition-none"
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

/**
 * Mobile MiniPlayer bar + accessible full-height Expanded Player Sheet.
 * Supports reduced motion, safe-area insets, keyboard Escape dismiss, and focus restoration.
 */
export function MobileMiniPlayer() {
  const { t } = useTranslation();
  const { activeTrack, queue, isPlaying, volume, repeatMode, shuffleEnabled } = usePlayerState();
  const actions = usePlayerActions();
  const [expanded, setExpanded] = useState(false);

  const expandTriggerRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const lastNonZeroVolumeRef = useRef<number>(DEFAULT_PLAYER_VOLUME);

  if (volume > 0) {
    lastNonZeroVolumeRef.current = volume;
  }

  useEffect(() => {
    if (!expanded) {
      return;
    }

    closeButtonRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setExpanded(false);
        expandTriggerRef.current?.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [expanded]);

  const hasTrack = Boolean(activeTrack);
  const canShuffle = queue.length > 1;
  const RepeatIcon = repeatMode === 'one' ? Repeat1 : Repeat;
  const artistsLabel =
    activeTrack && activeTrack.artistNames.length > 0
      ? activeTrack.artistNames.join(', ')
      : 'Melofy Artist';

  const closeSheet = () => {
    setExpanded(false);
    expandTriggerRef.current?.focus();
  };

  return (
    <>
      <div data-testid="mini-player-slot" className="border-b border-[var(--melofy-border)]">
        <MiniProgressStrip />

        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <button
            ref={expandTriggerRef}
            type="button"
            aria-expanded={expanded}
            aria-label={
              activeTrack ? `Expand player for ${activeTrack.title}` : 'Open expanded player'
            }
            onClick={() => setExpanded(true)}
            className="flex min-h-11 min-w-0 flex-1 items-center gap-2.5 rounded-[var(--melofy-radius-sm)] px-1 text-left transition-colors hover:bg-[var(--melofy-surface-hover)] motion-reduce:transition-none"
          >
            {activeTrack ? (
              <img
                src={activeTrack.coverUrl ?? PLACEHOLDER_COVER}
                alt={`${activeTrack.title} cover`}
                referrerPolicy="no-referrer"
                onError={(event) => {
                  if (!event.currentTarget.src.endsWith(PLACEHOLDER_COVER)) {
                    event.currentTarget.src = PLACEHOLDER_COVER;
                  }
                }}
                className="h-9 w-9 shrink-0 rounded-md object-cover"
              />
            ) : (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-[var(--melofy-accent-soft)] text-[var(--melofy-accent)]">
                <Disc3 className="h-4 w-4" aria-hidden="true" />
              </span>
            )}

            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-[var(--melofy-text)]">
                {activeTrack ? activeTrack.title : t('player.miniIdleTitle')}
              </p>
              <p className="truncate text-[11px] text-[var(--melofy-muted)]">
                {activeTrack
                  ? activeTrack.albumTitle
                    ? `${artistsLabel} · ${activeTrack.albumTitle}`
                    : artistsLabel
                  : t('player.miniIdleSubtitle')}
              </p>
            </div>

            <ChevronUp className="h-4 w-4 shrink-0 text-[var(--melofy-muted)]" aria-hidden="true" />
          </button>

          <div className="flex shrink-0 items-center gap-1">
            <IconButton
              label={isPlaying ? 'Pause' : 'Play'}
              variant={hasTrack ? 'primary' : 'ghost'}
              size="md"
              disabled={!hasTrack}
              onClick={() => actions.togglePlay()}
              icon={
                isPlaying ? (
                  <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
                ) : (
                  <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                )
              }
            />

            {hasTrack ? (
              <IconButton
                label="Next track"
                size="md"
                onClick={() => actions.next(true)}
                icon={<SkipForward className="h-4 w-4" aria-hidden="true" />}
              />
            ) : (
              <Link
                to="/queue"
                className="inline-flex min-h-10 shrink-0 items-center rounded-full border border-[var(--melofy-border)] px-3 text-xs font-medium text-[var(--melofy-text)] hover:border-[var(--melofy-accent)]"
              >
                {t('player.queue')}
              </Link>
            )}
          </div>
        </div>
      </div>

      {expanded && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Expanded audio player"
          className="fixed inset-0 z-50 flex flex-col justify-between bg-[var(--melofy-bg)] px-5 pb-[calc(env(safe-area-inset-bottom)+1.5rem)] pt-[calc(env(safe-area-inset-top)+1rem)] text-[var(--melofy-text)] md:hidden"
        >
          {/* Sheet top header */}
          <div className="flex items-center justify-between gap-3">
            <button
              ref={closeButtonRef}
              type="button"
              onClick={closeSheet}
              aria-label="Close expanded player"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-text)] hover:border-[var(--melofy-accent)]"
            >
              <ChevronDown className="h-5 w-5" aria-hidden="true" />
            </button>

            <Badge tone={isPlaying ? 'accent' : 'neutral'}>
              {isPlaying ? 'Now Playing' : 'Audio Player'}
            </Badge>

            <Link
              to="/queue"
              onClick={() => setExpanded(false)}
              aria-label="Open play queue"
              className="inline-flex h-11 w-11 items-center justify-center rounded-full border border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-text)] hover:border-[var(--melofy-accent)]"
            >
              <ListMusic className="h-5 w-5" aria-hidden="true" />
            </Link>
          </div>

          {/* Cover & track details */}
          <div className="mx-auto flex w-full max-w-sm flex-col items-center space-y-5 text-center">
            {activeTrack ? (
              <>
                <img
                  src={activeTrack.coverUrl ?? PLACEHOLDER_COVER}
                  alt={`${activeTrack.title} cover`}
                  referrerPolicy="no-referrer"
                  onError={(event) => {
                    if (!event.currentTarget.src.endsWith(PLACEHOLDER_COVER)) {
                      event.currentTarget.src = PLACEHOLDER_COVER;
                    }
                  }}
                  className="aspect-square w-56 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] object-cover shadow-lg"
                />
                <div className="w-full space-y-1">
                  <h2 className="truncate text-xl font-bold text-[var(--melofy-text)]">
                    {activeTrack.title}
                  </h2>
                  <p className="truncate text-sm text-[var(--melofy-muted)]">
                    {activeTrack.albumTitle
                      ? `${artistsLabel} · ${activeTrack.albumTitle}`
                      : artistsLabel}
                  </p>
                </div>
              </>
            ) : (
              <div className="space-y-3 py-8">
                <div className="mx-auto flex h-24 w-24 items-center justify-center rounded-full bg-[var(--melofy-accent-soft)] text-[var(--melofy-accent)]">
                  <Disc3 className="h-12 w-12" aria-hidden="true" />
                </div>
                <h2 className="text-lg font-bold">No track selected</h2>
                <p className="text-sm text-[var(--melofy-muted)]">
                  Pick a track from Home, Search, or Queue to start listening.
                </p>
              </div>
            )}
          </div>

          {/* Interactive transport, seekbar, and audio volume */}
          <div className="mx-auto w-full max-w-sm space-y-5">
            <PlayerProgressBar disabled={!hasTrack} />

            <div className="flex items-center justify-between gap-2">
              <IconButton
                label={shuffleEnabled ? 'Disable shuffle' : 'Enable shuffle'}
                aria-pressed={shuffleEnabled}
                disabled={!canShuffle}
                onClick={() => actions.toggleShuffle()}
                icon={
                  <Shuffle
                    className={
                      shuffleEnabled
                        ? 'h-5 w-5 text-[var(--melofy-accent)]'
                        : 'h-5 w-5 text-[var(--melofy-muted)]'
                    }
                    aria-hidden="true"
                  />
                }
              />

              <IconButton
                label="Previous track"
                disabled={!hasTrack}
                onClick={() => actions.previous()}
                icon={<SkipBack className="h-5 w-5" aria-hidden="true" />}
              />

              <IconButton
                label={isPlaying ? 'Pause' : 'Play'}
                variant="primary"
                size="lg"
                disabled={!hasTrack}
                onClick={() => actions.togglePlay()}
                icon={
                  isPlaying ? (
                    <Pause className="h-6 w-6 fill-current" aria-hidden="true" />
                  ) : (
                    <Play className="h-6 w-6 fill-current" aria-hidden="true" />
                  )
                }
              />

              <IconButton
                label="Next track"
                disabled={!hasTrack}
                onClick={() => actions.next(true)}
                icon={<SkipForward className="h-5 w-5" aria-hidden="true" />}
              />

              <IconButton
                label={`Repeat mode: ${repeatMode}`}
                aria-pressed={repeatMode !== 'off'}
                disabled={!hasTrack}
                onClick={() => actions.cycleRepeat()}
                icon={
                  <RepeatIcon
                    className={
                      repeatMode !== 'off'
                        ? 'h-5 w-5 text-[var(--melofy-accent)]'
                        : 'h-5 w-5 text-[var(--melofy-muted)]'
                    }
                    aria-hidden="true"
                  />
                }
              />
            </div>

            {/* Interactive transport, seekbar, and volume */}
            <div className="flex items-center gap-3 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-3 py-2">
              <IconButton
                label={volume === 0 ? 'Unmute audio' : 'Mute audio'}
                size="sm"
                onClick={() =>
                  actions.setVolume(
                    volume > 0 ? 0 : lastNonZeroVolumeRef.current || DEFAULT_PLAYER_VOLUME,
                  )
                }
                icon={
                  volume === 0 ? (
                    <VolumeX className="h-4 w-4 text-[var(--melofy-muted)]" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-4 w-4 text-[var(--melofy-muted)]" aria-hidden="true" />
                  )
                }
              />
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={volume}
                aria-label="Audio volume"
                aria-valuetext={`${Math.round(volume * 100)}% volume`}
                onChange={(event) => actions.setVolume(Number(event.target.value))}
                style={{
                  background: `linear-gradient(to right, var(--melofy-primary) ${Math.round(volume * 100)}%, var(--melofy-border) ${Math.round(volume * 100)}%)`,
                }}
                className="h-1.5 flex-1 cursor-pointer appearance-none rounded-full accent-[var(--melofy-primary)]"
              />
              <span className="w-10 text-right text-xs tabular-nums text-[var(--melofy-muted)]">
                {Math.round(volume * 100)}%
              </span>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
