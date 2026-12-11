import type { PlaylistTrackItemDto, TrackDto } from '@melofy/shared';
import { AlertCircle, ArrowDown, ArrowUp, ListMusic, RefreshCw, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  SectionHeader,
  Skeleton,
  TrackListHeader,
  TrackRow,
  TrackRowSkeleton,
  notify,
} from '../../../shared/components/index.js';
import { isAbortError, normalizeAxiosError } from '../../../shared/services/index.js';
import { EditPlaylistModal } from '../components/EditPlaylistModal.js';
import { PlaylistHeader } from '../components/PlaylistHeader.js';
import { usePlaylistDetail } from '../hooks/usePlaylistDetail.js';
import {
  deletePlaylist,
  removeTrackFromPlaylist,
  reorderPlaylistTracks,
} from '../services/playlistApi.js';

export interface PlaylistPageProps {
  onPlayAll?: (tracks: readonly TrackDto[]) => void;
  onPlayTrack?: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  likedTrackIds?: ReadonlySet<string>;
  onToggleLikeTrack?: (track: TrackDto) => void;
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
}

function PlaylistSkeleton() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading playlist" className="space-y-8">
      <div className="flex flex-col gap-5 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-6 sm:flex-row sm:items-center">
        <Skeleton
          className="h-36 w-36 shrink-0 rounded-[var(--melofy-radius-md)]"
          label="Loading playlist cover"
        />
        <div className="flex-1 space-y-3">
          <Skeleton className="h-4 w-28" label="Loading playlist badge" />
          <Skeleton className="h-8 w-56" label="Loading playlist title" />
          <Skeleton className="h-4 w-48" label="Loading playlist metadata" />
        </div>
      </div>

      <div className="space-y-3">
        <Skeleton className="h-6 w-36" label="Loading track list header" />
        {Array.from({ length: 4 }).map((_, index) => (
          <TrackRowSkeleton key={index} />
        ))}
      </div>
    </div>
  );
}

export function PlaylistPage({
  onPlayAll,
  onPlayTrack,
  likedTrackIds,
  onToggleLikeTrack,
  activeTrackId = null,
  isPlayerPlaying = false,
}: PlaylistPageProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { playlist, error, isLoading, isNotFound, reload, refreshNow, setPlaylist } =
    usePlaylistDetail(id);

  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isRefreshingDelete, setIsRefreshingDelete] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [hasDeleteConflict, setHasDeleteConflict] = useState(false);

  const [isMutatingTracks, setIsMutatingTracks] = useState(false);
  const [trackMutationNotice, setTrackMutationNotice] = useState<string | null>(null);

  const deleteControllerRef = useRef<AbortController | null>(null);
  const trackMutationControllerRef = useRef<AbortController | null>(null);
  const isMutatingTracksRef = useRef(false);

  useEffect(() => {
    setIsEditOpen(false);
    setIsDeleteOpen(false);
    setDeleteError(null);
    setHasDeleteConflict(false);
    setIsDeleting(false);
    setIsRefreshingDelete(false);
    setTrackMutationNotice(null);
    setIsMutatingTracks(false);
    isMutatingTracksRef.current = false;
    trackMutationControllerRef.current?.abort();
    trackMutationControllerRef.current = null;
  }, [id]);

  useEffect(() => {
    return () => {
      deleteControllerRef.current?.abort();
      deleteControllerRef.current = null;
      trackMutationControllerRef.current?.abort();
      trackMutationControllerRef.current = null;
    };
  }, []);

  if (isLoading) {
    return <PlaylistSkeleton />;
  }

  if (error) {
    if (isNotFound) {
      return (
        <EmptyState
          title={isVi ? 'Không tìm thấy danh sách phát' : 'Playlist not found'}
          description={
            isVi
              ? 'Không thể tìm thấy danh sách phát này. Có thể nó đã bị xóa hoặc thuộc phiên khác.'
              : 'We could not find this playlist. It may have been deleted or belong to another session.'
          }
          icon={<ListMusic className="h-6 w-6" aria-hidden="true" />}
          action={
            <Link
              to="/library"
              className="inline-flex min-h-11 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
            >
              {t('playlist.backToLibrary')}
            </Link>
          }
        />
      );
    }

    return (
      <ErrorState
        title={isVi ? 'Không thể tải danh sách phát' : 'Unable to load playlist'}
        message={error.message}
        code={error.code}
        onRetry={reload}
      />
    );
  }

  if (!playlist) {
    return null;
  }

  const tracks = playlist.tracks.map((item) => item.track);

  const handleCloseDelete = () => {
    if (isDeleting || isRefreshingDelete) {
      return;
    }
    setIsDeleteOpen(false);
    setDeleteError(null);
    setHasDeleteConflict(false);
  };

  const handleRefreshForDelete = async () => {
    if (isDeleting || isRefreshingDelete) {
      return;
    }
    setIsRefreshingDelete(true);
    const refreshed = await refreshNow();
    setIsRefreshingDelete(false);
    if (refreshed) {
      setDeleteError(null);
      setHasDeleteConflict(false);
      notify.info('Playlist refreshed to latest version.');
    }
  };

  const handleConfirmDelete = async () => {
    if (isDeleting || isRefreshingDelete) {
      return;
    }

    if (deleteControllerRef.current) {
      deleteControllerRef.current.abort();
    }
    const controller = new AbortController();
    deleteControllerRef.current = controller;

    setDeleteError(null);
    setHasDeleteConflict(false);
    setIsDeleting(true);

    try {
      await deletePlaylist(playlist.id, playlist.version, controller.signal);
      if (controller.signal.aborted) {
        return;
      }
      setIsDeleting(false);
      setIsDeleteOpen(false);
      notify.success(`Deleted playlist "${playlist.name}".`);
      navigate('/library', { replace: true });
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        return;
      }

      const apiError = normalizeAxiosError(err);
      setIsDeleting(false);

      if (apiError.status === 409 || apiError.code === 'VERSION_CONFLICT') {
        setHasDeleteConflict(true);
        setDeleteError(
          'This playlist was updated elsewhere. Refresh before deleting the latest version.',
        );
        return;
      }

      if (apiError.status === 404 || apiError.code === 'PLAYLIST_NOT_FOUND') {
        setIsDeleteOpen(false);
        notify.info('Playlist was already removed.');
        navigate('/library', { replace: true });
        return;
      }

      setDeleteError(apiError.message);
    }
  };

  const handleRemoveTrack = async (item: PlaylistTrackItemDto) => {
    if (isMutatingTracksRef.current) {
      return;
    }

    trackMutationControllerRef.current?.abort();
    const controller = new AbortController();
    trackMutationControllerRef.current = controller;

    isMutatingTracksRef.current = true;
    setIsMutatingTracks(true);
    setTrackMutationNotice(null);

    try {
      const { nextVersion } = await removeTrackFromPlaylist(
        playlist.id,
        item.itemId,
        playlist.version,
        controller.signal,
      );
      if (controller.signal.aborted) {
        return;
      }

      if (nextVersion !== undefined) {
        setPlaylist({
          ...playlist,
          version: nextVersion,
          updatedAt: new Date().toISOString(),
          tracks: playlist.tracks
            .filter((entry) => entry.itemId !== item.itemId)
            .map((entry, position) => ({ ...entry, position })),
        });
      } else {
        await refreshNow();
      }

      isMutatingTracksRef.current = false;
      setIsMutatingTracks(false);
      notify.success(`Removed "${item.track.title}" from playlist.`);
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        return;
      }

      const apiError = normalizeAxiosError(err);
      isMutatingTracksRef.current = false;
      setIsMutatingTracks(false);

      if (apiError.status === 409 || apiError.code === 'VERSION_CONFLICT') {
        await refreshNow();
        setTrackMutationNotice(
          'This playlist was updated elsewhere. Automatically reloaded the latest track list.',
        );
        notify.info('Playlist updated elsewhere — refreshed to latest version.');
        return;
      }

      notify.error(`Unable to remove track: ${apiError.message}`);
    }
  };

  const handleMoveTrack = async (fromIndex: number, toIndex: number) => {
    if (
      isMutatingTracksRef.current ||
      fromIndex < 0 ||
      toIndex < 0 ||
      fromIndex >= playlist.tracks.length ||
      toIndex >= playlist.tracks.length ||
      fromIndex === toIndex
    ) {
      return;
    }

    const reordered = [...playlist.tracks];
    const [moved] = reordered.splice(fromIndex, 1);
    if (!moved) {
      return;
    }
    reordered.splice(toIndex, 0, moved);
    const itemIds = reordered.map((entry) => entry.itemId);

    trackMutationControllerRef.current?.abort();
    const controller = new AbortController();
    trackMutationControllerRef.current = controller;

    isMutatingTracksRef.current = true;
    setIsMutatingTracks(true);
    setTrackMutationNotice(null);

    try {
      const updated = await reorderPlaylistTracks(
        playlist.id,
        { itemIds, version: playlist.version },
        controller.signal,
      );
      if (controller.signal.aborted) {
        return;
      }
      isMutatingTracksRef.current = false;
      setIsMutatingTracks(false);
      setPlaylist(updated);
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        return;
      }

      const apiError = normalizeAxiosError(err);
      isMutatingTracksRef.current = false;
      setIsMutatingTracks(false);

      if (apiError.status === 409 || apiError.code === 'VERSION_CONFLICT') {
        await refreshNow();
        setTrackMutationNotice(
          'Playlist order was updated elsewhere. Automatically reloaded the latest track order.',
        );
        notify.info('Playlist updated elsewhere — refreshed to latest order.');
        return;
      }

      notify.error(`Unable to reorder tracks: ${apiError.message}`);
    }
  };

  return (
    <div className="space-y-8">
      <PlaylistHeader
        playlist={playlist}
        onPlayAll={onPlayAll}
        onOpenEdit={() => setIsEditOpen(true)}
        onOpenDelete={() => {
          setDeleteError(null);
          setHasDeleteConflict(false);
          setIsDeleteOpen(true);
        }}
      />

      <section aria-labelledby="playlist-tracks-heading" className="space-y-4">
        <SectionHeader
          headingId="playlist-tracks-heading"
          title={isVi ? 'Bài hát trong danh sách phát' : 'Playlist tracks'}
          action={
            <Badge tone="neutral">
              {isVi
                ? `${tracks.length} bài hát`
                : `${tracks.length} ${tracks.length === 1 ? 'track' : 'tracks'}`}
            </Badge>
          }
        />

        {trackMutationNotice && (
          <div
            role="status"
            aria-live="polite"
            className="flex items-center justify-between gap-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-accent)]/40 bg-[var(--melofy-accent-soft)] px-4 py-2.5 text-sm text-[var(--melofy-text)]"
          >
            <span>{trackMutationNotice}</span>
            <button
              type="button"
              onClick={() => setTrackMutationNotice(null)}
              className="shrink-0 text-xs font-medium text-[var(--melofy-accent)] hover:underline"
            >
              {isVi ? 'Đóng' : 'Dismiss'}
            </button>
          </div>
        )}

        {tracks.length === 0 ? (
          <EmptyState
            title={isVi ? 'Chưa có bài hát nào' : 'No tracks in this playlist yet'}
            description={
              isVi
                ? 'Khám phá danh mục Melofy và thêm các bài hát bạn yêu thích.'
                : 'Browse the Melofy catalog and start collecting your favorite tracks.'
            }
            icon={<ListMusic className="h-6 w-6" aria-hidden="true" />}
            action={
              <Link
                to="/search"
                className="inline-flex min-h-11 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
              >
                {t('common.exploreCatalog')}
              </Link>
            }
          />
        ) : (
          <div
            aria-busy={isMutatingTracks || undefined}
            className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-2"
          >
            <TrackListHeader
              hasActions
              actionsLabel={t('common.actions')}
              actionsWidthClassName="w-[160px]"
            />

            <div className="mt-1 space-y-1">
              {playlist.tracks.map((item, index) => {
                const isCurrent = activeTrackId === item.track.id;
                const canMoveUp = index > 0;
                const canMoveDown = index < playlist.tracks.length - 1;
                return (
                  <TrackRow
                    key={item.itemId}
                    track={item.track}
                    index={index}
                    showAlbum
                    reserveActionSpace
                    actionsWidthClassName="w-[160px]"
                    isActive={isCurrent}
                    isPlaying={isCurrent && isPlayerPlaying}
                    isLiked={likedTrackIds?.has(item.track.id) ?? false}
                    onPlay={onPlayTrack ? (selected) => onPlayTrack(selected, tracks) : undefined}
                    onToggleLike={onToggleLikeTrack}
                    trailingSlot={
                      <>
                        <IconButton
                          label={`Move ${item.track.title} up from position ${index + 1}`}
                          size="sm"
                          disabled={!canMoveUp}
                          onClick={() => void handleMoveTrack(index, index - 1)}
                          icon={<ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />}
                        />
                        <IconButton
                          label={`Move ${item.track.title} down from position ${index + 1}`}
                          size="sm"
                          disabled={!canMoveDown}
                          onClick={() => void handleMoveTrack(index, index + 1)}
                          icon={<ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />}
                        />
                        <IconButton
                          label={`Remove ${item.track.title} from playlist`}
                          size="sm"
                          onClick={() => void handleRemoveTrack(item)}
                          icon={
                            <Trash2
                              className="h-3.5 w-3.5 text-[var(--melofy-muted)] hover:text-[var(--melofy-danger)]"
                              aria-hidden="true"
                            />
                          }
                        />
                      </>
                    }
                  />
                );
              })}
            </div>
          </div>
        )}
      </section>

      <EditPlaylistModal
        open={isEditOpen}
        playlist={playlist}
        onClose={() => setIsEditOpen(false)}
        onUpdated={setPlaylist}
        onRefreshPlaylist={refreshNow}
      />

      <ConfirmDialog
        open={isDeleteOpen}
        onClose={handleCloseDelete}
        onConfirm={() => void handleConfirmDelete()}
        title={t('playlist.deletePlaylist')}
        description={
          isVi
            ? `Bạn có chắc muốn xóa "${playlist.name}" không? Hành động này không thể hoàn tác.`
            : `Are you sure you want to delete "${playlist.name}"? This action cannot be undone.`
        }
        confirmLabel={t('playlist.deletePlaylist')}
        tone="danger"
        isConfirming={isDeleting}
      >
        {deleteError && (
          <div
            role="alert"
            className="space-y-2.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-danger)]/50 bg-[var(--melofy-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--melofy-danger)]"
          >
            <div className="flex items-start gap-2">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{deleteError}</span>
            </div>
            {hasDeleteConflict && (
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => void handleRefreshForDelete()}
                isLoading={isRefreshingDelete}
                loadingText={isVi ? 'Đang làm mới...' : 'Refreshing...'}
                leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
              >
                {isVi ? 'Làm mới danh sách phát' : 'Refresh playlist'}
              </Button>
            )}
          </div>
        )}
      </ConfirmDialog>
    </div>
  );
}
