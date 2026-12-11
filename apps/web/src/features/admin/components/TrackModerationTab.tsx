import type { AdminTrackModerationDto, TrackDto } from '@melofy/shared';
import { Eye, EyeOff, Music2, Pause, Play, Trash2 } from 'lucide-react';
import { useState } from 'react';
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

  const [deleteTarget, setDeleteTarget] = useState<AdminTrackModerationDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const handleToggleVisibility = async (track: AdminTrackModerationDto) => {
    try {
      const updated = await toggleVisibility(track);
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
      aria-labelledby="admin-tracks-heading"
      className="space-y-4 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h2 id="admin-tracks-heading" className="text-lg font-semibold">
            {t('admin.moderationTitle')}
          </h2>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">{t('admin.moderationDesc')}</p>
        </div>

        <StatusFilterDropdown
          ariaLabel={
            isVi ? 'Lọc bài hát kiểm duyệt theo trạng thái' : 'Filter moderation tracks by status'
          }
          value={statusFilter}
          onChange={setStatusFilter}
        />
      </div>

      <div className="max-w-md">
        <SearchInput
          label="Filter tracks by title, artist, or album"
          placeholder={t('admin.searchPlaceholder')}
          value={searchInput}
          onChange={setSearchInput}
          maxLength={100}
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
            const creatorLabel =
              track.ownerDisplayName ?? (track.artistNames.join(', ') || 'Unknown Creator');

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
                    onError={(event) => {
                      event.currentTarget.src = PLACEHOLDER_COVER;
                    }}
                    className="h-11 w-11 shrink-0 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] object-cover"
                  />

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                        {track.title}
                      </p>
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
                      <span data-testid={`admin-track-plays-${track.id}`}>
                        {formatPlayCount(track.playCount)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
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
