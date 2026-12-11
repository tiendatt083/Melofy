import type { AlbumDto, TrackDto } from '@melofy/shared';
import { Disc3, Loader2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  EmptyState,
  ErrorState,
  SectionHeader,
  Skeleton,
  TrackListHeader,
  TrackRow,
  TrackRowSkeleton,
} from '../../../shared/components/index.js';
import { AlbumHeader } from '../components/AlbumHeader.js';
import { useAlbumDetail } from '../hooks/useAlbumDetail.js';

export interface AlbumPageProps {
  onPlayAlbum?: (tracks: readonly TrackDto[], album: AlbumDto) => void;
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  onToggleLikeTrack?: (track: TrackDto) => void;
  likedTrackIds?: ReadonlySet<string>;
  onAddTrackToPlaylist?: (track: TrackDto) => void;
  onAddAlbumToPlaylist?: (album: AlbumDto, tracks: readonly TrackDto[]) => void;
}

function AlbumSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading album" className="space-y-8">
      <div className="flex flex-col gap-5 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-6 sm:flex-row sm:items-center">
        <Skeleton
          className="h-36 w-36 shrink-0 rounded-[var(--melofy-radius-md)]"
          label="Loading album cover"
        />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-4 w-32" label="Loading album release info" />
          <Skeleton className="h-8 w-60" label="Loading album title" />
          <Skeleton className="h-4 w-56" label="Loading album artist info" />
        </div>
      </div>

      <div className="space-y-3">
        <Skeleton className="h-6 w-36" label="Loading track list header" />
        {Array.from({ length: 6 }).map((_, index) => (
          <TrackRowSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

export function AlbumPage({
  onPlayAlbum,
  onPlayTrack,
  onToggleLikeTrack,
  likedTrackIds,
  onAddTrackToPlaylist,
  onAddAlbumToPlaylist,
}: AlbumPageProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const { id } = useParams<{ id: string }>();

  const {
    album,
    tracks,
    tracksPagination,
    isTracksComplete,
    totalDurationMs,
    error,
    loadMoreError,
    isLoading,
    isLoadingMoreTracks,
    reload,
    loadMoreTracks,
  } = useAlbumDetail(id);

  if (isLoading) {
    return <AlbumSkeleton />;
  }

  if (error) {
    const isNotFound =
      error.status === 404 || error.code === 'ALBUM_NOT_FOUND' || error.code === 'NOT_FOUND';

    if (isNotFound) {
      return (
        <EmptyState
          title={isVi ? 'Không tìm thấy album' : 'Album not found'}
          description={
            isVi
              ? 'Chúng tôi không tìm thấy album này trong danh mục Melofy.'
              : 'We could not find this album in the Melofy catalog.'
          }
          icon={<Disc3 className="h-6 w-6" aria-hidden="true" />}
          action={
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                to="/search"
                className="inline-flex min-h-10 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
              >
                {t('common.exploreCatalog')}
              </Link>
              <Link
                to="/"
                className="inline-flex min-h-10 items-center justify-center rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-4 py-2 text-sm font-medium text-[var(--melofy-text)] transition-colors hover:border-[var(--melofy-accent)]"
              >
                {t('common.backHome')}
              </Link>
            </div>
          }
        />
      );
    }

    return (
      <ErrorState
        title={isVi ? 'Không thể tải album' : 'Unable to load album'}
        message={
          error.status === 429 && error.retryAfter !== undefined
            ? `${error.message} ${isVi ? `Thử lại sau ${error.retryAfter} giây.` : `Try again in ${error.retryAfter}s.`}`
            : error.message
        }
        code={error.code}
        onRetry={reload}
      />
    );
  }

  if (!album) {
    return null;
  }

  const hasMoreTracks = Boolean(tracksPagination?.hasMore);

  return (
    <div className="space-y-8">
      <AlbumHeader
        album={album}
        tracks={tracks}
        isTracksComplete={isTracksComplete}
        hasMoreTracks={hasMoreTracks}
        totalDurationMs={totalDurationMs}
        onPlayAlbum={onPlayAlbum}
        onAddAlbumToPlaylist={onAddAlbumToPlaylist}
      />

      <section aria-labelledby="album-tracklist-heading" className="space-y-3">
        <SectionHeader
          headingId="album-tracklist-heading"
          title={t('album.trackList')}
          action={
            <div className="flex flex-wrap items-center gap-2">
              {tracks.length > 0 && (
                <span className="text-xs font-medium text-[var(--melofy-muted)]">
                  {hasMoreTracks
                    ? isVi
                      ? `${tracks.length}+ bài hát`
                      : `${tracks.length}+ tracks`
                    : isVi
                      ? `${tracks.length} bài hát`
                      : `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`}
                </span>
              )}
              <Badge tone="demo">{t('album.typeEyebrow')}</Badge>
            </div>
          }
        />

        {tracks.length === 0 ? (
          <EmptyState
            title={t('album.noTracksTitle')}
            description={t('album.noTracksDesc')}
            icon={<Disc3 className="h-6 w-6" aria-hidden="true" />}
          />
        ) : (
          <div className="space-y-4">
            <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2">
              <TrackListHeader hasActions={Boolean(onToggleLikeTrack || onAddTrackToPlaylist)} />

              <div className="divide-y divide-[var(--melofy-border)]/40">
                {tracks.map((track, index) => (
                  <TrackRow
                    key={track.id}
                    track={track}
                    index={index}
                    isLiked={likedTrackIds?.has(track.id) ?? false}
                    reserveActionSpace={Boolean(onToggleLikeTrack || onAddTrackToPlaylist)}
                    onPlay={onPlayTrack ? (selected) => onPlayTrack(selected, tracks) : undefined}
                    onToggleLike={onToggleLikeTrack}
                    onAddToPlaylist={onAddTrackToPlaylist}
                  />
                ))}
              </div>
            </div>

            {loadMoreError && (
              <ErrorState
                title={isVi ? 'Không thể tải thêm bài hát' : 'Unable to load more tracks'}
                message={loadMoreError.message}
                code={loadMoreError.code}
                onRetry={() => {
                  void loadMoreTracks();
                }}
              />
            )}

            {hasMoreTracks && (
              <div>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    void loadMoreTracks();
                  }}
                  disabled={isLoadingMoreTracks}
                  leftIcon={
                    isLoadingMoreTracks ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : undefined
                  }
                >
                  {isLoadingMoreTracks
                    ? isVi
                      ? 'Đang tải thêm bài hát...'
                      : 'Loading more tracks...'
                    : isVi
                      ? 'Tải thêm bài hát'
                      : 'Load more tracks'}
                </Button>
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
