import type { TopItemType, TopTimeRange, TrackDto } from '@melofy/shared';
import { BarChart3, ListPlus, Play, User } from 'lucide-react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlbumCardSkeleton,
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SectionHeader,
  Tabs,
  TrackRow,
  TrackRowSkeleton,
  type DropdownItem,
  type TabOption,
} from '../../../shared/components/index.js';
import { formatPlayCount } from '../../../shared/utils/format.js';
import { TopArtistCard } from '../components/TopArtistCard.js';
import { useTopCharts } from '../hooks/useTopCharts.js';
import { DEFAULT_TOP_CHARTS_LIMIT } from '../services/topMusicApi.js';

export interface TopMusicPageProps {
  pageSize?: number;
  onPlayAll?: (tracks: readonly TrackDto[]) => void;
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  onAddToQueue?: (track: TrackDto) => void;
  onAddTrackToPlaylist?: (track: TrackDto) => void;
  likedTrackIds?: ReadonlySet<string>;
  onToggleLikeTrack?: (track: TrackDto) => void;
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
}

const CHART_TYPE_TABS: readonly TabOption<TopItemType>[] = [
  { value: 'tracks', label: 'Top Tracks' },
  { value: 'artists', label: 'Top Artists' },
];

const TIME_RANGE_TABS: readonly TabOption<TopTimeRange>[] = [
  { value: 'short_term', label: '7 days' },
  { value: 'medium_term', label: '30 days' },
  { value: 'long_term', label: 'All time' },
];

function parseChartType(raw: string | null): TopItemType {
  return raw === 'artists' ? 'artists' : 'tracks';
}

function parseTimeRange(raw: string | null): TopTimeRange {
  if (raw === 'short_term' || raw === 'medium_term' || raw === 'long_term') {
    return raw;
  }
  return 'medium_term';
}

function TopChartsSkeleton({ type }: { type: TopItemType }) {
  if (type === 'artists') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading top artists"
        className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4"
      >
        {Array.from({ length: 4 }).map((_, index) => (
          <AlbumCardSkeleton key={index} />
        ))}
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading top tracks"
      className="space-y-2 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-3"
    >
      {Array.from({ length: 5 }).map((_, index) => (
        <TrackRowSkeleton key={index} />
      ))}
    </div>
  );
}

export function TopMusicPage({
  pageSize = DEFAULT_TOP_CHARTS_LIMIT,
  onPlayAll,
  onPlayTrack,
  onAddToQueue,
  onAddTrackToPlaylist,
  likedTrackIds,
  onToggleLikeTrack,
  activeTrackId = null,
  isPlayerPlaying = false,
}: TopMusicPageProps) {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const chartType = parseChartType(searchParams.get('type'));
  const timeRange = parseTimeRange(searchParams.get('range'));

  const {
    tracks,
    artists,
    pagination,
    error,
    loadMoreError,
    isLoading,
    isLoadingMore,
    reload,
    loadMore,
  } = useTopCharts(chartType, timeRange, pageSize);

  const updateChartType = (nextType: TopItemType) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      next.set('type', nextType);
      if (!next.has('range')) {
        next.set('range', timeRange);
      }
      return next;
    });
  };

  const updateTimeRange = (nextRange: TopTimeRange) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (!next.has('type')) {
        next.set('type', chartType);
      }
      next.set('range', nextRange);
      return next;
    });
  };

  const trackDtos = tracks.map((item) => item.track);
  const isEmpty = chartType === 'tracks' ? tracks.length === 0 : artists.length === 0;

  return (
    <div className="space-y-8">
      <SectionHeader
        as="h1"
        eyebrow="Charts"
        title="Top Music"
        subtitle="Real listener rankings powered by Melofy track play counts."
        action={
          chartType === 'tracks' && trackDtos.length > 0 && onPlayAll ? (
            <Button
              variant="primary"
              onClick={() => onPlayAll(trackDtos)}
              leftIcon={<Play className="h-4 w-4 fill-current" aria-hidden="true" />}
            >
              Play top tracks
            </Button>
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          items={CHART_TYPE_TABS}
          value={chartType}
          onChange={updateChartType}
          ariaLabel="Chart category"
        />

        <Tabs
          items={TIME_RANGE_TABS}
          value={timeRange}
          onChange={updateTimeRange}
          ariaLabel="Chart time range"
        />
      </div>

      {isLoading && <TopChartsSkeleton type={chartType} />}

      {!isLoading && error && (
        <ErrorState
          title="Unable to load Top charts"
          message={error.message}
          code={error.code}
          onRetry={reload}
        />
      )}

      {!isLoading && !error && isEmpty && (
        <EmptyState
          title="No chart rankings yet"
          description="Play tracks across Melofy to populate Top Tracks and Top Artists rankings for this time window."
          icon={<BarChart3 className="h-6 w-6" aria-hidden="true" />}
        />
      )}

      {!isLoading && !error && chartType === 'tracks' && tracks.length > 0 && (
        <section aria-label="Top tracks chart" className="space-y-4">
          <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
            <div className="hidden items-center gap-3 border-b border-[var(--melofy-border)] px-3 py-2 text-xs font-semibold uppercase tracking-wider text-[var(--melofy-muted)] md:flex">
              <span className="w-8 text-center">#</span>
              <span className="w-10 shrink-0" aria-hidden="true" />
              <span className="min-w-0 flex-1">Track</span>
              <span className="min-w-0 flex-1">Album</span>
              <span className="shrink-0">Plays</span>
              <span className="shrink-0">Time</span>
            </div>

            <div className="mt-1 divide-y divide-[var(--melofy-border)]/40">
              {tracks.map((item) => {
                const isCurrent = activeTrackId === item.track.id;
                const firstArtistId = item.track.artistIds[0];
                const extraActions: DropdownItem[] = [];

                if (onAddToQueue) {
                  extraActions.push({
                    id: 'add-to-queue',
                    label: 'Add to queue',
                    icon: <ListPlus className="h-4 w-4" aria-hidden="true" />,
                    onSelect: () => onAddToQueue(item.track),
                  });
                }

                if (firstArtistId) {
                  extraActions.push({
                    id: 'view-artist',
                    label: 'View artist',
                    icon: <User className="h-4 w-4" aria-hidden="true" />,
                    onSelect: () => navigate(`/artist/${encodeURIComponent(firstArtistId)}`),
                  });
                }

                return (
                  <TrackRow
                    key={item.track.id}
                    track={item.track}
                    index={item.rank - 1}
                    showAlbum
                    isActive={isCurrent}
                    isPlaying={isCurrent && isPlayerPlaying}
                    isLiked={likedTrackIds?.has(item.track.id) ?? false}
                    onPlay={
                      onPlayTrack ? (selected) => onPlayTrack(selected, trackDtos) : undefined
                    }
                    onToggleLike={onToggleLikeTrack}
                    onAddToPlaylist={onAddTrackToPlaylist}
                    actions={extraActions.length > 0 ? extraActions : undefined}
                    trailingSlot={
                      <div className="flex items-center gap-2">
                        {item.periodPlayCount !== item.track.playCount && (
                          <span className="hidden text-xs tabular-nums text-[var(--melofy-muted)] lg:inline">
                            {formatPlayCount(item.periodPlayCount)} in window
                          </span>
                        )}
                        <Badge tone={item.rank <= 3 ? 'accent' : 'neutral'}>#{item.rank}</Badge>
                      </div>
                    }
                  />
                );
              })}
            </div>
          </div>

          {(pagination?.hasMore || loadMoreError) && (
            <div className="flex flex-col items-center gap-3 pt-2">
              {loadMoreError && (
                <p role="alert" className="text-xs text-[var(--melofy-danger)]">
                  {loadMoreError.message}
                </p>
              )}
              {pagination?.hasMore && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void loadMore()}
                  isLoading={isLoadingMore}
                  loadingText="Loading rankings..."
                >
                  Load more
                </Button>
              )}
            </div>
          )}
        </section>
      )}

      {!isLoading && !error && chartType === 'artists' && artists.length > 0 && (
        <section aria-label="Top artists chart" className="space-y-4">
          <div className="grid grid-cols-1 gap-4 min-[360px]:grid-cols-2 lg:grid-cols-4">
            {artists.map((item) => (
              <TopArtistCard key={item.artist.id} item={item} />
            ))}
          </div>

          {(pagination?.hasMore || loadMoreError) && (
            <div className="flex flex-col items-center gap-3 pt-2">
              {loadMoreError && (
                <p role="alert" className="text-xs text-[var(--melofy-danger)]">
                  {loadMoreError.message}
                </p>
              )}
              {pagination?.hasMore && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => void loadMore()}
                  isLoading={isLoadingMore}
                  loadingText="Loading rankings..."
                >
                  Load more
                </Button>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
