import type { AdminTrackModerationDto, TrackDto } from '@melofy/shared';
import { Eye, EyeOff, Music2, Pause, Play, Trash2 } from 'lucide-react';
import { useState } from 'react';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  SearchInput,
  Skeleton,
  Tabs,
  notify,
  type TabOption,
} from '../../../shared/components/index.js';
import { normalizeAxiosError } from '../../../shared/services/index.js';
import { formatDuration, formatPlayCount } from '../../../shared/utils/format.js';
import { useAdminTracks, type AdminTrackStatusFilter } from '../hooks/useAdminTracks.js';

export interface TrackModerationTabProps {
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
  onPlayTrack: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
}

const TRACK_STATUS_TABS: readonly TabOption<AdminTrackStatusFilter>[] = [
  { value: 'ALL', label: 'All' },
  { value: 'PUBLISHED', label: 'Published' },
  { value: 'HIDDEN', label: 'Hidden' },
];

export function TrackModerationTab({
  activeTrackId,
  isPlayerPlaying = false,
  onPlayTrack,
}: TrackModerationTabProps) {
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
            Track Moderation
          </h2>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            Hide policy-violating tracks from public discovery, restore hidden tracks, or remove
            tracks permanently.
          </p>
        </div>

        <Tabs
          ariaLabel="Filter moderation tracks by status"
          items={TRACK_STATUS_TABS}
          value={statusFilter}
          onChange={setStatusFilter}
        />
      </div>

      <div className="max-w-md">
        <SearchInput
          label="Filter tracks by title, artist, or album"
          placeholder="Search track title, artist, or album"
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
        <ErrorState title="Unable to load tracks" message={error.message} onRetry={refetch} />
      ) : tracks.length === 0 ? (
        <EmptyState
          icon={<Music2 className="h-8 w-8" />}
          title="No matching tracks"
          description="Try clearing your search filter or switching moderation status."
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
                      Creator: {creatorLabel} · {track.albumTitle} ·{' '}
                      {formatDuration(track.durationMs)} ·{' '}
                      <span data-testid={`admin-track-plays-${track.id}`}>
                        {formatPlayCount(track.playCount)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <Button
                    variant="secondary"
                    size="sm"
                    leftIcon={
                      isHidden ? (
                        <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <EyeOff className="h-3.5 w-3.5" aria-hidden="true" />
                      )
                    }
                    onClick={() => void handleToggleVisibility(track)}
                    isLoading={isPending}
                    aria-label={isHidden ? `Restore ${track.title}` : `Hide ${track.title}`}
                  >
                    {isHidden ? 'Restore' : 'Hide'}
                  </Button>
                  <Button
                    variant="danger"
                    size="sm"
                    leftIcon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                    onClick={() => setDeleteTarget(track)}
                    disabled={isPending}
                    aria-label={`Delete permanently ${track.title}`}
                  >
                    Delete permanently
                  </Button>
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
                Load more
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
        title="Permanently delete track"
        description={`Deleting "${deleteTarget?.title ?? ''}" removes its database record and stored audio file permanently.`}
        confirmLabel="Delete permanently"
        isConfirming={isDeleting}
      />
    </section>
  );
}
