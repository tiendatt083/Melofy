import { CreatorAlbumUpsertSchema, type AlbumDto, type ArtistDto } from '@melofy/shared';
import { Disc3, Edit3, ImagePlus, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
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
  onSaved: (album: AlbumDto) => void;
  onDeleted: (albumId: string) => void;
  onGoToArtist: () => void;
}

export function AlbumsPanel({
  artists,
  albums,
  onSaved,
  onDeleted,
  onGoToArtist,
}: AlbumsPanelProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const [modalMode, setModalMode] = useState<'closed' | 'create' | 'edit'>('closed');
  const [editingAlbum, setEditingAlbum] = useState<AlbumDto | null>(null);
  const [title, setTitle] = useState('');
  const [artistId, setArtistId] = useState('');
  const [releaseDate, setReleaseDate] = useState('');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AlbumDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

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
    setFormError(null);
    setCoverError(null);
    setModalMode('edit');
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
            })
          : await createCreatorAlbum({
              title: parsed.data.title,
              artistId,
              releaseDate: parsed.data.releaseDate,
              cover: coverFile,
            });
      onSaved(saved);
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

  const activePreviewUrl = coverPreviewUrl ?? editingAlbum?.coverUrl ?? null;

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

        <Button
          size="sm"
          leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
          onClick={openCreateModal}
          disabled={artists.length === 0}
        >
          {isVi ? 'Tạo album' : 'Create album'}
        </Button>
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
            action={
              <Button
                size="sm"
                leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
                onClick={openCreateModal}
              >
                {isVi ? 'Tạo album' : 'Create album'}
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {albums.map((album) => (
            <article
              key={album.id}
              className="flex flex-col justify-between rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-4"
            >
              <div className="flex items-start gap-3.5">
                {album.coverUrl ? (
                  <img
                    src={album.coverUrl}
                    alt={album.title}
                    className="h-16 w-16 shrink-0 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-muted)]">
                    <Disc3 className="h-6 w-6" aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <h3 className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                    {album.title}
                  </h3>
                  <p className="mt-0.5 truncate text-xs text-[var(--melofy-muted)]">
                    {album.artistNames.join(', ')}
                  </p>
                  <p className="mt-1 text-xs text-[var(--melofy-muted)]">
                    {isVi
                      ? `${album.totalTracks ?? 0} bài hát`
                      : `${album.totalTracks ?? 0} track${(album.totalTracks ?? 0) === 1 ? '' : 's'}`}
                    {album.releaseDate ? ` · ${album.releaseDate}` : ''}
                  </p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-end gap-2 border-t border-[var(--melofy-border)] pt-3">
                <TooltipIconButton
                  variant="secondary"
                  size="sm"
                  label={isVi ? `Sửa album ${album.title}` : `Edit album ${album.title}`}
                  tooltip={isVi ? 'Sửa' : 'Edit'}
                  onClick={() => openEditModal(album)}
                  icon={<Edit3 className="h-4 w-4" aria-hidden="true" />}
                />
                <TooltipIconButton
                  variant="danger"
                  size="sm"
                  tooltipAlign="right"
                  label={`Delete album ${album.title}`}
                  tooltip={isVi ? 'Xóa' : 'Delete'}
                  onClick={() => setDeleteTarget(album)}
                  icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                />
              </div>
            </article>
          ))}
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
          className="space-y-4"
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
