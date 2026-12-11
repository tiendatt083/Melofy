import {
  MELOFY_LIMITS,
  type PlaylistDetailDto,
  type PlaylistSummaryDto,
  type TrackDto,
} from '@melofy/shared';
import { AlertCircle, ListMusic, Loader2, Plus, RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router-dom';
import {
  Button,
  EmptyState,
  ErrorState,
  Modal,
  Skeleton,
  notify,
} from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import {
  addTrackToPlaylist,
  fetchPlaylistsPage,
  toPlaylistSummary,
} from '../services/playlistApi.js';
import { CreatePlaylistModal } from './CreatePlaylistModal.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface AddToPlaylistModalProps {
  open: boolean;
  track: TrackDto | null;
  onClose: () => void;
  onAdded?: (playlist: PlaylistDetailDto, track: TrackDto) => void;
}

export function AddToPlaylistModal({ open, track, onClose, onAdded }: AddToPlaylistModalProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const { status: authStatus } = useAuthSession();
  const location = useLocation();

  const [playlists, setPlaylists] = useState<PlaylistSummaryDto[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [loadError, setLoadError] = useState<ApiClientError | null>(null);
  const [addingPlaylistId, setAddingPlaylistId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [hasVersionConflict, setHasVersionConflict] = useState(false);
  const [isCreateOpen, setIsCreateOpen] = useState(false);

  const loadControllerRef = useRef<AbortController | null>(null);
  const addControllerRef = useRef<AbortController | null>(null);
  const generationRef = useRef(0);

  const loadPlaylists = useCallback(async () => {
    if (loadControllerRef.current) {
      loadControllerRef.current.abort();
    }
    const controller = new AbortController();
    loadControllerRef.current = controller;
    const generation = ++generationRef.current;

    setIsLoading(true);
    setLoadError(null);

    try {
      const page = await fetchPlaylistsPage(
        { limit: MELOFY_LIMITS.PAGINATION_MAX_LIMIT, offset: 0 },
        controller.signal,
      );
      if (generation !== generationRef.current || controller.signal.aborted) {
        return;
      }
      setPlaylists(page.items);
      setIsLoading(false);
    } catch (err) {
      if (generation !== generationRef.current || isAbortError(err) || controller.signal.aborted) {
        return;
      }
      setLoadError(normalizeAxiosError(err));
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open || !track) {
      loadControllerRef.current?.abort();
      addControllerRef.current?.abort();
      setAddingPlaylistId(null);
      setActionError(null);
      setHasVersionConflict(false);
      setIsCreateOpen(false);
      return;
    }

    setActionError(null);
    setHasVersionConflict(false);
    setAddingPlaylistId(null);

    if (authStatus === 'authenticated') {
      void loadPlaylists();
    } else {
      setPlaylists([]);
      setLoadError(null);
      setIsLoading(false);
    }
  }, [authStatus, loadPlaylists, open, track]);

  useEffect(() => {
    return () => {
      loadControllerRef.current?.abort();
      addControllerRef.current?.abort();
    };
  }, []);

  const handleClose = () => {
    if (addingPlaylistId) {
      return;
    }
    onClose();
  };

  const handleSelectPlaylist = async (target: PlaylistSummaryDto) => {
    if (!track || addingPlaylistId) {
      return;
    }

    if (addControllerRef.current) {
      addControllerRef.current.abort();
    }
    const controller = new AbortController();
    addControllerRef.current = controller;

    setAddingPlaylistId(target.id);
    setActionError(null);
    setHasVersionConflict(false);

    try {
      const updated = await addTrackToPlaylist(
        target.id,
        { trackId: track.id, version: target.version },
        controller.signal,
      );
      if (controller.signal.aborted) {
        return;
      }
      setAddingPlaylistId(null);
      notify.success(`Added "${track.title}" to "${target.name}".`);
      onAdded?.(updated, track);
      onClose();
    } catch (err) {
      if (isAbortError(err) || controller.signal.aborted) {
        return;
      }
      const apiError = normalizeAxiosError(err);
      setAddingPlaylistId(null);

      if (apiError.code === 'TRACK_ALREADY_IN_PLAYLIST' || apiError.code === 'DUPLICATE_TRACK') {
        setActionError(`"${track.title}" is already in "${target.name}".`);
        return;
      }

      if (apiError.status === 409 || apiError.code === 'VERSION_CONFLICT') {
        setHasVersionConflict(true);
        setActionError(`"${target.name}" was updated elsewhere. Refresh playlists and try again.`);
        return;
      }

      if (
        apiError.code === 'TRACK_LIMIT_REACHED' ||
        apiError.code === 'PLAYLIST_TRACK_LIMIT_REACHED' ||
        apiError.status === 422
      ) {
        setActionError(
          `"${target.name}" has reached the maximum of ${MELOFY_LIMITS.MAX_TRACKS_PER_PLAYLIST} tracks.`,
        );
        return;
      }

      setActionError(apiError.message);
    }
  };

  const returnTo = encodeURIComponent(`${location.pathname}${location.search}`);
  const isGuest = authStatus !== 'authenticated';

  return (
    <>
      <Modal
        open={open && Boolean(track) && !isCreateOpen}
        onClose={handleClose}
        closeOnBackdrop={!addingPlaylistId}
        title={t('common.addToPlaylist')}
        description={
          track
            ? isVi
              ? `Chọn danh sách phát cho "${track.title}" của ${track.artistNames.join(', ')}.`
              : `Choose a playlist for "${track.title}" by ${track.artistNames.join(', ')}.`
            : undefined
        }
        footer={
          isGuest ? (
            <>
              <Button variant="secondary" onClick={handleClose}>
                {t('common.cancel')}
              </Button>
              <Link
                to={`/login?returnTo=${returnTo}`}
                onClick={handleClose}
                className="inline-flex min-h-11 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
              >
                {t('topbar.signIn')}
              </Link>
            </>
          ) : (
            <div className="flex w-full items-center justify-between gap-3">
              <Button
                variant="secondary"
                size="sm"
                leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
                onClick={() => setIsCreateOpen(true)}
                disabled={Boolean(addingPlaylistId)}
              >
                {t('library.newPlaylist')}
              </Button>
              <Button
                variant="secondary"
                onClick={handleClose}
                disabled={Boolean(addingPlaylistId)}
              >
                {isVi ? 'Đóng' : 'Close'}
              </Button>
            </div>
          )
        }
      >
        {isGuest ? (
          <div className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] p-4 text-sm text-[var(--melofy-muted)]">
            <p className="font-medium text-[var(--melofy-text)]">
              {isVi
                ? 'Cần đăng nhập để lưu bài hát vào danh sách phát'
                : 'Sign in required to save tracks to playlists'}
            </p>
            <p className="mt-1">
              {isVi
                ? 'Khách có thể nghe mọi bài hát công khai. Hãy đăng nhập tài khoản Melofy để tạo và sắp xếp danh sách phát cá nhân.'
                : 'Guest listening is open for all public tracks. Sign in with your Melofy account to create and organize personal playlists.'}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {actionError && (
              <div
                role="alert"
                className="space-y-2 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-danger)]/50 bg-[var(--melofy-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--melofy-danger)]"
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{actionError}</span>
                </div>
                {hasVersionConflict && (
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => {
                      setActionError(null);
                      setHasVersionConflict(false);
                      void loadPlaylists();
                    }}
                    leftIcon={<RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />}
                  >
                    {isVi ? 'Làm mới danh sách phát' : 'Refresh playlists'}
                  </Button>
                )}
              </div>
            )}

            {isLoading && (
              <div
                role="status"
                aria-busy="true"
                aria-label="Loading playlists"
                className="space-y-2"
              >
                {Array.from({ length: 3 }).map((_, idx) => (
                  <Skeleton key={idx} className="h-14 w-full" label="Loading playlist option" />
                ))}
              </div>
            )}

            {!isLoading && loadError && (
              <ErrorState
                title={isVi ? 'Không thể tải danh sách phát' : 'Unable to load playlists'}
                message={loadError.message}
                code={loadError.code}
                onRetry={() => void loadPlaylists()}
              />
            )}

            {!isLoading && !loadError && playlists.length === 0 && (
              <EmptyState
                title={t('library.emptyTitle')}
                description={
                  isVi
                    ? 'Hãy tạo một danh sách phát trước để bắt đầu lưu bài hát.'
                    : 'Create a playlist first to start saving tracks.'
                }
                icon={<ListMusic className="h-6 w-6" aria-hidden="true" />}
                action={
                  <Button
                    variant="primary"
                    size="sm"
                    leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
                    onClick={() => setIsCreateOpen(true)}
                  >
                    {t('library.createPlaylist')}
                  </Button>
                }
              />
            )}

            {!isLoading && !loadError && playlists.length > 0 && (
              <ul className="max-h-72 space-y-2 overflow-y-auto pr-1">
                {playlists.map((pl) => {
                  const isAddingThis = addingPlaylistId === pl.id;
                  return (
                    <li key={pl.id}>
                      <button
                        type="button"
                        disabled={Boolean(addingPlaylistId)}
                        onClick={() => void handleSelectPlaylist(pl)}
                        className="flex w-full items-center gap-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)] p-2.5 text-left transition-colors hover:border-[var(--melofy-accent)] hover:bg-[var(--melofy-surface-hover)] disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        <img
                          src={pl.coverUrl ?? PLACEHOLDER_COVER}
                          alt={`${pl.name} cover`}
                          onError={(event) => {
                            event.currentTarget.src = PLACEHOLDER_COVER;
                          }}
                          className="h-10 w-10 shrink-0 rounded-[var(--melofy-radius-sm)] object-cover"
                        />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                            {pl.name}
                          </p>
                          <p className="text-xs text-[var(--melofy-muted)]">
                            {isVi
                              ? `${pl.trackCount} bài hát`
                              : `${pl.trackCount} ${pl.trackCount === 1 ? 'track' : 'tracks'}`}
                          </p>
                        </div>
                        {isAddingThis && (
                          <Loader2
                            className="h-4 w-4 shrink-0 text-[var(--melofy-accent)] motion-safe:animate-spin"
                            aria-label="Adding track"
                          />
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}
      </Modal>

      <CreatePlaylistModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={(created) => {
          setPlaylists((prev) => [toPlaylistSummary(created), ...prev]);
          setIsCreateOpen(false);
        }}
      />
    </>
  );
}
