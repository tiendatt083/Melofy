import type { AdminTrackModerationDto, TrackDto } from '@melofy/shared';
import { Eye, EyeOff, Headphones, Info, Music2, Pause, Play, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  CollapsibleSearchInput,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  Modal,
  Skeleton,
  TooltipIconButton,
  notify,
} from '../../../shared/components/index.js';
import { normalizeAxiosError } from '../../../shared/services/index.js';
import { formatDuration, formatPlayCount } from '../../../shared/utils/format.js';
import { useAdminTracks } from '../hooks/useAdminTracks.js';
import { StatusFilterDropdown } from './StatusFilterDropdown.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface TrackModerationTabProps {
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
  onPlayTrack: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
}

export function TrackModerationTab({
  activeTrackId,
  isPlayerPlaying = false,
  onPlayTrack,
}: TrackModerationTabProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const {
    statusFilter,
    setStatusFilter,
    searchInput,
    setSearchInput,
    tracks,
    hasMore,
    isLoading,
    isLoadingMore,
    error,
    pendingTrackIds,
    refetch,
    loadMore,
    toggleVisibility,
    deleteTrack,
  } = useAdminTracks();

  const [viewingTrack, setViewingTrack] = useState<AdminTrackModerationDto | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<AdminTrackModerationDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleToggleVisibility = async (track: AdminTrackModerationDto) => {
    try {
      const updated = await toggleVisibility(track);
      setViewingTrack((prev) => (prev && prev.id === updated.id ? { ...prev, ...updated } : prev));
      notify.success(
        updated.status === 'HIDDEN'
          ? `Hidden "${updated.title}" from public catalog.`
          : `Restored "${updated.title}" to public catalog.`,
      );
    } catch (err) {
      notify.error(normalizeAxiosError(err).message);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteTrack(deleteTarget.id);
      notify.success(`Permanently deleted "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch (err) {
      notify.error(normalizeAxiosError(err).message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section
      aria-label={t('admin.moderationTitle')}
      className="space-y-4 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <CollapsibleSearchInput
          label="Filter tracks by title, artist, or album"
          placeholder={t('admin.searchPlaceholder')}
          value={searchInput}
          onChange={setSearchInput}
          maxLength={100}
        />

        <StatusFilterDropdown
          ariaLabel={
            isVi ? 'Lọc bài hát kiểm duyệt theo trạng thái' : 'Filter moderation tracks by status'
          }
          value={statusFilter}
          onChange={setStatusFilter}
        />
      </div>

      {isLoading ? (
        <div className="space-y-3" role="status" aria-busy="true" aria-label="Loading tracks">
          <Skeleton className="h-20 w-full" label="Loading track row" />
          <Skeleton className="h-20 w-full" label="Loading track row" />
          <Skeleton className="h-20 w-full" label="Loading track row" />
        </div>
      ) : error ? (
        <ErrorState
          title={isVi ? 'Không thể tải danh sách bài hát' : 'Unable to load tracks'}
          message={error.message}
          onRetry={refetch}
        />
      ) : tracks.length === 0 ? (
        <EmptyState
          icon={<Music2 className="h-8 w-8" />}
          title={isVi ? 'Không có bài hát phù hợp' : 'No matching tracks'}
          description={
            isVi
              ? 'Thử xóa từ khóa lọc hoặc chuyển trạng thái kiểm duyệt.'
              : 'Try clearing your search filter or switching moderation status.'
          }
        />
      ) : (
        <div className="space-y-2.5">
          {tracks.map((track) => {
            const isHidden = track.status === 'HIDDEN';
            const isPending = pendingTrackIds.has(track.id);
            const isActive = activeTrackId === track.id;
            const isPlayingCurrent = isActive && isPlayerPlaying;
            const artistNamesLabel = track.artistNames.join(', ').trim();
            const creatorLabel = artistNamesLabel || track.ownerDisplayName || 'Unknown Creator';

            return (
              <div
                key={track.id}
                data-testid={`admin-track-row-${track.id}`}
                className="flex flex-col gap-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-3.5 lg:flex-row lg:items-center lg:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <IconButton
                    label={isPlayingCurrent ? `Pause ${track.title}` : `Play ${track.title}`}
                    icon={
                      isPlayingCurrent ? (
                        <Pause className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <Play className="h-4 w-4" aria-hidden="true" />
                      )
                    }
                    variant={isActive ? 'primary' : 'surface'}
                    size="sm"
                    onClick={() => onPlayTrack(track, tracks)}
                    disabled={!track.audioUrl}
                  />

                  <img
                    src={track.coverUrl ?? PLACEHOLDER_COVER}
                    alt={track.title}
                    loading="lazy"
                    referrerPolicy="no-referrer"
                    onError={(event) => {
                      event.currentTarget.src = PLACEHOLDER_COVER;
                    }}
                    className="h-11 w-11 shrink-0 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] object-cover"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingTrack(track)}
                        className="truncate text-left text-sm font-semibold text-[var(--melofy-text)] transition-colors hover:text-[var(--melofy-accent)] focus-visible:outline-none focus-visible:underline"
                      >
                        {track.title}
                      </button>
                      <Badge tone={isHidden ? 'demo' : 'accent'}>
                        {isHidden ? (
                          <EyeOff className="h-3 w-3" aria-hidden="true" />
                        ) : (
                          <Eye className="h-3 w-3" aria-hidden="true" />
                        )}
                        <span>{track.status}</span>
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--melofy-muted)]">
                      Creator: {creatorLabel}
                      {track.albumTitle ? ` · ${track.albumTitle}` : ''} ·{' '}
                      {formatDuration(track.durationMs)} ·{' '}
                      <span
                        data-testid={`admin-track-plays-${track.id}`}
                        aria-label={formatPlayCount(track.playCount)}
                        className="inline-flex items-center gap-1 align-middle tabular-nums"
                      >
                        <Headphones className="h-3 w-3 shrink-0" aria-hidden="true" />
                        <span>{track.playCount.toLocaleString()}</span>
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <TooltipIconButton
                    variant="secondary"
                    size="sm"
                    label={isVi ? `Xem bài hát ${track.title}` : `View track ${track.title}`}
                    tooltip={isVi ? 'Xem bài hát' : 'View track'}
                    onClick={() => setViewingTrack(track)}
                    icon={<Info className="h-4 w-4" aria-hidden="true" />}
                  />

                  <button
                    type="button"
                    onClick={() => void handleToggleVisibility(track)}
                    disabled={isPending}
                    aria-label={isHidden ? `Restore ${track.title}` : `Hide ${track.title}`}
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
                      {isHidden ? t('admin.restoreBtn') : t('admin.hideBtn')}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(track)}
                    disabled={isPending}
                    aria-label={`Delete permanently ${track.title}`}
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

      <Modal
        open={Boolean(viewingTrack)}
        onClose={() => setViewingTrack(null)}
        title={isVi ? 'Chi tiết bài hát' : 'Track details'}
        size="md"
        footer={
          viewingTrack ? (
            <>
              <Button variant="secondary" onClick={() => setViewingTrack(null)}>
                {isVi ? 'Đóng' : 'Close'}
              </Button>
              <Button
                variant={viewingTrack.status === 'HIDDEN' ? 'primary' : 'secondary'}
                disabled={pendingTrackIds.has(viewingTrack.id)}
                onClick={() => void handleToggleVisibility(viewingTrack)}
              >
                {viewingTrack.status === 'HIDDEN' ? t('admin.restoreBtn') : t('admin.hideBtn')}
              </Button>
            </>
          ) : undefined
        }
      >
        {viewingTrack ? (
          <div className="space-y-4">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
              <img
                src={viewingTrack.coverUrl ?? PLACEHOLDER_COVER}
                alt={viewingTrack.title}
                referrerPolicy="no-referrer"
                onError={(event) => {
                  event.currentTarget.src = PLACEHOLDER_COVER;
                }}
                className="h-24 w-24 shrink-0 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] object-cover"
              />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-semibold text-[var(--melofy-text)]">
                    {viewingTrack.title}
                  </h3>
                  <Badge tone={viewingTrack.status === 'HIDDEN' ? 'demo' : 'accent'}>
                    {viewingTrack.status}
                  </Badge>
                </div>
                <p className="text-sm text-[var(--melofy-muted)]">
                  {viewingTrack.artistIds[0] ? (
                    <Link
                      to={`/studio/artists/${encodeURIComponent(viewingTrack.artistIds[0])}`}
                      onClick={() => setViewingTrack(null)}
                      className="font-medium text-[var(--melofy-text)] hover:text-[var(--melofy-accent)] hover:underline"
                    >
                      {viewingTrack.artistNames.join(', ') || 'Unknown Creator'}
                    </Link>
                  ) : (
                    viewingTrack.artistNames.join(', ') || 'Unknown Creator'
                  )}
                </p>
                <div className="flex items-center gap-3">
                  <Button
                    type="button"
                    size="sm"
                    variant="primary"
                    disabled={!viewingTrack.audioUrl}
                    onClick={() => onPlayTrack(viewingTrack, tracks)}
                  >
                    {activeTrackId === viewingTrack.id && isPlayerPlaying ? (
                      <>
                        <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isVi ? 'Tạm dừng' : 'Pause'}</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isVi ? 'Nghe thử' : 'Play track'}</span>
                      </>
                    )}
                  </Button>
                </div>
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-3.5 text-xs">
              <div>
                <dt className="text-[var(--melofy-muted)]">{isVi ? 'Album' : 'Album'}</dt>
                <dd className="mt-1 font-medium text-[var(--melofy-text)]">
                  {viewingTrack.albumId && viewingTrack.albumTitle ? (
                    <Link
                      to={`/album/${encodeURIComponent(viewingTrack.albumId)}`}
                      onClick={() => setViewingTrack(null)}
                      className="hover:text-[var(--melofy-accent)] hover:underline"
                    >
                      {viewingTrack.albumTitle}
                    </Link>
                  ) : isVi ? (
                    'Bài hát lẻ'
                  ) : (
                    'Single'
                  )}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--melofy-muted)]">
                  {isVi ? 'Thời lượng & Lượt nghe' : 'Duration & Plays'}
                </dt>
                <dd className="mt-1 flex items-center gap-2 font-medium tabular-nums text-[var(--melofy-text)]">
                  <span>{formatDuration(viewingTrack.durationMs)}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <Headphones
                      className="h-3.5 w-3.5 text-[var(--melofy-accent)]"
                      aria-hidden="true"
                    />
                    <span>{viewingTrack.playCount.toLocaleString()}</span>
                  </span>
                </dd>
              </div>
              <div>
                <dt className="text-[var(--melofy-muted)]">
                  {isVi ? 'Tài khoản tải lên' : 'Account uploader'}
                </dt>
                <dd className="mt-1 font-medium text-[var(--melofy-text)]">
                  {viewingTrack.ownerDisplayName ?? (isVi ? 'Hệ thống' : 'System')}
                </dd>
              </div>
              <div>
                <dt className="text-[var(--melofy-muted)]">{isVi ? 'Ngày tạo' : 'Created'}</dt>
                <dd className="mt-1 font-medium tabular-nums text-[var(--melofy-text)]">
                  {viewingTrack.createdAt.slice(0, 10)}
                </dd>
              </div>
            </dl>
          </div>
        ) : null}
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        tone="danger"
        title={isVi ? 'Xóa vĩnh viễn bài hát' : 'Permanently delete track'}
        description={
          isVi
            ? `Xóa "${deleteTarget?.title ?? ''}" sẽ xóa vĩnh viễn dữ liệu trong cơ sở dữ liệu và tệp âm thanh đã lưu.`
            : `Deleting "${deleteTarget?.title ?? ''}" removes its database record and stored audio file permanently.`
        }
        confirmLabel={t('admin.deleteBtn')}
        isConfirming={isDeleting}
      />
    </section>
  );
}
