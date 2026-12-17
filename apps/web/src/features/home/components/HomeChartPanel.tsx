import type { TopTrackItemDto, TrackDto } from '@melofy/shared';
import { Disc3, Flame, Headphones, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { TooltipIconButton } from '../../../shared/components/index.js';
import { cn } from '../../../shared/utils/cn.js';

export interface HomeChartPanelProps {
  items: readonly TopTrackItemDto[];
  fallbackTracks: readonly TrackDto[];
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
}

const RANK_STYLE: Record<number, string> = {
  1: 'bg-amber-400/20 text-amber-300 border-amber-400/50',
  2: 'bg-sky-400/20 text-sky-300 border-sky-400/45',
  3: 'bg-violet-400/20 text-violet-300 border-violet-400/45',
};

export function HomeChartPanel({ items, fallbackTracks, onPlayTrack }: HomeChartPanelProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';

  const chartEntries: Array<{ rank: number; track: TrackDto; plays: number }> =
    items.length > 0
      ? items.slice(0, 5).map((entry) => ({
          rank: entry.rank,
          track: entry.track,
          plays: entry.periodPlayCount || entry.track.playCount,
        }))
      : [...fallbackTracks]
          .sort((a, b) => b.playCount - a.playCount)
          .slice(0, 5)
          .map((track, idx) => ({
            rank: idx + 1,
            track,
            plays: track.playCount,
          }));

  if (chartEntries.length === 0) {
    return null;
  }

  const queueTracks = chartEntries.map((entry) => entry.track);
  const leader = chartEntries[0]!;
  const runnersUp = chartEntries.slice(1);

  return (
    <section
      aria-labelledby="home-top-chart"
      className="relative rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)]/50 bg-[var(--melofy-surface)] p-5 shadow-lg sm:p-6"
    >
      {leader.track.coverUrl && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 overflow-hidden rounded-[var(--melofy-radius-lg)]"
        >
          <img
            src={leader.track.coverUrl}
            alt=""
            referrerPolicy="no-referrer"
            className="melofy-ambient-drift h-full w-full object-cover opacity-15 blur-3xl"
          />
          <div className="absolute inset-0 bg-gradient-to-br from-[var(--melofy-surface)]/80 via-[var(--melofy-surface)]/85 to-[var(--melofy-surface)]/95" />
        </div>
      )}

      <div className="relative z-10 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--melofy-border)]/50 pb-4">
          <div>
            <span className="inline-flex items-center gap-1 rounded-full bg-[var(--melofy-accent)]/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-accent)]">
              <Flame className="h-3 w-3" aria-hidden="true" />
              {t('home.chartEyebrow')}
            </span>
            <h2
              id="home-top-chart"
              className="mt-1.5 text-xl font-bold tracking-tight text-[var(--melofy-text)] sm:text-2xl"
            >
              {t('home.chartTitle')}
            </h2>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            {onPlayTrack && queueTracks[0] && (
              <TooltipIconButton
                size="md"
                variant="primary"
                label={isVi ? 'Phát tất cả' : 'Play all'}
                onClick={() => onPlayTrack(queueTracks[0]!, queueTracks)}
                icon={<Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />}
              />
            )}
            <Link
              to="/top"
              className="text-sm font-medium text-[var(--melofy-accent)] hover:underline"
            >
              {t('home.viewAll')}
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          {/* #1 Champion Spotlight Card */}
          <div className="group flex flex-col justify-between gap-4 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-accent)]/35 bg-gradient-to-br from-[var(--melofy-accent)]/15 via-[var(--melofy-bg-elevated)]/90 to-[var(--melofy-bg-elevated)]/95 p-4 shadow-md transition-all duration-300 hover:border-[var(--melofy-accent)]/60 lg:col-span-5">
            <div className="flex items-start gap-4">
              <div className="relative h-28 w-28 shrink-0 overflow-hidden rounded-[var(--melofy-radius-md)] bg-[var(--melofy-surface-muted)] shadow-xl ring-1 ring-white/15 sm:h-32 sm:w-32">
                {leader.track.coverUrl ? (
                  <img
                    src={leader.track.coverUrl}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-[var(--melofy-muted)]">
                    <Disc3 className="h-8 w-8" aria-hidden="true" />
                  </div>
                )}
                <span className="absolute top-2 left-2 rounded-md border border-amber-400/60 bg-black/75 px-2 py-0.5 text-xs font-extrabold text-amber-300 backdrop-blur-sm">
                  #01
                </span>
              </div>

              <div className="min-w-0 flex-1 space-y-1.5 pt-1">
                <span className="inline-flex items-center gap-1 rounded-full bg-amber-400/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                  {isVi ? 'Dẫn đầu BXH' : 'Chart Leader'}
                </span>
                <p className="line-clamp-2 text-base font-bold text-[var(--melofy-text)] sm:text-lg">
                  {leader.track.title}
                </p>
                <p className="truncate text-xs text-[var(--melofy-muted)]">
                  {leader.track.artistNames.join(', ')}
                </p>
                {leader.track.albumTitle && (
                  <p className="truncate text-[11px] text-[var(--melofy-muted)]/80">
                    {leader.track.albumTitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex items-center justify-between gap-3 border-t border-[var(--melofy-border)]/50 pt-3">
              <span
                className="inline-flex items-center gap-1.5 text-xs font-medium tabular-nums text-[var(--melofy-muted)]"
                aria-label={`${leader.plays} total plays`}
              >
                <Headphones className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />
                <span>{leader.plays.toLocaleString()}</span>
              </span>

              <button
                type="button"
                aria-label={
                  isVi
                    ? `Phát hạng #1 ${leader.track.title}`
                    : `Play chart #1 ${leader.track.title}`
                }
                disabled={!onPlayTrack}
                onClick={() => onPlayTrack?.(leader.track, queueTracks)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[var(--melofy-primary)] text-white shadow-lg shadow-[var(--melofy-primary)]/35 transition-transform duration-200 hover:scale-105 hover:bg-[var(--melofy-primary-hover)] active:scale-95 disabled:cursor-default disabled:opacity-50"
              >
                <Play className="ml-0.5 h-4 w-4 fill-current" aria-hidden="true" />
              </button>
            </div>
          </div>

          {/* #2 to #5 Ranked Cards */}
          <ol className="space-y-2.5 lg:col-span-7">
            {runnersUp.map((entry) => {
              const rankTone =
                RANK_STYLE[entry.rank] ??
                'bg-[var(--melofy-surface-muted)] text-[var(--melofy-muted)] border-[var(--melofy-border)]';

              return (
                <li key={entry.track.id}>
                  <div className="group flex items-center gap-3.5 rounded-[var(--melofy-radius-md)] border border-transparent bg-[var(--melofy-bg-elevated)]/75 p-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--melofy-border)]/60 hover:bg-[var(--melofy-surface-hover)] hover:shadow-md">
                    <span
                      className={cn(
                        'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border text-xs font-bold tabular-nums',
                        rankTone,
                      )}
                    >
                      {String(entry.rank).padStart(2, '0')}
                    </span>

                    <div className="relative h-14 w-14 shrink-0 overflow-hidden rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-surface-muted)] shadow">
                      {entry.track.coverUrl ? (
                        <img
                          src={entry.track.coverUrl}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[var(--melofy-muted)]">
                          <Disc3 className="h-5 w-5" aria-hidden="true" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                        {entry.track.title}
                      </p>
                      <p className="truncate text-xs text-[var(--melofy-muted)]">
                        {entry.track.artistNames.join(', ')}
                      </p>
                    </div>

                    <span
                      className="hidden items-center gap-1 text-xs tabular-nums text-[var(--melofy-muted)] sm:inline-flex"
                      aria-label={`${entry.plays} total plays`}
                    >
                      <Headphones className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{entry.plays.toLocaleString()}</span>
                    </span>

                    <button
                      type="button"
                      aria-label={
                        isVi
                          ? `Phát hạng #${entry.rank} ${entry.track.title}`
                          : `Play chart #${entry.rank} ${entry.track.title}`
                      }
                      disabled={!onPlayTrack}
                      onClick={() => onPlayTrack?.(entry.track, queueTracks)}
                      className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-text)] transition-all duration-200 hover:scale-105 hover:border-[var(--melofy-accent)] hover:bg-[var(--melofy-accent)] hover:text-white active:scale-95 disabled:cursor-default disabled:opacity-50"
                    >
                      <Play className="ml-0.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
                    </button>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>
      </div>
    </section>
  );
}
