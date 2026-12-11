import type { TrackDto } from '@melofy/shared';
import { History, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  SectionHeader,
  Skeleton,
  TrackListHeader,
  TrackRow,
  TrackRowSkeleton,
} from '../../../shared/components/index.js';
import { useRecentlyPlayed } from '../hooks/useRecentlyPlayed.js';
import { DEFAULT_HISTORY_PAGE_LIMIT } from '../services/historyListApi.js';
import { groupHistoryByDate } from '../utils/groupHistoryByDate.js';

export interface RecentlyPlayedPageProps {
  pageSize?: number;
  now?: Date;
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  onAddTrackToPlaylist?: (track: TrackDto) => void;
  likedTrackIds?: ReadonlySet<string>;
  onToggleLikeTrack?: (track: TrackDto) => void;
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
}

function RecentlyPlayedSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading recently played" className="space-y-6">
      <div className="space-y-3">
        <Skeleton className="h-6 w-28" label="Loading date group header" />
        <div className="space-y-2 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-3">
          {Array.from({ length: 4 }).map((_, index) => (
            <TrackRowSkeleton key={index} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function RecentlyPlayedPage({
  pageSize = DEFAULT_HISTORY_PAGE_LIMIT,
  now,
  onPlayTrack,
  onAddTrackToPlaylist,
  likedTrackIds,
  onToggleLikeTrack,
  activeTrackId = null,
  isPlayerPlaying = false,
}: RecentlyPlayedPageProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const [isClearDialogOpen, setIsClearDialogOpen] = useState(false);

  const {
    items,
    pagination,
    error,
    loadMoreError,
    isLoading,
    isLoadingMore,
    isClearing,
    reload,
    loadMore,
    clearAll,
  } = useRecentlyPlayed(pageSize);

  const groups = groupHistoryByDate(items, now);
  const allTracks = items.map((entry) => entry.track);

  const handleConfirmClear = async () => {
    const cleared = await clearAll();
    if (cleared) {
      setIsClearDialogOpen(false);
    }
  };

  return (
    <div className="space-y-8">
      <SectionHeader
        as="h1"
        eyebrow="Your Activity"
        title="Recently Played"
        subtitle="Your listening sessions, most recent first."
        action={
          items.length > 0 && !isLoading && !error ? (
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setIsClearDialogOpen(true)}
              leftIcon={
                <Trash2 className="h-4 w-4 text-[var(--melofy-danger)]" aria-hidden="true" />
              }
              className="text-[var(--melofy-danger)] hover:border-[var(--melofy-danger)]"
            >
              {t('recent.clearHistory')}
            </Button>
          ) : undefined
        }
      />

      {isLoading && <RecentlyPlayedSkeleton />}

      {!isLoading && error && (
        <ErrorState
          title={isVi ? 'Không thể tải lịch sử nghe' : 'Unable to load playback history'}
          message={error.message}
          code={error.code}
          onRetry={reload}
        />
      )}

      {!isLoading && !error && items.length === 0 && (
        <EmptyState
          title={t('recent.emptyTitle')}
          description={t('recent.emptyDesc')}
          icon={<History className="h-6 w-6" aria-hidden="true" />}
          action={
            <Link
              to="/"
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
            >
              {t('recent.browseHome')}
            </Link>
          }
        />
      )}

      {!isLoading && !error && items.length > 0 && (
        <div className="space-y-8">
          {groups.map((group) => {
            const headingId = `history-group-${group.key}`;
            return (
              <section key={group.key} aria-labelledby={headingId} className="space-y-3">
                <SectionHeader
                  headingId={headingId}
                  title={group.label}
                  action={
                    <Badge tone="neutral">
                      {isVi
                        ? `${group.items.length} lượt nghe`
                        : `${group.items.length} ${group.items.length === 1 ? 'play' : 'plays'}`}
                    </Badge>
                  }
                />

                <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
                  <TrackListHeader
                    hasActions={Boolean(onToggleLikeTrack || onAddTrackToPlaylist)}
                  />

                  <div className="mt-1 divide-y divide-[var(--melofy-border)]/40">
                    {group.items.map((entry, index) => {
                      const isCurrent = activeTrackId === entry.track.id;
                      return (
                        <TrackRow
                          key={entry.id}
                          track={entry.track}
                          index={index}
                          showAlbum
                          reserveActionSpace={Boolean(onToggleLikeTrack || onAddTrackToPlaylist)}
                          isActive={isCurrent}
                          isPlaying={isCurrent && isPlayerPlaying}
                          isLiked={likedTrackIds?.has(entry.track.id) ?? false}
                          onPlay={
                            onPlayTrack ? (selected) => onPlayTrack(selected, allTracks) : undefined
                          }
                          onToggleLike={onToggleLikeTrack}
                          onAddToPlaylist={onAddTrackToPlaylist}
                        />
                      );
                    })}
                  </div>
                </div>
              </section>
            );
          })}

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
                  loadingText={isVi ? 'Đang tải lịch sử...' : 'Loading history...'}
                >
                  {t('common.loadMore')}
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={isClearDialogOpen}
        onClose={() => {
          if (!isClearing) setIsClearDialogOpen(false);
        }}
        onConfirm={() => void handleConfirmClear()}
        title={t('recent.clearTitle')}
        description={t('recent.clearDesc')}
        confirmLabel={t('recent.clearHistory')}
        tone="danger"
        isConfirming={isClearing}
      />
    </div>
  );
}
