import type { AdminAlbumDetailDto, AdminAlbumSummaryDto, TrackDto } from '@melofy/shared';
import {
  ArrowLeft,
  Disc3,
  Eye,
  EyeOff,
  ListMusic,
  Music2,
  Pause,
  Play,
  Trash2,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  SearchInput,
  Skeleton,
  TooltipIconButton,
  notify,
} from '../../../shared/components/index.js';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import {
  formatDuration,
  formatPlayCount,
  formatReleaseYear,
} from '../../../shared/utils/format.js';
import { useAdminAlbums } from '../hooks/useAdminAlbums.js';
import { fetchAdminAlbumDetail } from '../services/adminApi.js';
import { StatusFilterDropdown } from './StatusFilterDropdown.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface AlbumModerationTabProps {
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
  onPlayTrack: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
}

export function AlbumModerationTab({
  activeTrackId,
  isPlayerPlaying = false,
  onPlayTrack,
}: AlbumModerationTabProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';

  const {
    statusFilter,
    setStatusFilter,
    searchInput,
    setSearchInput,
    albums,
    hasMore,
    isLoading,
    isLoadingMore,
    error,
    pendingAlbumIds,
    refetch,
    loadMore,
    toggleVisibility,
    deleteAlbum,
  } = useAdminAlbums();

  const [selectedAlbumId, setSelectedAlbumId] = useState<string | null>(null);
  const [albumDetail, setAlbumDetail] = useState<AdminAlbumDetailDto | null>(null);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);
  const [detailError, setDetailError] = useState<ApiClientError | null>(null);
  const [detailReloadTick, setDetailReloadTick] = useState(0);

  const [deleteTarget, setDeleteTarget] = useState<AdminAlbumSummaryDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (!selectedAlbumId) {
      setAlbumDetail(null);
      setDetailError(null);
      setIsLoadingDetail(false);
      return;
    }

    const controller = new AbortController();
    setIsLoadingDetail(true);
    setDetailError(null);

    fetchAdminAlbumDetail(selectedAlbumId, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setAlbumDetail(res);
      })
      .catch((err: unknown) => {
        if (isAbortError(err) || controller.signal.aborted) return;
        setDetailError(normalizeAxiosError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoadingDetail(false);
        }
      });

    return () => controller.abort();
  }, [detailReloadTick, selectedAlbumId]);

  const handleToggleVisibility = async (album: AdminAlbumSummaryDto) => {
    try {
      const updated = await toggleVisibility(album);
      setAlbumDetail((prev) =>
        prev && prev.album.id === updated.id
          ? {
              album: updated,
              tracks: prev.tracks.map((track) => ({ ...track, status: updated.status })),
            }
          : prev,
      );
      notify.success(
        updated.status === 'HIDDEN'
          ? isVi
            ? `Đã ẩn album "${updated.title}".`
            : `Hidden "${updated.title}" from public catalog.`
          : isVi
            ? `Đã hiển thị lại album "${updated.title}".`
            : `Restored "${updated.title}" to public catalog.`,
      );
    } catch (err) {
      notify.error(normalizeAxiosError(err).message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    const deletedId = deleteTarget.id;
    const deletedTitle = deleteTarget.title;
    try {
      await deleteAlbum(deletedId);
      notify.success(
        isVi
          ? `Đã xóa vĩnh viễn album "${deletedTitle}".`
          : `Permanently deleted "${deletedTitle}".`,
      );
      setDeleteTarget(null);
      if (selectedAlbumId === deletedId) {
        setSelectedAlbumId(null);
        setAlbumDetail(null);
      }
    } catch (err) {
      notify.error(normalizeAxiosError(err).message);
    } finally {
      setIsDeleting(false);
    }
  };

  if (selectedAlbumId) {
    const activeAlbum = albumDetail?.album;
    const isHidden = activeAlbum?.status === 'HIDDEN';
    const isPending = activeAlbum ? pendingAlbumIds.has(activeAlbum.id) : false;

    return (
      <section
        aria-label={isVi ? 'Chi tiết kiểm duyệt album' : 'Album moderation details'}
        className="space-y-5 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
      >
        <div>
          <Button
            type="button"
            variant="secondary"
            size="sm"
            leftIcon={<ArrowLeft className="h-4 w-4" aria-hidden="true" />}
            onClick={() => setSelectedAlbumId(null)}
          >
            {isVi ? 'Quay lại danh sách album' : 'Back to albums list'}
          </Button>
        </div>

        {isLoadingDetail ? (
          <div
            className="space-y-4"
            role="status"
            aria-busy="true"
            aria-label="Loading album detail"
          >
            <Skeleton className="h-44 w-full" label="Loading album overview" />
            <Skeleton className="h-48 w-full" label="Loading album tracks" />
          </div>
        ) : detailError || !albumDetail || !activeAlbum ? (
          <ErrorState
            title={isVi ? 'Không thể tải chi tiết album' : 'Unable to load album details'}
            message={detailError?.message ?? (isVi ? 'Không tìm thấy album.' : 'Album not found.')}
            onRetry={() => setDetailReloadTick((tick) => tick + 1)}
          />
        ) : (
          <>
            <div className="flex flex-col gap-5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-4 sm:flex-row sm:items-start">
              <img
                src={activeAlbum.coverUrl ?? PLACEHOLDER_COVER}
                alt={activeAlbum.title}
                onError={(event) => {
                  event.currentTarget.src = PLACEHOLDER_COVER;
                }}
                className="h-36 w-36 shrink-0 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] object-cover"
              />

              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--melofy-accent)]">
                    {isVi ? 'CHI TIẾT ALBUM' : 'ALBUM DETAILS'}
                  </span>
                  <Badge tone={isHidden ? 'demo' : 'accent'}>
                    {isHidden ? (
                      <EyeOff className="h-3 w-3" aria-hidden="true" />
                    ) : (
                      <Eye className="h-3 w-3" aria-hidden="true" />
                    )}
                    <span>{activeAlbum.status}</span>
                  </Badge>
                </div>

                <h2 className="text-xl font-bold tracking-tight text-[var(--melofy-text)] sm:text-2xl">
                  {activeAlbum.title}
                </h2>

                <p className="text-xs text-[var(--melofy-muted)]">
                  {activeAlbum.artistNames.join(', ') ||
                    (isVi ? 'Chưa rõ nghệ sĩ' : 'Unknown artist')}
                  {formatReleaseYear(activeAlbum.releaseDate)
                    ? ` · ${formatReleaseYear(activeAlbum.releaseDate)}`
                    : ''}
                  {` · ${albumDetail.tracks.length} ${isVi ? 'bài hát' : 'tracks'}`}
                  {` · ${isVi ? 'Nguồn' : 'Owner'}: ${activeAlbum.ownerDisplayName ?? (isVi ? 'Hệ thống / Jamendo' : 'System / Jamendo')}`}
                </p>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <TooltipIconButton
                    variant="secondary"
                    size="sm"
                    tooltipAlign="left"
                    label={
                      isHidden
                        ? `Restore album ${activeAlbum.title}`
                        : `Hide album ${activeAlbum.title}`
                    }
                    tooltip={
                      isHidden
                        ? isVi
                          ? 'Hiện album'
                          : 'Show album'
                        : isVi
                          ? 'Ẩn album'
                          : 'Hide album'
                    }
                    onClick={() => void handleToggleVisibility(activeAlbum)}
                    isLoading={isPending}
                    icon={
                      isHidden ? (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      )
                    }
                  />

                  <TooltipIconButton
                    variant="danger"
                    size="sm"
                    label={`Delete album permanently ${activeAlbum.title}`}
                    tooltip={isVi ? 'Xóa album' : 'Delete album'}
                    onClick={() => setDeleteTarget(activeAlbum)}
                    disabled={isPending}
                    icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                  />
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <h3 className="text-base font-semibold">
                {isVi ? 'Danh sách các bài nhạc' : 'Album tracks'} ({albumDetail.tracks.length})
              </h3>

              {albumDetail.tracks.length === 0 ? (
                <EmptyState
                  icon={<Music2 className="h-8 w-8" />}
                  title={isVi ? 'Album chưa có bài nhạc nào' : 'No tracks in album'}
                  description={
                    isVi
                      ? 'Hiện chưa có bài nhạc nào thuộc album này.'
                      : 'There are currently no tracks linked to this album.'
                  }
                />
              ) : (
                <div className="space-y-2">
                  {albumDetail.tracks.map((track) => {
                    const isActive = activeTrackId === track.id;
                    const isPlayingCurrent = isActive && isPlayerPlaying;
                    const trackHidden = track.status === 'HIDDEN';

                    return (
                      <div
                        key={track.id}
                        data-testid={`admin-album-track-${track.id}`}
                        className="flex flex-col gap-2 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 flex-1 items-center gap-3">
                          <IconButton
                            label={
                              isPlayingCurrent ? `Pause ${track.title}` : `Play ${track.title}`
                            }
                            icon={
                              isPlayingCurrent ? (
                                <Pause className="h-4 w-4" aria-hidden="true" />
                              ) : (
                                <Play className="h-4 w-4" aria-hidden="true" />
                              )
                            }
                            variant={isActive ? 'primary' : 'surface'}
                            size="sm"
                            onClick={() => onPlayTrack(track, albumDetail.tracks)}
                            disabled={!track.audioUrl}
                          />

                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-medium text-[var(--melofy-muted)]">
                                #{track.trackNumber}
                              </span>
                              <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                                {track.title}
                              </p>
                              <Badge tone={trackHidden ? 'demo' : 'accent'}>{track.status}</Badge>
                            </div>
                            <p className="mt-0.5 truncate text-xs text-[var(--melofy-muted)]">
                              {track.artistNames.join(', ')} · {formatDuration(track.durationMs)} ·{' '}
                              {formatPlayCount(track.playCount)}
                            </p>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </>
        )}

        <ConfirmDialog
          open={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          onConfirm={() => void handleConfirmDelete()}
          tone="danger"
          title={isVi ? 'Xóa vĩnh viễn album' : 'Permanently delete album'}
          description={
            isVi
              ? `Xóa album "${deleteTarget?.title ?? ''}" sẽ xóa vĩnh viễn album và toàn bộ bài hát trong album.`
              : `Deleting album "${deleteTarget?.title ?? ''}" permanently removes the album and all tracks in it.`
          }
          confirmLabel={t('admin.deleteBtn')}
          isConfirming={isDeleting}
        />
      </section>
    );
  }

  return (
    <section
      aria-labelledby="admin-albums-heading"
      className="space-y-4 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 id="admin-albums-heading" className="text-lg font-semibold">
            {isVi ? 'Kiểm duyệt album' : 'Album Moderation'}
          </h2>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            {isVi
              ? 'Xem chi tiết album, danh sách bài hát và ẩn, hiện hoặc xóa album khỏi danh mục công khai.'
              : 'Inspect album details and tracks, hide or restore albums from public discovery, or delete permanently.'}
          </p>
        </div>

        <StatusFilterDropdown
          ariaLabel={
            isVi ? 'Lọc album kiểm duyệt theo trạng thái' : 'Filter moderation albums by status'
          }
          value={statusFilter}
          onChange={setStatusFilter}
        />
      </div>

      <div className="max-w-md">
        <SearchInput
          label={isVi ? 'Tìm theo tên album hoặc nghệ sĩ' : 'Filter albums by title or artist'}
          placeholder={
            isVi ? 'Tìm theo tên album hoặc nghệ sĩ...' : 'Search album title or artist...'
          }
          value={searchInput}
          onChange={setSearchInput}
          maxLength={100}
        />
      </div>

      {isLoading ? (
        <div className="space-y-3" role="status" aria-busy="true" aria-label="Loading albums">
          <Skeleton className="h-20 w-full" label="Loading album row" />
          <Skeleton className="h-20 w-full" label="Loading album row" />
          <Skeleton className="h-20 w-full" label="Loading album row" />
        </div>
      ) : error ? (
        <ErrorState
          title={isVi ? 'Không thể tải danh sách album' : 'Unable to load albums'}
          message={error.message}
          onRetry={refetch}
        />
      ) : albums.length === 0 ? (
        <EmptyState
          icon={<Disc3 className="h-8 w-8" />}
          title={isVi ? 'Không có album phù hợp' : 'No matching albums'}
          description={
            isVi
              ? 'Thử xóa từ khóa tìm kiếm hoặc đổi trạng thái lọc.'
              : 'Try clearing your search filter or switching moderation status.'
          }
        />
      ) : (
        <div className="space-y-2.5">
          {albums.map((album) => {
            const isHidden = album.status === 'HIDDEN';
            const isPending = pendingAlbumIds.has(album.id);
            const artistLabel =
              album.artistNames.join(', ') || (isVi ? 'Chưa rõ nghệ sĩ' : 'Unknown Artist');
            const year = formatReleaseYear(album.releaseDate);

            return (
              <div
                key={album.id}
                data-testid={`admin-album-row-${album.id}`}
                className="flex flex-col gap-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-3.5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <img
                    src={album.coverUrl ?? PLACEHOLDER_COVER}
                    alt={album.title}
                    loading="lazy"
                    onError={(event) => {
                      event.currentTarget.src = PLACEHOLDER_COVER;
                    }}
                    className="h-12 w-12 shrink-0 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] object-cover"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                        {album.title}
                      </p>
                      <Badge tone={isHidden ? 'demo' : 'accent'}>
                        {isHidden ? (
                          <EyeOff className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Eye className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span>{album.status}</span>
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--melofy-muted)]">
                      {artistLabel}
                      {year ? ` · ${year}` : ''} · {album.totalTracks ?? 0}{' '}
                      {isVi ? 'bài hát' : 'tracks'} ·{' '}
                      {album.ownerDisplayName ?? (isVi ? 'Hệ thống / Jamendo' : 'System / Jamendo')}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedAlbumId(album.id)}
                    aria-label={`${isVi ? 'Xem chi tiết' : 'View details'} ${album.title}`}
                    className="group relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-muted)] transition-colors duration-150 hover:border-[var(--melofy-accent)]/70 hover:bg-[var(--melofy-accent-soft)] hover:text-[var(--melofy-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]"
                  >
                    <ListMusic className="h-4 w-4" aria-hidden="true" />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 scale-95 whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--melofy-text)] opacity-0 shadow-md transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
                    >
                      {isVi ? 'Xem chi tiết' : 'View details'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleToggleVisibility(album)}
                    disabled={isPending}
                    aria-label={
                      isHidden ? `Restore album ${album.title}` : `Hide album ${album.title}`
                    }
                    className="group relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-muted)] transition-colors duration-150 hover:border-[var(--melofy-accent)]/70 hover:bg-[var(--melofy-accent-soft)] hover:text-[var(--melofy-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {isHidden ? (
                      <Eye className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <EyeOff className="h-4 w-4" aria-hidden="true" />
                    )}
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 scale-95 whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--melofy-text)] opacity-0 shadow-md transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
                    >
                      {isHidden ? (isVi ? 'Hiện album' : 'Restore') : isVi ? 'Ẩn album' : 'Hide'}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(album)}
                    disabled={isPending}
                    aria-label={`Delete album permanently ${album.title}`}
                    className="group relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[var(--melofy-danger)]/40 bg-[var(--melofy-danger)]/10 text-[var(--melofy-danger)] transition-colors duration-150 hover:border-[var(--melofy-danger)] hover:bg-[var(--melofy-danger)] hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-danger)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute bottom-full right-0 z-20 mb-2 scale-95 whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--melofy-text)] opacity-0 shadow-md transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
                    >
                      {t('admin.deleteBtn')}
                    </span>
                  </button>
                </div>
              </div>
            );
          })}

          {hasMore ? (
            <div className="flex justify-center pt-2">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => void loadMore()}
                isLoading={isLoadingMore}
              >
                {t('common.loadMore')}
              </Button>
            </div>
          ) : null}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        tone="danger"
        title={isVi ? 'Xóa vĩnh viễn album' : 'Permanently delete album'}
        description={
          isVi
            ? `Xóa album "${deleteTarget?.title ?? ''}" sẽ xóa vĩnh viễn album và toàn bộ bài hát trong album.`
            : `Deleting album "${deleteTarget?.title ?? ''}" permanently removes the album and all tracks in it.`
        }
        confirmLabel={t('admin.deleteBtn')}
        isConfirming={isDeleting}
      />
    </section>
  );
}
