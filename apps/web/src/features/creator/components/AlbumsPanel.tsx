import {
  CreatorAlbumUpsertSchema,
  type AlbumDto,
  type ArtistDto,
  type TrackDto,
} from '@melofy/shared';
import { ArrowDown, ArrowUp, Disc3, Edit3, ImagePlus, Music, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Button,
  ConfirmDialog,
  EmptyState,
  Modal,
  TooltipIconButton,
  notify,
} from '../../../shared/components/index.js';
import { normalizeAxiosError } from '../../../shared/services/index.js';
import { useAuth } from '../../auth/index.js';
import {
  createCreatorAlbum,
  createSafeObjectUrl,
  deleteCreatorAlbum,
  revokeSafeObjectUrl,
  updateCreatorAlbum,
  validateCoverFile,
} from '../services/creatorApi.js';

export interface AlbumsPanelProps {
  artists: readonly ArtistDto[];
  albums: readonly AlbumDto[];
  tracks: readonly TrackDto[];
  onSaved: (album: AlbumDto, orderedTrackIds?: readonly string[]) => void;
  onDeleted: (albumId: string) => void;
  onGoToArtist: () => void;
}

export function AlbumsPanel({
  artists,
  albums,
  tracks,
  onSaved,
  onDeleted,
  onGoToArtist,
}: AlbumsPanelProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const { user } = useAuth();
  const [modalMode, setModalMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingAlbum, setEditingAlbum] = useState<AlbumDto | null>(null);
  const [title, setTitle] = useState('');
  const [artistId, setArtistId] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [selectedTrackIds, setSelectedTrackIds] = useState<string[]>([]);
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AlbumDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const tracksById = useMemo(() => new Map(tracks.map((track) => [track.id, track])), [tracks]);
  const selectedTracks = useMemo(
    () =>
      selectedTrackIds
        .map((id) => tracksById.get(id))
        .filter((track): track is TrackDto => Boolean(track)),
    [selectedTrackIds, tracksById],
  );
  const availableTracks = useMemo(
    () => tracks.filter((track) => !selectedTrackIds.includes(track.id)),
    [tracks, selectedTrackIds],
  );

  useEffect(() => {
    return () => {
      revokeSafeObjectUrl(coverPreviewUrl);
    };
  }, [coverPreviewUrl]);

  const openCreateModal = () => {
    setEditingAlbum(null);
    setTitle('');
    setArtistId(artists[0]?.id ?? '');
    setReleaseDate('');
    setCoverFile(null);
    setCoverPreviewUrl(null);
    setSelectedTrackIds([]);
    setFormError(null);
    setCoverError(null);
    setModalMode('create');
  };

  const openEditModal = (album: AlbumDto) => {
    setEditingAlbum(album);
    setTitle(album.title);
    setArtistId(album.artistIds[0] ?? artists[0]?.id ?? '');
    setReleaseDate(album.releaseDate ?? '');
    setCoverFile(null);
    setCoverPreviewUrl(null);
    setSelectedTrackIds(
      tracks
        .filter((track) => track.albumId === album.id)
        .sort((a, b) => a.trackNumber - b.trackNumber || a.createdAt.localeCompare(b.createdAt))
        .map((track) => track.id),
    );
    setFormError(null);
    setCoverError(null);
    setModalMode('edit');
  };

  const addTrackToAlbum = (trackId: string) => {
    setSelectedTrackIds((prev) => (prev.includes(trackId) ? prev : [...prev, trackId]));
  };

  const removeTrackFromAlbum = (trackId: string) => {
    setSelectedTrackIds((prev) => prev.filter((id) => id !== trackId));
  };

  const moveTrackInAlbum = (index: number, delta: -1 | 1) => {
    setSelectedTrackIds((prev) => {
      const targetIndex = index + delta;
      if (targetIndex < 0 || targetIndex >= prev.length) return prev;
      const next = [...prev];
      const current = next[index];
      const target = next[targetIndex];
      if (!current || !target) return prev;
      next[index] = target;
      next[targetIndex] = current;
      return next;
    });
  };

  const closeModal = () => {
    if (isSaving) return;
    setModalMode('closed');
    setEditingAlbum(null);
  };

  const handleCoverChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    if (!file) {
      setCoverFile(null);
      setCoverPreviewUrl(null);
      setCoverError(null);
      return;
    }

    const validation = validateCoverFile(file);
    if (!validation.valid) {
      setCoverFile(null);
      setCoverPreviewUrl(null);
      setCoverError(validation.error ?? 'Invalid cover image');
      return;
    }

    setCoverError(null);
    setCoverFile(file);
    setCoverPreviewUrl(createSafeObjectUrl(file));
  };

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const parsed = CreatorAlbumUpsertSchema.safeParse({
      title: title.trim(),
      releaseDate: releaseDate.trim().length > 0 ? releaseDate.trim() : null,
    });
    if (!parsed.success) {
      setFormError(parsed.error.issues[0]?.message ?? 'Invalid album metadata.');
      return;
    }
    if (modalMode === 'create' && !artistId) {
      setFormError('Please select an artist profile.');
      return;
    }
    if (coverError) {
      return;
    }

    setFormError(null);
    setIsSaving(true);
    try {
      const saved =
        modalMode === 'edit' && editingAlbum
          ? await updateCreatorAlbum(editingAlbum.id, {
              title: parsed.data.title,
              releaseDate: parsed.data.releaseDate,
              cover: coverFile,
              trackIds: selectedTrackIds,
            })
          : await createCreatorAlbum({
              title: parsed.data.title,
              artistId,
              releaseDate: parsed.data.releaseDate,
              cover: coverFile,
              ...(selectedTrackIds.length > 0 ? { trackIds: selectedTrackIds } : {}),
            });
      onSaved(saved, selectedTrackIds);
      notify.success(
        modalMode === 'edit'
          ? `Updated album "${saved.title}".`
          : `Created album "${saved.title}".`,
      );
      setModalMode('closed');
      setEditingAlbum(null);
    } catch (err) {
      setFormError(normalizeAxiosError(err).message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteCreatorAlbum(deleteTarget.id);
      onDeleted(deleteTarget.id);
      notify.success(`Deleted album "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch (err) {
      notify.error(normalizeAxiosError(err).message);
    } finally {
      setIsDeleting(false);
    }
  };

  const selectedCreateArtist = useMemo(
    () => artists.find((artist) => artist.id === artistId) ?? artists[0] ?? null,
    [artists, artistId],
  );
  const creatorFallbackCover = selectedCreateArtist?.coverUrl ?? user?.avatarUrl ?? null;
  const activePreviewUrl =
    coverPreviewUrl ??
    (modalMode === 'edit'
      ? (editingAlbum?.coverUrl ?? creatorFallbackCover)
      : creatorFallbackCover);

  return (
    <section
      aria-labelledby="studio-albums-heading"
      className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="studio-albums-heading" className="text-lg font-semibold">
            Albums
          </h2>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            {isVi
              ? 'Sắp xếp các bản phát hành trước khi tải lên bài hát âm thanh.'
              : 'Organize releases before uploading audio tracks.'}
          </p>
        </div>

        <TooltipIconButton
          variant="primary"
          tooltipAlign="right"
          label={isVi ? 'Tạo album' : 'Create album'}
          tooltip={isVi ? 'Tạo album' : 'Create album'}
          onClick={openCreateModal}
          disabled={artists.length === 0}
          icon={<Plus className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      {artists.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={<Disc3 className="h-8 w-8" />}
            title={isVi ? 'Hãy tạo hồ sơ Nghệ sĩ trước' : 'Create an Artist profile first'}
            description={
              isVi
                ? 'Album phải thuộc về một trong các hồ sơ Nghệ sĩ của bạn.'
                : 'Albums must belong to one of your Artist profiles.'
            }
            action={
              <Button size="sm" onClick={onGoToArtist}>
                {isVi ? 'Đi tới Hồ sơ Nghệ sĩ' : 'Go to Artist Profile'}
              </Button>
            }
          />
        </div>
      ) : albums.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={<Disc3 className="h-8 w-8" />}
            title={isVi ? 'Chưa có album nào' : 'No albums yet'}
            description={
              isVi
                ? 'Tạo album đầu tiên để bắt đầu tải lên các bài hát âm thanh.'
                : 'Create your first album so you can start uploading audio tracks.'
            }
          />
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {albums.map((album) => {
            const albumArtistCover =
              artists.find((artist) => album.artistIds.includes(artist.id))?.coverUrl ??
              user?.avatarUrl ??
              null;
            const resolvedCoverUrl = album.coverUrl ?? albumArtistCover;
            const trackCount = album.totalTracks ?? 0;

            return (
              <article
                key={album.id}
                className="group flex flex-col rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)]/85 bg-[var(--melofy-bg-elevated)] transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--melofy-accent)]/50 hover:shadow-lg"
              >
                <div className="relative aspect-square w-full overflow-hidden rounded-t-[calc(var(--melofy-radius-md)-1px)] bg-gradient-to-br from-[var(--melofy-primary)]/20 via-[var(--melofy-surface)] to-[var(--melofy-surface-hover)]">
                  {resolvedCoverUrl ? (
                    <img
                      src={resolvedCoverUrl}
                      alt={album.title}
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    />
                  ) : (
                    <div className="flex h-full w-full items-center justify-center text-[var(--melofy-accent)]/75">
                      <Disc3 className="h-14 w-14" aria-hidden="true" />
                    </div>
                  )}

                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-black/75 via-black/30 to-transparent"
                  />

                  <div className="absolute bottom-2.5 left-2.5 right-2.5 flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1 rounded-full bg-black/60 px-2.5 py-0.5 text-[11px] font-medium text-white backdrop-blur-sm">
                      <Music className="h-3 w-3 text-[var(--melofy-accent)]" aria-hidden="true" />
                      <span>
                        {isVi
                          ? `${trackCount} bài hát`
                          : `${trackCount} track${trackCount === 1 ? '' : 's'}`}
                      </span>
                    </span>

                    {album.releaseDate ? (
                      <span className="rounded-full bg-black/55 px-2 py-0.5 text-[11px] tabular-nums text-white/85 backdrop-blur-sm">
                        {album.releaseDate.slice(0, 4)}
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between gap-2.5 p-3.5">
                  <div className="min-w-0">
                    <h3 className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                      {album.title}
                    </h3>
                    <p className="mt-0.5 truncate text-xs text-[var(--melofy-muted)]">
                      {album.artistNames.join(', ')}
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 border-t border-[var(--melofy-border)]/50 pt-2.5">
                    <span className="truncate text-[11px] tabular-nums text-[var(--melofy-muted)]">
                      {album.releaseDate ?? ''}
                    </span>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <TooltipIconButton
                        variant="secondary"
                        size="sm"
                        label={isVi ? `Sửa album ${album.title}` : `Edit album ${album.title}`}
                        tooltip={isVi ? 'Sửa' : 'Edit'}
                        onClick={() => openEditModal(album)}
                        icon={<Edit3 className="h-3.5 w-3.5" aria-hidden="true" />}
                      />
                      <TooltipIconButton
                        variant="danger"
                        size="sm"
                        tooltipAlign="right"
                        label={`Delete album ${album.title}`}
                        tooltip={isVi ? 'Xóa' : 'Delete'}
                        onClick={() => setDeleteTarget(album)}
                        icon={<Trash2 className="h-3.5 w-3.5" aria-hidden="true" />}
                      />
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <Modal
        open={modalMode !== 'closed'}
        onClose={closeModal}
        title={
          modalMode === 'edit'
            ? isVi
              ? 'Chỉnh sửa album'
              : 'Edit album'
            : isVi
              ? 'Tạo album'
              : 'Create album'
        }
        description={
          modalMode === 'edit'
            ? isVi
              ? 'Cập nhật tên album, ngày phát hành hoặc ảnh bìa.'
              : 'Update album title, release date, or cover art.'
            : isVi
              ? 'Thêm bản phát hành mới để sắp xếp bài hát của bạn.'
              : 'Add a new release to organize your uploaded tracks.'
        }
        footer={
          <>
            <Button variant="secondary" onClick={closeModal} disabled={isSaving}>
              {isVi ? 'Hủy' : 'Cancel'}
            </Button>
            <Button type="submit" form="creator-album-form" isLoading={isSaving}>
              {modalMode === 'edit'
                ? isVi
                  ? 'Lưu thay đổi'
                  : 'Save changes'
                : isVi
                  ? 'Tạo album'
                  : 'Create album'}
            </Button>
          </>
        }
      >
        <form
          id="creator-album-form"
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="max-h-[65vh] space-y-4 overflow-y-auto pr-1"
        >
          {formError ? (
            <p
              role="alert"
              className="rounded-[var(--melofy-radius-sm)] border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400"
            >
              {formError}
            </p>
          ) : null}

          {modalMode === 'create' ? (
            <div>
              <label htmlFor="album-artist-select" className="block text-sm font-medium">
                {isVi ? 'Nghệ sĩ' : 'Artist'}
              </label>
              <select
                id="album-artist-select"
                value={artistId}
                onChange={(e) => setArtistId(e.target.value)}
                disabled={isSaving}
                className="mt-1.5 h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
              >
                {artists.map((artist) => (
                  <option key={artist.id} value={artist.id}>
                    {artist.name}
                  </option>
                ))}
              </select>
            </div>
          ) : null}

          <div>
            <label htmlFor="album-title-input" className="block text-sm font-medium">
              {isVi ? 'Tên album' : 'Album title'}
            </label>
            <input
              id="album-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder={isVi ? 'VD: Midnight Horizon' : 'e.g. Midnight Horizon'}
              disabled={isSaving}
              className="mt-1.5 h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] placeholder:text-[var(--melofy-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
            />
          </div>

          <div>
            <label htmlFor="album-release-date-input" className="block text-sm font-medium">
              {isVi ? 'Ngày phát hành' : 'Release date'}{' '}
              <span className="text-xs font-normal text-[var(--melofy-muted)]">
                {isVi ? '(tùy chọn)' : '(optional)'}
              </span>
            </label>
            <input
              id="album-release-date-input"
              type="date"
              value={releaseDate}
              onChange={(e) => setReleaseDate(e.target.value)}
              disabled={isSaving}
              className="mt-1.5 h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium">
              {isVi ? 'Ảnh bìa' : 'Cover image'}{' '}
              <span className="text-xs font-normal text-[var(--melofy-muted)]">
                {isVi ? '(tùy chọn)' : '(optional)'}
              </span>
            </span>
            <div className="flex items-center gap-3">
              {activePreviewUrl ? (
                <img
                  src={activePreviewUrl}
                  alt="Album cover preview"
                  className="h-16 w-16 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] object-cover"
                />
              ) : null}
              <label
                htmlFor="album-cover-input"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 py-2 text-xs font-medium hover:border-[var(--melofy-accent)]"
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isVi ? 'Chọn ảnh bìa' : 'Choose cover image'}</span>
              </label>
              <input
                id="album-cover-input"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleCoverChange}
                disabled={isSaving}
                className="sr-only"
              />
            </div>
            {coverError ? (
              <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                {coverError}
              </p>
            ) : null}
          </div>

          <div className="space-y-2.5 border-t border-[var(--melofy-border)] pt-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-medium">
                {isVi ? 'Bài hát trong album' : 'Album tracks'}{' '}
                <span className="text-xs font-normal text-[var(--melofy-muted)]">
                  ({selectedTracks.length})
                </span>
              </span>
              <span className="text-xs text-[var(--melofy-muted)]">
                {isVi ? 'Có thể chọn ngay hoặc sửa sau' : 'Optional now, editable later'}
              </span>
            </div>

            {selectedTracks.length > 0 ? (
              <ol
                aria-label={isVi ? 'Thứ tự bài hát trong album' : 'Selected album tracks'}
                className="max-h-36 space-y-1.5 overflow-y-auto rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-2"
              >
                {selectedTracks.map((track, index) => (
                  <li
                    key={track.id}
                    className="flex items-center justify-between gap-2 rounded-[var(--melofy-radius-xs)] px-2 py-1 text-xs hover:bg-[var(--melofy-surface)]"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <span className="w-5 shrink-0 tabular-nums text-[var(--melofy-muted)]">
                        {String(index + 1).padStart(2, '0')}
                      </span>
                      <Music
                        className="h-3.5 w-3.5 shrink-0 text-[var(--melofy-accent)]"
                        aria-hidden="true"
                      />
                      <span className="truncate font-medium text-[var(--melofy-text)]">
                        {track.title}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => moveTrackInAlbum(index, -1)}
                        disabled={isSaving || index === 0}
                        aria-label={isVi ? `Đưa "${track.title}" lên` : `Move "${track.title}" up`}
                        title={isVi ? 'Lên' : 'Move up'}
                        className="rounded p-1 text-[var(--melofy-muted)] hover:bg-[var(--melofy-bg-elevated)] hover:text-[var(--melofy-text)] disabled:opacity-35"
                      >
                        <ArrowUp className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveTrackInAlbum(index, 1)}
                        disabled={isSaving || index === selectedTracks.length - 1}
                        aria-label={
                          isVi ? `Đưa "${track.title}" xuống` : `Move "${track.title}" down`
                        }
                        title={isVi ? 'Xuống' : 'Move down'}
                        className="rounded p-1 text-[var(--melofy-muted)] hover:bg-[var(--melofy-bg-elevated)] hover:text-[var(--melofy-text)] disabled:opacity-35"
                      >
                        <ArrowDown className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => removeTrackFromAlbum(track.id)}
                        disabled={isSaving}
                        aria-label={
                          isVi
                            ? `Gỡ "${track.title}" khỏi album`
                            : `Remove "${track.title}" from album`
                        }
                        title={isVi ? 'Gỡ khỏi album' : 'Remove'}
                        className="rounded p-1 text-[var(--melofy-muted)] hover:bg-red-500/15 hover:text-red-500 disabled:opacity-35"
                      >
                        <X className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="rounded-[var(--melofy-radius-sm)] border border-dashed border-[var(--melofy-border)] px-3 py-2 text-xs text-[var(--melofy-muted)]">
                {isVi
                  ? 'Chưa chọn bài hát nào cho album này.'
                  : 'No tracks selected for this album yet.'}
              </p>
            )}

            {tracks.length > 0 ? (
              <div className="space-y-1.5">
                <span className="block text-xs font-medium text-[var(--melofy-muted)]">
                  {isVi ? 'Thêm bài hát có sẵn' : 'Add existing tracks'} ({availableTracks.length})
                </span>
                {availableTracks.length > 0 ? (
                  <ul
                    aria-label={isVi ? 'Bài hát có thể thêm vào album' : 'Available tracks'}
                    className="max-h-32 space-y-1 overflow-y-auto rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] p-2"
                  >
                    {availableTracks.map((track) => (
                      <li
                        key={track.id}
                        className="flex items-center justify-between gap-2 rounded-[var(--melofy-radius-xs)] px-2 py-1 text-xs hover:bg-[var(--melofy-bg-elevated)]"
                      >
                        <div className="min-w-0">
                          <p className="truncate font-medium text-[var(--melofy-text)]">
                            {track.title}
                          </p>
                          <p className="truncate text-[11px] text-[var(--melofy-muted)]">
                            {track.albumTitle
                              ? isVi
                                ? `Thuộc album: ${track.albumTitle}`
                                : `Album: ${track.albumTitle}`
                              : isVi
                                ? 'Bài hát lẻ'
                                : 'Single'}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => addTrackToAlbum(track.id)}
                          disabled={isSaving}
                          aria-label={
                            isVi
                              ? `Thêm "${track.title}" vào album`
                              : `Add "${track.title}" to album`
                          }
                          title={isVi ? 'Thêm vào album' : 'Add to album'}
                          className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-[var(--melofy-border)] text-[var(--melofy-text)] hover:border-[var(--melofy-accent)] hover:text-[var(--melofy-accent)] disabled:opacity-40"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[var(--melofy-muted)]">
                    {isVi
                      ? 'Tất cả bài hát của bạn đã có trong album này.'
                      : 'All of your tracks are already in this album.'}
                  </p>
                )}
              </div>
            ) : null}
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        tone="danger"
        title={isVi ? 'Xóa album' : 'Delete album'}
        description={
          isVi
            ? `Xóa "${deleteTarget?.title ?? ''}" sẽ xóa vĩnh viễn album và toàn bộ bài hát bên trong.`
            : `Deleting "${deleteTarget?.title ?? ''}" permanently removes the album and all tracks inside it.`
        }
        confirmLabel={isVi ? 'Xóa album' : 'Delete album'}
        isConfirming={isDeleting}
      />
    </section>
  );
}
