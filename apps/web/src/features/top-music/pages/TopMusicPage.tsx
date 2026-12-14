import type { TopItemType, TopTimeRange, TrackDto } from '@melofy/shared';
import {
  BarChart3,
  Calendar,
  ChevronDown,
  Clock,
  ListPlus,
  Play,
  Sparkles,
  User,
} from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlbumCardSkeleton,
  Badge,
  Button,
  Dropdown,
  EmptyState,
  ErrorState,
  SectionHeader,
  Tabs,
  TooltipIconButton,
  TrackListHeader,
  TrackRow,
  TrackRowSkeleton,
  type DropdownItem,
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
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const chartType = parseChartType(searchParams.get('type'));
  const timeRange = parseTimeRange(searchParams.get('range'));
  const topActionsWidthClass = onToggleLikeTrack ? 'w-[128px]' : 'w-[96px]';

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
  const timeRangeLabelByValue: Record<TopTimeRange, string> = {
    short_term: t('top.range7d'),
    medium_term: t('top.range30d'),
    long_term: t('top.rangeAll'),
  };
  const timeRangeItems: DropdownItem[] = [
    {
      id: 'short_term',
      label: t('top.range7d'),
      icon: <Clock className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />,
      onSelect: () => updateTimeRange('short_term'),
    },
    {
      id: 'medium_term',
      label: t('top.range30d'),
      icon: <Calendar className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />,
      onSelect: () => updateTimeRange('medium_term'),
    },
    {
      id: 'long_term',
      label: t('top.rangeAll'),
      icon: <Sparkles className="h-4 w-4 text-amber-500" aria-hidden="true" />,
      onSelect: () => updateTimeRange('long_term'),
    },
  ];

  return (
    <div className="space-y-8">
      <SectionHeader
        as="h1"
        eyebrow={t('top.eyebrow')}
        title={t('top.title')}
        subtitle={t('top.subtitle')}
        action={
          chartType === 'tracks' && trackDtos.length > 0 && onPlayAll ? (
            <TooltipIconButton
              variant="primary"
              size="lg"
              tooltipAlign="right"
              label={t('top.playTopTracks')}
              onClick={() => onPlayAll(trackDtos)}
              icon={<Play className="ml-0.5 h-5 w-5 fill-current" aria-hidden="true" />}
            />
          ) : undefined
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-4">
        <Tabs
          items={[
            { value: 'tracks', label: t('top.topTracks') },
            { value: 'artists', label: t('top.topArtists') },
          ]}
          value={chartType}
          onChange={updateChartType}
          ariaLabel="Chart category"
        />

        <Dropdown
          triggerLabel={isVi ? 'Chọn khoảng thời gian xếp hạng' : 'Chart time range'}
          triggerClassName="min-h-10 w-auto min-w-[152px] justify-between gap-2.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface-elevated)] px-3.5 py-2 text-sm font-medium text-[var(--melofy-text)] hover:border-[var(--melofy-accent)] hover:bg-[var(--melofy-surface-hover)]"
          triggerIcon={
            <>
              <span className="inline-flex items-center gap-2">
                <Calendar className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />
                <span>{timeRangeLabelByValue[timeRange]}</span>
              </span>
              <ChevronDown className="h-4 w-4 text-[var(--melofy-muted)]" aria-hidden="true" />
            </>
          }
          items={timeRangeItems}
        />
      </div>

      {isLoading && <TopChartsSkeleton type={chartType} />}

      {!isLoading && error && (
        <ErrorState
          title={isVi ? 'Không thể tải bảng xếp hạng' : 'Unable to load Top charts'}
          message={error.message}
          code={error.code}
          onRetry={reload}
        />
      )}

      {!isLoading && !error && isEmpty && (
        <EmptyState
          title={isVi ? 'Chưa có dữ liệu xếp hạng' : 'No chart rankings yet'}
          description={
            isVi
              ? 'Phát nhạc trên Melofy để tạo bảng xếp hạng Top Bài hát và Top Nghệ sĩ cho khoảng thời gian này.'
              : 'Play tracks across Melofy to populate Top Tracks and Top Artists rankings for this time window.'
          }
          icon={<BarChart3 className="h-6 w-6" aria-hidden="true" />}
        />
      )}

      {!isLoading && !error && chartType === 'tracks' && tracks.length > 0 && (
        <section aria-label="Top tracks chart" className="space-y-4">
          <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
            <TrackListHeader
              hasActions
              actionsLabel={t('common.actions')}
              actionsWidthClassName={topActionsWidthClass}
            />

            <div className="mt-1 divide-y divide-[var(--melofy-border)]/40">
              {tracks.map((item) => {
                const isCurrent = activeTrackId === item.track.id;
                const firstArtistId = item.track.artistIds[0];
                const extraActions: DropdownItem[] = [];

                if (onAddToQueue) {
                  extraActions.push({
                    id: 'add-to-queue',
                    label: t('common.addToQueue'),
                    icon: <ListPlus className="h-4 w-4" aria-hidden="true" />,
                    onSelect: () => onAddToQueue(item.track),
                  });
                }

                if (firstArtistId) {
                  extraActions.push({
                    id: 'view-artist',
                    label: t('common.viewArtist'),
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
                    reserveActionSpace
                    actionsWidthClassName={topActionsWidthClass}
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
                      <span
                        title={
                          item.periodPlayCount !== item.track.playCount
                            ? formatPlayCount(item.periodPlayCount)
                            : undefined
                        }
                      >
                        <Badge tone={item.rank <= 3 ? 'accent' : 'neutral'}>#{item.rank}</Badge>
                      </span>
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
                  loadingText={isVi ? 'Đang tải bảng xếp hạng...' : 'Loading rankings...'}
                >
                  {t('common.loadMore')}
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
                  loadingText={isVi ? 'Đang tải bảng xếp hạng...' : 'Loading rankings...'}
                >
                  {t('common.loadMore')}
                </Button>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
