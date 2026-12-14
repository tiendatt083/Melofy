import type { AdminArtistDetailDto, TrackDto } from '@melofy/shared';
import { ArrowLeft, Disc3, Eye, EyeOff, Music2, Pause, Play, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlbumCard,
  Badge,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  Skeleton,
  TooltipIconButton,
  notify,
} from '../../../shared/components/index.js';
import { ApiClientError, normalizeAxiosError } from '../../../shared/services/index.js';
import { formatDuration, formatPlayCount } from '../../../shared/utils/format.js';
import {
  deleteAdminArtist,
  fetchAdminArtistDetail,
  setAdminArtistVisibility,
} from '../../admin/index.js';

const PLACEHOLDER_COVER = '/assets/covers/melofy-placeholder.svg';

export interface AdminArtistDetailPageProps {
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
  onPlayTrack: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
}

export function AdminArtistDetailPage({
  activeTrackId,
  isPlayerPlaying = false,
  onPlayTrack,
}: AdminArtistDetailPageProps) {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';

  const [detail, setDetail] = useState<AdminArtistDetailDto | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<ApiClientError | null>(null);
  const [isTogglingVisibility, setIsTogglingVisibility] = useState(false);
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [reloadTick, setReloadTick] = useState(0);

  const loadDetail = useCallback(() => {
    setReloadTick((prev) => prev + 1);
  }, []);

  useEffect(() => {
    if (!id) {
      setIsLoading(false);
      setError(
        new ApiClientError({
          status: 404,
          code: 'ARTIST_NOT_FOUND',
          message: isVi ? 'Không tìm thấy nghệ sĩ.' : 'Artist not found.',
        }),
      );
      return;
    }

    const controller = new AbortController();
    setIsLoading(true);
    setError(null);

    fetchAdminArtistDetail(id, controller.signal)
      .then((res) => {
        if (controller.signal.aborted) return;
        setDetail(res);
      })
      .catch((err: unknown) => {
        if (controller.signal.aborted) return;
        setError(normalizeAxiosError(err));
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      });

    return () => controller.abort();
  }, [id, isVi, reloadTick]);

  const handleToggleVisibility = async () => {
    if (!detail) return;
    const nextStatus = detail.artist.status === 'HIDDEN' ? 'PUBLISHED' : 'HIDDEN';
    setIsTogglingVisibility(true);
    try {
      const updatedArtist = await setAdminArtistVisibility(detail.artist.id, nextStatus);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              artist: updatedArtist,
              tracks: prev.tracks.map((track) => ({ ...track, status: updatedArtist.status })),
            }
          : prev,
      );
      notify.success(
        updatedArtist.status === 'HIDDEN'
          ? isVi
            ? `Đã ẩn nghệ sĩ "${updatedArtist.name}".`
            : `Hidden artist "${updatedArtist.name}".`
          : isVi
            ? `Đã hiển thị lại nghệ sĩ "${updatedArtist.name}".`
            : `Restored artist "${updatedArtist.name}".`,
      );
    } catch (err) {
      notify.error(normalizeAxiosError(err).message);
    } finally {
      setIsTogglingVisibility(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!detail) return;
    setIsDeleting(true);
    try {
      await deleteAdminArtist(detail.artist.id);
      notify.success(
        isVi
          ? `Đã xóa nghệ sĩ "${detail.artist.name}".`
          : `Deleted artist "${detail.artist.name}".`,
      );
      setIsDeleteOpen(false);
      navigate('/studio', { replace: true });
    } catch (err) {
      notify.error(normalizeAxiosError(err).message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/studio"
          className="inline-flex items-center gap-2 text-sm font-medium text-[var(--melofy-muted)] transition-colors hover:text-[var(--melofy-text)]"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {isVi ? 'Quay lại danh sách nghệ sĩ' : 'Back to artists list'}
        </Link>
      </div>

      {isLoading ? (
        <div
          className="space-y-5"
          role="status"
          aria-busy="true"
          aria-label="Loading artist detail"
        >
          <Skeleton className="h-52 w-full" label="Loading artist profile" />
          <Skeleton className="h-44 w-full" label="Loading artist albums" />
          <Skeleton className="h-56 w-full" label="Loading artist tracks" />
        </div>
      ) : error || !detail ? (
        <ErrorState
          title={isVi ? 'Không thể tải hồ sơ nghệ sĩ' : 'Unable to load artist profile'}
          message={error?.message ?? (isVi ? 'Không tìm thấy nghệ sĩ.' : 'Artist not found.')}
          onRetry={loadDetail}
        />
      ) : (
        <>
          <section className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
              <img
                src={detail.artist.coverUrl ?? PLACEHOLDER_COVER}
                alt={detail.artist.name}
                referrerPolicy="no-referrer"
                onError={(event) => {
                  event.currentTarget.src = PLACEHOLDER_COVER;
                }}
                className="h-36 w-36 shrink-0 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] object-cover sm:h-44 sm:w-44"
              />

              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-[0.18em] text-[var(--melofy-accent)]">
                    {isVi ? 'HỒ SƠ NGHỆ SĨ' : 'ARTIST PROFILE'}
                  </span>
                  <Badge tone={detail.artist.status === 'HIDDEN' ? 'demo' : 'accent'}>
                    {detail.artist.status === 'HIDDEN'
                      ? isVi
                        ? 'Đã ẩn'
                        : 'Hidden'
                      : isVi
                        ? 'Hiển thị'
                        : 'Published'}
                  </Badge>
                </div>

                <h1 className="text-2xl font-bold tracking-tight text-[var(--melofy-text)] sm:text-3xl">
                  {detail.artist.name}
                </h1>

                <p className="text-xs text-[var(--melofy-muted)]">
                  {isVi
                    ? `${detail.albums.length} album · ${detail.tracks.length} bài hát · Nguồn: ${detail.artist.ownerDisplayName ?? 'Hệ thống / Jamendo'}`
                    : `${detail.albums.length} albums · ${detail.tracks.length} tracks · Source: ${detail.artist.ownerDisplayName ?? 'System / Jamendo'}`}
                </p>

                <p className="text-sm leading-relaxed text-[var(--melofy-muted)]">
                  {detail.artist.bio && detail.artist.bio.trim().length > 0
                    ? detail.artist.bio
                    : isVi
                      ? 'Chưa có tiểu sử cho nghệ sĩ này.'
                      : 'No biography provided for this artist yet.'}
                </p>

                <div className="flex flex-wrap items-center gap-2.5 pt-1">
                  <TooltipIconButton
                    variant="secondary"
                    size="md"
                    tooltipAlign="left"
                    label={
                      detail.artist.status === 'HIDDEN'
                        ? isVi
                          ? 'Hiện nghệ sĩ'
                          : 'Show artist'
                        : isVi
                          ? 'Ẩn nghệ sĩ'
                          : 'Hide artist'
                    }
                    onClick={() => void handleToggleVisibility()}
                    isLoading={isTogglingVisibility}
                    disabled={isDeleting}
                    icon={
                      detail.artist.status === 'HIDDEN' ? (
                        <Eye className="h-4 w-4" aria-hidden="true" />
                      ) : (
                        <EyeOff className="h-4 w-4" aria-hidden="true" />
                      )
                    }
                  />

                  <TooltipIconButton
                    variant="danger"
                    size="md"
                    label={isVi ? 'Xóa nghệ sĩ' : 'Delete artist'}
                    onClick={() => setIsDeleteOpen(true)}
                    disabled={isTogglingVisibility || isDeleting}
                    icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                  />
                </div>
              </div>
            </div>
          </section>

          <section
            aria-labelledby="artist-albums-heading"
            className="space-y-4 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
          >
            <div className="flex items-center justify-between gap-2">
              <h2 id="artist-albums-heading" className="text-lg font-semibold">
                {isVi ? 'Danh sách album' : 'Albums'} ({detail.albums.length})
              </h2>
            </div>

            {detail.albums.length === 0 ? (
              <EmptyState
                icon={<Disc3 className="h-8 w-8" />}
                title={isVi ? 'Nghệ sĩ chưa có album nào' : 'No albums yet'}
                description={
                  isVi
                    ? 'Hiện chưa có album nào gắn với nghệ sĩ này.'
                    : 'No albums are currently linked to this artist.'
                }
              />
            ) : (
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                {detail.albums.map((album) => (
                  <AlbumCard key={album.id} album={album} />
                ))}
              </div>
            )}
          </section>

          <section
            aria-labelledby="artist-tracks-heading"
            className="space-y-4 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
          >
            <h2 id="artist-tracks-heading" className="text-lg font-semibold">
              {isVi ? 'Tất cả bài nhạc' : 'All tracks'} ({detail.tracks.length})
            </h2>

            {detail.tracks.length === 0 ? (
              <EmptyState
                icon={<Music2 className="h-8 w-8" />}
                title={isVi ? 'Nghệ sĩ chưa có bài nhạc nào' : 'No tracks yet'}
                description={
                  isVi
                    ? 'Hiện chưa có bài nhạc nào thuộc nghệ sĩ này.'
                    : 'No tracks belong to this artist yet.'
                }
              />
            ) : (
              <div className="space-y-2.5">
                {detail.tracks.map((track) => {
                  const isActive = activeTrackId === track.id;
                  const isPlayingCurrent = isActive && isPlayerPlaying;
                  const isHidden = track.status === 'HIDDEN';

                  return (
                    <div
                      key={track.id}
                      data-testid={`admin-artist-track-${track.id}`}
                      className="flex flex-col gap-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-3 sm:flex-row sm:items-center sm:justify-between"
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
                          onClick={() => onPlayTrack(track, detail.tracks)}
                          disabled={!track.audioUrl}
                        />

                        <img
                          src={track.coverUrl ?? PLACEHOLDER_COVER}
                          alt={track.title}
                          loading="lazy"
                          onError={(event) => {
                            event.currentTarget.src = PLACEHOLDER_COVER;
                          }}
                          className="h-10 w-10 shrink-0 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] object-cover"
                        />

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                              {track.title}
                            </p>
                            <Badge tone={isHidden ? 'demo' : 'accent'}>
                              {isHidden
                                ? isVi
                                  ? 'Đã ẩn'
                                  : 'Hidden'
                                : isVi
                                  ? 'Hiển thị'
                                  : 'Published'}
                            </Badge>
                          </div>
                          <p className="mt-0.5 truncate text-xs text-[var(--melofy-muted)]">
                            {track.albumTitle ? `${track.albumTitle} · ` : ''}#{track.trackNumber} ·{' '}
                            {formatDuration(track.durationMs)} · {formatPlayCount(track.playCount)}
                          </p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      <ConfirmDialog
        open={isDeleteOpen}
        onClose={() => setIsDeleteOpen(false)}
        onConfirm={() => void handleConfirmDelete()}
        title={isVi ? 'Xóa nghệ sĩ?' : 'Delete artist?'}
        description={
          detail
            ? isVi
              ? `Hành động này sẽ xóa vĩnh viễn nghệ sĩ "${detail.artist.name}" cùng toàn bộ album và bài nhạc liên quan.`
              : `This permanently deletes "${detail.artist.name}" along with all associated albums and tracks.`
            : ''
        }
        confirmLabel={isVi ? 'Xóa vĩnh viễn' : 'Delete permanently'}
        tone="danger"
        isConfirming={isDeleting}
      />
    </div>
  );
}
