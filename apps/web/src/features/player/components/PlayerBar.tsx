import {
  Disc3,
  Heart,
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
import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { IconButton } from '../../../shared/components/index.js';
import { cn } from '../../../shared/utils/cn.js';
import { useOptionalLikedSongs } from '../../library/context/LikedSongsContext.js';
import { DEFAULT_PLAYER_VOLUME } from '../types/player.types.js';
import { usePlayerActions, usePlayerState } from '../context/PlayerContext.js';
import { PlayerProgressBar } from './PlayerProgressBar.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

/**
 * Fixed 88px Desktop & Tablet audio PlayerBar.
 * Controls transport, seekbar, shuffle, repeat, real audio volume, and queue link.
 */
export function PlayerBar() {
  const { t } = useTranslation();
  const { activeTrack, queue, isPlaying, volume, repeatMode, shuffleEnabled } = usePlayerState();
  const actions = usePlayerActions();
  const likedContext = useOptionalLikedSongs();
  const lastNonZeroVolumeRef = useRef<number>(DEFAULT_PLAYER_VOLUME);

  if (volume > 0) {
    lastNonZeroVolumeRef.current = volume;
  }

  const hasTrack = Boolean(activeTrack);
  const canShuffle = queue.length > 1;
  const RepeatIcon = repeatMode === 'one' ? Repeat1 : Repeat;
  const artistsLabel =
    activeTrack && activeTrack.artistNames.length > 0
      ? activeTrack.artistNames.join(', ')
      : 'Melofy Artist';

  const handleToggleMute = () => {
    if (volume > 0) {
      actions.setVolume(0);
    } else {
      actions.setVolume(lastNonZeroVolumeRef.current || DEFAULT_PLAYER_VOLUME);
    }
  };

  return (
    <footer
      aria-label="Player bar"
      data-testid="player-bar-slot"
      className="relative hidden h-[88px] shrink-0 items-center justify-between gap-4 border-t border-[var(--melofy-border)]/45 bg-[var(--melofy-surface)]/88 px-4 backdrop-blur-xl md:flex lg:px-6"
    >
      {/* Left: Active track summary */}
      <div className="flex min-w-0 flex-1 items-center gap-3 md:max-w-[230px] lg:max-w-[290px]">
        {activeTrack ? (
          <>
            {activeTrack.albumId ? (
              <Link
                to={`/album/${encodeURIComponent(activeTrack.albumId)}`}
                aria-label={`View album ${activeTrack.albumTitle ?? activeTrack.title}`}
                className={cn(
                  'shrink-0 overflow-hidden rounded-[var(--melofy-radius-sm)] shadow-md transition-transform duration-200 hover:scale-105',
                  isPlaying && 'melofy-playing-glow',
                )}
              >
                <img
                  src={activeTrack.coverUrl ?? PLACEHOLDER_COVER}
                  alt={`${activeTrack.title} cover`}
                  referrerPolicy="no-referrer"
                  onError={(event) => {
                    if (!event.currentTarget.src.endsWith(PLACEHOLDER_COVER)) {
                      event.currentTarget.src = PLACEHOLDER_COVER;
                    }
                  }}
                  className="h-11 w-11 object-cover"
                />
              </Link>
            ) : (
              <div
                className={cn(
                  'shrink-0 overflow-hidden rounded-[var(--melofy-radius-sm)] shadow-md',
                  isPlaying && 'melofy-playing-glow',
                )}
              >
                <img
                  src={activeTrack.coverUrl ?? PLACEHOLDER_COVER}
                  alt={`${activeTrack.title} cover`}
                  referrerPolicy="no-referrer"
                  onError={(event) => {
                    if (!event.currentTarget.src.endsWith(PLACEHOLDER_COVER)) {
                      event.currentTarget.src = PLACEHOLDER_COVER;
                    }
                  }}
                  className="h-11 w-11 object-cover"
                />
              </div>
            )}
            <div className="min-w-0 flex-1">
              {activeTrack.albumId ? (
                <Link
                  to={`/album/${encodeURIComponent(activeTrack.albumId)}`}
                  className="block truncate text-sm font-semibold text-[var(--melofy-text)] hover:underline"
                >
                  {activeTrack.title}
                </Link>
              ) : (
                <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                  {activeTrack.title}
                </p>
              )}
              <p className="truncate text-xs text-[var(--melofy-muted)]">
                {activeTrack.albumTitle
                  ? `${artistsLabel} · ${activeTrack.albumTitle}`
                  : artistsLabel}
              </p>
            </div>
            {likedContext && (
              <IconButton
                label={
                  likedContext.isLiked(activeTrack.id)
                    ? `Remove ${activeTrack.title} from liked songs`
                    : `Like ${activeTrack.title}`
                }
                aria-pressed={likedContext.isLiked(activeTrack.id)}
                size="sm"
                disabled={likedContext.pendingTrackIds.has(activeTrack.id)}
                onClick={() => void likedContext.toggleLike(activeTrack)}
                icon={
                  <Heart
                    className={cn(
                      'h-4 w-4',
                      likedContext.isLiked(activeTrack.id)
                        ? 'fill-[var(--melofy-accent)] text-[var(--melofy-accent)]'
                        : 'text-[var(--melofy-muted)]',
                    )}
                    aria-hidden="true"
                  />
                }
              />
            )}
          </>
        ) : (
          <>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-accent-soft)] text-[var(--melofy-accent)]">
              <Disc3 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-medium text-[var(--melofy-text)]">
                {t('player.idleTitle')}
              </p>
              <p className="truncate text-xs text-[var(--melofy-muted)]">
                {t('player.idleSubtitle')}
              </p>
            </div>
          </>
        )}
      </div>

      {/* Center: Transport controls + isolated seekbar */}
      <div className="flex min-w-0 max-w-lg flex-1 flex-col items-center gap-1">
        <div className="flex items-center gap-1.5 sm:gap-2">
          <IconButton
            label={shuffleEnabled ? 'Disable shuffle' : 'Enable shuffle'}
            aria-pressed={shuffleEnabled}
            size="sm"
            disabled={!canShuffle}
            onClick={() => actions.toggleShuffle()}
            icon={
              <Shuffle
                className={
                  shuffleEnabled
                    ? 'h-4 w-4 text-[var(--melofy-accent)]'
                    : 'h-4 w-4 text-[var(--melofy-muted)]'
                }
                aria-hidden="true"
              />
            }
          />

          <IconButton
            label="Previous track"
            size="sm"
            disabled={!hasTrack}
            onClick={() => actions.previous()}
            icon={<SkipBack className="h-4 w-4" aria-hidden="true" />}
          />

          <IconButton
            label={isPlaying ? 'Pause' : 'Play'}
            variant="primary"
            size="md"
            disabled={!hasTrack}
            onClick={() => actions.togglePlay()}
            className="shadow-md shadow-[var(--melofy-primary)]/30 hover:scale-105"
            icon={
              isPlaying ? (
                <Pause className="h-4 w-4 fill-current" aria-hidden="true" />
              ) : (
                <Play className="h-4 w-4 fill-current" aria-hidden="true" />
              )
            }
          />

          <IconButton
            label="Next track"
            size="sm"
            disabled={!hasTrack}
            onClick={() => actions.next(true)}
            icon={<SkipForward className="h-4 w-4" aria-hidden="true" />}
          />

          <IconButton
            label={`Repeat mode: ${repeatMode}`}
            aria-pressed={repeatMode !== 'off'}
            size="sm"
            disabled={!hasTrack}
            onClick={() => actions.cycleRepeat()}
            icon={
              <RepeatIcon
                className={
                  repeatMode !== 'off'
                    ? 'h-4 w-4 text-[var(--melofy-accent)]'
                    : 'h-4 w-4 text-[var(--melofy-muted)]'
                }
                aria-hidden="true"
              />
            }
          />
        </div>

        <PlayerProgressBar disabled={!hasTrack} compact />
      </div>

      {/* Right: Volume slider */}
      <div className="flex shrink-0 items-center gap-2 lg:gap-3">
        <div className="flex items-center gap-1.5">
          <IconButton
            label={volume === 0 ? 'Unmute audio' : 'Mute audio'}
            size="sm"
            onClick={handleToggleMute}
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
            className="melofy-slider h-1.5 w-16 cursor-pointer appearance-none rounded-full accent-[var(--melofy-primary)] lg:w-24"
          />
        </div>
      </div>
    </footer>
  );
}
