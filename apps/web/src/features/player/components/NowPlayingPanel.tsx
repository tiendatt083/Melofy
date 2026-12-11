import { Disc3, ListMusic, Play } from 'lucide-react';
import { Fragment } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Badge } from '../../../shared/components/index.js';
import { formatPlayCount } from '../../../shared/utils/format.js';
import { usePlayerActions, usePlayerState } from '../context/PlayerContext.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface NowPlayingPanelProps {
  onNavigate?: () => void;
}

/**
 * Right panel content (used in Desktop 300px aside and Tablet slide-over drawer).
 * Displays active track artwork, artist/album links, play count, and Up Next preview.
 */
export function NowPlayingPanel({ onNavigate }: NowPlayingPanelProps) {
  const { t, i18n } = useTranslation();
  const { activeTrack, activeIndex, isPlaying, queue } = usePlayerState();
  const actions = usePlayerActions();

  const upcomingPreview = activeIndex >= 0 ? queue.slice(activeIndex + 1, activeIndex + 4) : [];
  const totalUpcomingCount = activeIndex >= 0 ? Math.max(0, queue.length - activeIndex - 1) : 0;

  return (
    <div className="flex h-full flex-col justify-between gap-5 overflow-y-auto p-5">
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[var(--melofy-text)]">
            {t('player.nowPlaying')}
          </h2>
          {!isPlaying ? (
            <Badge tone="neutral">
              {activeTrack
                ? i18n.resolvedLanguage === 'vi'
                  ? 'Tạm dừng'
                  : 'Paused'
                : t('player.ready')}
            </Badge>
          ) : null}
        </div>

        {activeTrack ? (
          <div className="space-y-4">
            <div className="overflow-hidden rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)]">
              <img
                src={activeTrack.coverUrl ?? PLACEHOLDER_COVER}
                alt={`${activeTrack.title} cover`}
                onError={(event) => {
                  if (!event.currentTarget.src.endsWith(PLACEHOLDER_COVER)) {
                    event.currentTarget.src = PLACEHOLDER_COVER;
                  }
                }}
                className="aspect-square w-full object-cover"
              />
            </div>

            <div className="space-y-1">
              <Link
                to={`/album/${encodeURIComponent(activeTrack.albumId)}`}
                onClick={onNavigate}
                className="block truncate text-base font-bold text-[var(--melofy-text)] hover:underline"
              >
                {activeTrack.title}
              </Link>
              <p className="truncate text-xs text-[var(--melofy-muted)]">
                {activeTrack.artistNames.map((artistName, index) => {
                  const artistId = activeTrack.artistIds[index];
                  return (
                    <Fragment key={`${artistId ?? artistName}-${index}`}>
                      {index > 0 && ', '}
                      {artistId ? (
                        <Link
                          to={`/artist/${encodeURIComponent(artistId)}`}
                          onClick={onNavigate}
                          className="hover:text-[var(--melofy-text)] hover:underline"
                        >
                          {artistName}
                        </Link>
                      ) : (
                        <span>{artistName}</span>
                      )}
                    </Fragment>
                  );
                })}
              </p>
              <p className="truncate text-[11px] text-[var(--melofy-muted)]">
                {activeTrack.albumTitle} · {formatPlayCount(activeTrack.playCount)}
              </p>
            </div>
          </div>
        ) : (
          <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] p-4 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-[var(--melofy-accent-soft)] text-[var(--melofy-accent)]">
              <Disc3 className="h-7 w-7" aria-hidden="true" />
            </div>
            <p className="mt-3 text-sm font-semibold text-[var(--melofy-text)]">
              {t('player.noTrackSelected')}
            </p>
            <p className="mt-1 text-xs text-[var(--melofy-muted)]">{t('player.noTrackHint')}</p>
          </div>
        )}

        <div className="space-y-2 pt-1">
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold uppercase tracking-wider text-[var(--melofy-muted)]">
              {t('player.upNext')}
            </p>
            <span className="text-xs text-[var(--melofy-muted)]">
              {totalUpcomingCount} {totalUpcomingCount === 1 ? 'track' : 'tracks'}
            </span>
          </div>

          {upcomingPreview.length > 0 ? (
            <ul className="space-y-1.5">
              {upcomingPreview.map((item) => (
                <li key={item.queueId}>
                  <button
                    type="button"
                    onClick={() => actions.selectQueueItem(item.queueId, true)}
                    className="group flex w-full items-center gap-2.5 rounded-[var(--melofy-radius-sm)] border border-transparent bg-[var(--melofy-bg)] p-2 text-left transition-colors hover:border-[var(--melofy-border)] hover:bg-[var(--melofy-surface-hover)]"
                  >
                    <img
                      src={item.track.coverUrl ?? PLACEHOLDER_COVER}
                      alt={`${item.track.title} cover`}
                      onError={(event) => {
                        if (!event.currentTarget.src.endsWith(PLACEHOLDER_COVER)) {
                          event.currentTarget.src = PLACEHOLDER_COVER;
                        }
                      }}
                      className="h-9 w-9 shrink-0 rounded object-cover"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-medium text-[var(--melofy-text)]">
                        {item.track.title}
                      </p>
                      <p className="truncate text-[11px] text-[var(--melofy-muted)]">
                        {item.track.artistNames.join(', ')}
                      </p>
                    </div>
                    <Play
                      className="h-3.5 w-3.5 shrink-0 text-[var(--melofy-muted)] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none"
                      aria-hidden="true"
                    />
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] p-3 text-xs text-[var(--melofy-muted)]">
              {t('player.emptyQueueHint')}
            </div>
          )}
        </div>
      </div>

      <Link
        to="/queue"
        onClick={onNavigate}
        className="inline-flex min-h-10 items-center justify-center gap-2 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] px-3 text-xs font-medium text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)]"
      >
        <ListMusic className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{t('player.openQueue')}</span>
      </Link>
    </div>
  );
}
