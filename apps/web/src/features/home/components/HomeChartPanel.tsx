import type { TopTrackItemDto, TrackDto } from '@melofy/shared';
import { Disc3, Flame, Headphones, Play } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { Button } from '../../../shared/components/index.js';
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

  return (
    <section
      aria-labelledby="home-top-chart"
      className="flex h-full flex-col rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-gradient-to-b from-[var(--melofy-accent)]/12 via-[var(--melofy-surface)] to-[var(--melofy-surface)] p-4 sm:p-5"
    >
      <div className="flex items-start justify-between gap-3 border-b border-[var(--melofy-border)]/70 pb-3.5">
        <div>
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--melofy-accent)]/15 px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-accent)]">
            <Flame className="h-3 w-3" aria-hidden="true" />
            {t('home.chartEyebrow')}
          </span>
          <h2
            id="home-top-chart"
            className="mt-1.5 text-lg font-bold tracking-tight text-[var(--melofy-text)] sm:text-xl"
          >
            {t('home.chartTitle')}
          </h2>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          {onPlayTrack && queueTracks[0] && (
            <Button
              size="sm"
              variant="primary"
              aria-label={isVi ? 'Phát BXH bài hát' : 'Play chart'}
              onClick={() => onPlayTrack(queueTracks[0]!, queueTracks)}
            >
              <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
              <span>{isVi ? 'Phát' : 'Play'}</span>
            </Button>
          )}
          <Link
            to="/top"
            className="text-xs font-medium text-[var(--melofy-accent)] hover:underline"
          >
            {t('home.viewAll')}
          </Link>
        </div>
      </div>

      <ol className="mt-3 flex-1 space-y-2">
        {chartEntries.map((entry) => {
          const isLeader = entry.rank === 1;
          const rankTone =
            RANK_STYLE[entry.rank] ??
            'bg-[var(--melofy-surface-muted)] text-[var(--melofy-muted)] border-[var(--melofy-border)]';

          return (
            <li key={entry.track.id}>
              <div
                className={cn(
                  'group flex items-center gap-3 rounded-[var(--melofy-radius-md)] border px-2.5 py-2 transition-colors',
                  isLeader
                    ? 'border-[var(--melofy-accent)]/40 bg-[var(--melofy-bg-elevated)]/90'
                    : 'border-transparent hover:border-[var(--melofy-border)] hover:bg-[var(--melofy-surface-hover)]',
                )}
              >
                <span
                  className={cn(
                    'flex h-7 w-7 shrink-0 items-center justify-center rounded-md border text-xs font-bold tabular-nums',
                    rankTone,
                  )}
                >
                  {String(entry.rank).padStart(2, '0')}
                </span>

                <div
                  className={cn(
                    'relative shrink-0 overflow-hidden rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-surface-muted)]',
                    isLeader ? 'h-12 w-12' : 'h-10 w-10',
                  )}
                >
                  {entry.track.coverUrl ? (
                    <img src={entry.track.coverUrl} alt="" className="h-full w-full object-cover" />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[var(--melofy-muted)]">
                      <Disc3 className="h-4 w-4" aria-hidden="true" />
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
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)] hover:bg-[var(--melofy-accent)] hover:text-white disabled:cursor-default disabled:opacity-50"
                >
                  <Play className="ml-0.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
                </button>
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}
