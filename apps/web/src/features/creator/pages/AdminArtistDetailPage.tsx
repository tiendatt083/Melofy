import {
  CreatorAlbumUpsertSchema,
  CreatorArtistUpsertSchema,
  CreatorTrackPatchSchema,
  type AdminArtistDetailDto,
  type AlbumDto,
  type TrackDto,
} from '@melofy/shared';
import { ArrowLeft, Disc3, Edit3, Eye, EyeOff, Music2, Pause, Play, Trash2 } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlbumCard,
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  IconButton,
  Modal,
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
import {
  updateCreatorAlbum,
  updateCreatorArtist,
  updateCreatorTrack,
  validateCoverFile,
} from '../services/creatorApi.js';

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

  // Edit artist modal state
  const [isEditArtistOpen, setIsEditArtistOpen] = useState(false);
  const [artistName, setArtistName] = useState('');
  const [artistBio, setArtistBio] = useState('');
  const [artistCoverFile, setArtistCoverFile] = useState<File | null>(null);
  const [artistEditError, setArtistEditError] = useState<string | null>(null);
  const [isSavingArtist, setIsSavingArtist] = useState(false);

  // Edit album modal state
  const [editingAlbum, setEditingAlbum] = useState<AlbumDto | null>(null);
  const [albumTitle, setAlbumTitle] = useState('');
  const [albumReleaseDate, setAlbumReleaseDate] = useState('');
  const [albumCoverFile, setAlbumCoverFile] = useState<File | null>(null);
  const [albumEditError, setAlbumEditError] = useState<string | null>(null);
  const [isSavingAlbum, setIsSavingAlbum] = useState(false);

  // Edit track modal state
  const [editingTrack, setEditingTrack] = useState<TrackDto | null>(null);
  const [trackTitle, setTrackTitle] = useState('');
  const [trackNumber, setTrackNumber] = useState('');
  const [trackEditError, setTrackEditError] = useState<string | null>(null);
  const [isSavingTrack, setIsSavingTrack] = useState(false);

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

  const openEditArtist = () => {
    if (!detail) return;
    setArtistName(detail.artist.name);
    setArtistBio(detail.artist.bio ?? '');
    setArtistCoverFile(null);
    setArtistEditError(null);
    setIsEditArtistOpen(true);
  };

  const handleSaveArtist = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!detail) return;

    const parsed = CreatorArtistUpsertSchema.safeParse({
      name: artistName,
      bio: artistBio.trim().length > 0 ? artistBio.trim() : null,
    });
    if (!parsed.success) {
      setArtistEditError(parsed.error.issues[0]?.message ?? 'Invalid artist details.');
      return;
    }

    const coverCheck = validateCoverFile(artistCoverFile);
    if (!coverCheck.valid) {
      setArtistEditError(coverCheck.error ?? 'Invalid cover image.');
      return;
    }

    setIsSavingArtist(true);
    setArtistEditError(null);
    try {
      const updated = await updateCreatorArtist(detail.artist.id, {
        name: parsed.data.name,
        bio: parsed.data.bio ?? '',
        cover: artistCoverFile,
      });
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              artist: {
                ...prev.artist,
                ...updated,
              },
            }
          : prev,
      );
      setIsEditArtistOpen(false);
      notify.success(
        isVi ? `Đã cập nhật hồ sơ nghệ sĩ "${updated.name}".` : `Updated artist "${updated.name}".`,
      );
    } catch (err) {
      setArtistEditError(normalizeAxiosError(err).message);
    } finally {
      setIsSavingArtist(false);
    }
  };

  const openEditAlbum = (album: AlbumDto) => {
    setEditingAlbum(album);
    setAlbumTitle(album.title);
    setAlbumReleaseDate(album.releaseDate ? album.releaseDate.slice(0, 10) : '');
    setAlbumCoverFile(null);
    setAlbumEditError(null);
  };

  const handleSaveAlbum = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingAlbum) return;

    const parsed = CreatorAlbumUpsertSchema.safeParse({
      title: albumTitle,
      releaseDate: albumReleaseDate.trim().length > 0 ? albumReleaseDate.trim() : null,
    });
    if (!parsed.success) {
      setAlbumEditError(parsed.error.issues[0]?.message ?? 'Invalid album details.');
      return;
    }

    const coverCheck = validateCoverFile(albumCoverFile);
    if (!coverCheck.valid) {
      setAlbumEditError(coverCheck.error ?? 'Invalid cover image.');
      return;
    }

    setIsSavingAlbum(true);
    setAlbumEditError(null);
    try {
      const updated = await updateCreatorAlbum(editingAlbum.id, {
        title: parsed.data.title,
        releaseDate: parsed.data.releaseDate ?? '',
        cover: albumCoverFile,
      });
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              albums: prev.albums.map((a) => (a.id === updated.id ? updated : a)),
              tracks: prev.tracks.map((t) =>
                t.albumId === updated.id ? { ...t, albumTitle: updated.title } : t,
              ),
            }
          : prev,
      );
      setEditingAlbum(null);
      notify.success(
        isVi ? `Đã cập nhật album "${updated.title}".` : `Updated album "${updated.title}".`,
      );
    } catch (err) {
      setAlbumEditError(normalizeAxiosError(err).message);
    } finally {
      setIsSavingAlbum(false);
    }
  };

  const openEditTrack = (track: TrackDto) => {
    setEditingTrack(track);
    setTrackTitle(track.title);
    setTrackNumber(String(track.trackNumber));
    setTrackEditError(null);
  };

  const handleSaveTrack = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingTrack) return;

    const parsedNum = Number(trackNumber.trim());
    const parsed = CreatorTrackPatchSchema.safeParse({
      title: trackTitle,
      ...(trackNumber.trim().length > 0 ? { trackNumber: parsedNum } : {}),
    });
    if (!parsed.success) {
      setTrackEditError(parsed.error.issues[0]?.message ?? 'Invalid track details.');
      return;
    }

    setIsSavingTrack(true);
    setTrackEditError(null);
    try {
      const updated = await updateCreatorTrack(editingTrack.id, parsed.data);
      setDetail((prev) =>
        prev
          ? {
              ...prev,
              tracks: prev.tracks.map((t) => (t.id === updated.id ? updated : t)),
            }
          : prev,
      );
      setEditingTrack(null);
      notify.success(
        isVi ? `Đã cập nhật bài hát "${updated.title}".` : `Updated track "${updated.title}".`,
      );
    } catch (err) {
      setTrackEditError(normalizeAxiosError(err).message);
    } finally {
      setIsSavingTrack(false);
    }
  };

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
                    label={isVi ? 'Chỉnh sửa nghệ sĩ' : 'Edit artist'}
                    onClick={openEditArtist}
                    disabled={isTogglingVisibility || isDeleting}
                    icon={<Edit3 className="h-4 w-4" aria-hidden="true" />}
                  />

                  <TooltipIconButton
                    variant="secondary"
                    size="md"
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
                  <div key={album.id} className="group relative flex flex-col gap-2">
                    <AlbumCard album={album} />
                    <div className="flex justify-end">
                      <TooltipIconButton
                        variant="secondary"
                        size="sm"
                        tooltipAlign="right"
                        label={
                          isVi ? `Chỉnh sửa album ${album.title}` : `Edit album ${album.title}`
                        }
                        tooltip={isVi ? 'Chỉnh sửa album' : 'Edit album'}
                        onClick={() => openEditAlbum(album)}
                        icon={<Edit3 className="h-3.5 w-3.5" aria-hidden="true" />}
                      />
                    </div>
                  </div>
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

                      <div className="flex shrink-0 items-center justify-end">
                        <TooltipIconButton
                          variant="secondary"
                          size="sm"
                          tooltipAlign="right"
                          label={isVi ? 'Chỉnh sửa' : 'Edit'}
                          onClick={() => openEditTrack(track)}
                          icon={<Edit3 className="h-3.5 w-3.5" aria-hidden="true" />}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </>
      )}

      <Modal
        open={isEditArtistOpen}
        onClose={() => setIsEditArtistOpen(false)}
        title={isVi ? 'Chỉnh sửa hồ sơ nghệ sĩ' : 'Edit artist profile'}
      >
        <form onSubmit={(event) => void handleSaveArtist(event)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-edit-artist-name" className="text-sm font-medium">
              {isVi ? 'Tên nghệ sĩ' : 'Artist name'}
            </label>
            <input
              id="admin-edit-artist-name"
              type="text"
              required
              maxLength={80}
              value={artistName}
              onChange={(event) => setArtistName(event.target.value)}
              className="h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-edit-artist-bio" className="text-sm font-medium">
              {isVi ? 'Tiểu sử' : 'Biography'}
            </label>
            <textarea
              id="admin-edit-artist-bio"
              rows={3}
              maxLength={500}
              value={artistBio}
              onChange={(event) => setArtistBio(event.target.value)}
              className="w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-3 text-sm text-[var(--melofy-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-edit-artist-cover" className="text-sm font-medium">
              {isVi ? 'Ảnh bìa mới (tùy chọn, <= 2 MB)' : 'New cover image (optional, <= 2 MB)'}
            </label>
            <input
              id="admin-edit-artist-cover"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={(event) => setArtistCoverFile(event.target.files?.[0] ?? null)}
              className="block w-full text-xs text-[var(--melofy-muted)] file:mr-3 file:rounded-[var(--melofy-radius-sm)] file:border file:border-[var(--melofy-border)] file:bg-[var(--melofy-surface)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--melofy-text)]"
            />
          </div>

          {artistEditError ? (
            <p role="alert" className="text-sm text-[var(--melofy-danger)]">
              {artistEditError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setIsEditArtistOpen(false)}>
              {isVi ? 'Hủy' : 'Cancel'}
            </Button>
            <Button type="submit" isLoading={isSavingArtist}>
              {isVi ? 'Lưu nghệ sĩ' : 'Save artist'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(editingAlbum)}
        onClose={() => setEditingAlbum(null)}
        title={isVi ? 'Chỉnh sửa album' : 'Edit album'}
      >
        <form onSubmit={(event) => void handleSaveAlbum(event)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-edit-album-title" className="text-sm font-medium">
              {isVi ? 'Tên album' : 'Album title'}
            </label>
            <input
              id="admin-edit-album-title"
              type="text"
              required
              maxLength={120}
              value={albumTitle}
              onChange={(event) => setAlbumTitle(event.target.value)}
              className="h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-edit-album-date" className="text-sm font-medium">
              {isVi ? 'Ngày phát hành (YYYY-MM-DD)' : 'Release date (YYYY-MM-DD)'}
            </label>
            <input
              id="admin-edit-album-date"
              type="date"
              value={albumReleaseDate}
              onChange={(event) => setAlbumReleaseDate(event.target.value)}
              className="h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-edit-album-cover" className="text-sm font-medium">
              {isVi ? 'Ảnh bìa mới (tùy chọn, <= 2 MB)' : 'New cover image (optional, <= 2 MB)'}
            </label>
            <input
              id="admin-edit-album-cover"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={(event) => setAlbumCoverFile(event.target.files?.[0] ?? null)}
              className="block w-full text-xs text-[var(--melofy-muted)] file:mr-3 file:rounded-[var(--melofy-radius-sm)] file:border file:border-[var(--melofy-border)] file:bg-[var(--melofy-surface)] file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-[var(--melofy-text)]"
            />
          </div>

          {albumEditError ? (
            <p role="alert" className="text-sm text-[var(--melofy-danger)]">
              {albumEditError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditingAlbum(null)}>
              {isVi ? 'Hủy' : 'Cancel'}
            </Button>
            <Button type="submit" isLoading={isSavingAlbum}>
              {isVi ? 'Lưu album' : 'Save album'}
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(editingTrack)}
        onClose={() => setEditingTrack(null)}
        title={isVi ? 'Chỉnh sửa bài hát' : 'Edit track'}
      >
        <form onSubmit={(event) => void handleSaveTrack(event)} className="space-y-4">
          <div className="space-y-1.5">
            <label htmlFor="admin-edit-track-title" className="text-sm font-medium">
              {isVi ? 'Tên bài hát' : 'Track title'}
            </label>
            <input
              id="admin-edit-track-title"
              type="text"
              required
              maxLength={120}
              value={trackTitle}
              onChange={(event) => setTrackTitle(event.target.value)}
              className="h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]"
            />
          </div>

          <div className="space-y-1.5">
            <label htmlFor="admin-edit-track-number" className="text-sm font-medium">
              {isVi ? 'Số thứ tự trong album' : 'Track number'}
            </label>
            <input
              id="admin-edit-track-number"
              type="number"
              min={1}
              step={1}
              value={trackNumber}
              onChange={(event) => setTrackNumber(event.target.value)}
              className="h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]"
            />
          </div>

          {trackEditError ? (
            <p role="alert" className="text-sm text-[var(--melofy-danger)]">
              {trackEditError}
            </p>
          ) : null}

          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setEditingTrack(null)}>
              {isVi ? 'Hủy' : 'Cancel'}
            </Button>
            <Button type="submit" isLoading={isSavingTrack}>
              {isVi ? 'Lưu bài hát' : 'Save track'}
            </Button>
          </div>
        </form>
      </Modal>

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
