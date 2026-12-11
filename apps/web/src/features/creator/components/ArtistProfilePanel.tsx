import { CreatorArtistUpsertSchema, type ArtistDto } from '@melofy/shared';
import { ImagePlus, Mic2, Plus, Trash2 } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, ConfirmDialog, notify } from '../../../shared/components/index.js';
import { normalizeAxiosError } from '../../../shared/services/index.js';
import {
  createCreatorArtist,
  createSafeObjectUrl,
  deleteCreatorArtist,
  revokeSafeObjectUrl,
  updateCreatorArtist,
  validateCoverFile,
} from '../services/creatorApi.js';

export interface ArtistProfilePanelProps {
  artists: readonly ArtistDto[];
  onSaved: (artist: ArtistDto) => void;
  onDeleted: (artistId: string) => void;
}

export function ArtistProfilePanel({ artists, onSaved, onDeleted }: ArtistProfilePanelProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const [selectedArtistId, setSelectedArtistId] = useState<string | 'new'>(artists[0]?.id ?? 'new');
  const selectedArtist =
    selectedArtistId === 'new'
      ? null
      : (artists.find((item) => item.id === selectedArtistId) ?? artists[0] ?? null);

  const [name, setName] = useState(selectedArtist?.name ?? '');
  const [bio, setBio] = useState(selectedArtist?.bio ?? '');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [nameError, setNameError] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ArtistDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    if (selectedArtistId !== 'new' && !artists.some((item) => item.id === selectedArtistId)) {
      setSelectedArtistId(artists[0]?.id ?? 'new');
    }
  }, [artists, selectedArtistId]);

  useEffect(() => {
    setName(selectedArtist?.name ?? '');
    setBio(selectedArtist?.bio ?? '');
    setCoverFile(null);
    setCoverPreviewUrl((prev) => {
      revokeSafeObjectUrl(prev);
      return null;
    });
    setNameError(null);
    setCoverError(null);
    setSubmitError(null);
  }, [selectedArtist?.id, selectedArtist?.name, selectedArtist?.bio]);

  useEffect(() => {
    return () => {
      revokeSafeObjectUrl(coverPreviewUrl);
    };
  }, [coverPreviewUrl]);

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
    const parsed = CreatorArtistUpsertSchema.safeParse({
      name: name.trim(),
      bio: bio.trim().length > 0 ? bio.trim() : null,
    });
    if (!parsed.success) {
      setNameError(
        parsed.error.issues[0]?.message ?? 'Artist name must be between 2 and 80 characters.',
      );
      return;
    }
    if (coverError) {
      return;
    }

    setNameError(null);
    setSubmitError(null);
    setIsSaving(true);

    try {
      const saved = selectedArtist
        ? await updateCreatorArtist(selectedArtist.id, {
            name: parsed.data.name,
            bio: parsed.data.bio ?? '',
            cover: coverFile,
          })
        : await createCreatorArtist({
            name: parsed.data.name,
            bio: parsed.data.bio,
            cover: coverFile,
          });
      onSaved(saved);
      setSelectedArtistId(saved.id);
      setCoverFile(null);
      setCoverPreviewUrl(null);
      notify.success(
        selectedArtist ? `Updated artist "${saved.name}".` : `Created artist "${saved.name}".`,
      );
    } catch (err) {
      setSubmitError(normalizeAxiosError(err).message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteCreatorArtist(deleteTarget.id);
      onDeleted(deleteTarget.id);
      notify.success(`Deleted artist "${deleteTarget.name}".`);
      setDeleteTarget(null);
    } catch (err) {
      notify.error(normalizeAxiosError(err).message);
    } finally {
      setIsDeleting(false);
    }
  };

  const displayedCover = coverPreviewUrl ?? selectedArtist?.coverUrl ?? null;

  return (
    <section
      aria-labelledby="studio-artist-heading"
      className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="studio-artist-heading" className="text-lg font-semibold">
            {isVi ? 'Hồ sơ Nghệ sĩ' : 'Artist Profile'}
          </h2>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            {isVi
              ? 'Tạo hoặc cập nhật danh tính Nghệ sĩ công khai và ảnh bìa (JPG, PNG hoặc WEBP tối đa 2 MB).'
              : 'Create or update your public Artist identity and cover art (JPG, PNG, or WEBP up to 2 MB).'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {artists.length > 0 ? (
            <Button
              variant={selectedArtistId === 'new' ? 'primary' : 'secondary'}
              size="sm"
              leftIcon={<Plus className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setSelectedArtistId('new')}
            >
              {isVi ? 'Nghệ sĩ mới' : 'New artist'}
            </Button>
          ) : null}
        </div>
      </div>

      {artists.length > 0 ? (
        <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Your artist profiles">
          {artists.map((artist) => {
            const active = selectedArtist?.id === artist.id && selectedArtistId !== 'new';
            return (
              <button
                key={artist.id}
                type="button"
                onClick={() => setSelectedArtistId(artist.id)}
                className={`rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[var(--melofy-accent)] bg-[var(--melofy-accent-soft)] text-[var(--melofy-accent)]'
                    : 'border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] text-[var(--melofy-muted)] hover:text-[var(--melofy-text)]'
                }`}
              >
                {artist.name}
              </button>
            );
          })}
        </div>
      ) : null}

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-5">
        {submitError ? (
          <p
            role="alert"
            className="rounded-[var(--melofy-radius-sm)] border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400"
          >
            {submitError}
          </p>
        ) : null}

        <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
          <div className="flex shrink-0 flex-col items-start gap-2.5">
            {displayedCover ? (
              <img
                src={displayedCover}
                alt={name || 'Artist cover preview'}
                className="h-28 w-28 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] object-cover"
              />
            ) : (
              <div className="flex h-28 w-28 items-center justify-center rounded-[var(--melofy-radius-md)] border border-dashed border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] text-[var(--melofy-muted)]">
                <Mic2 className="h-8 w-8" aria-hidden="true" />
              </div>
            )}

            <label
              htmlFor="artist-cover-input"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--melofy-text)] hover:border-[var(--melofy-accent)]"
            >
              <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isVi ? 'Tải ảnh bìa' : 'Upload cover'}</span>
            </label>
            <input
              id="artist-cover-input"
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={handleCoverChange}
              disabled={isSaving}
              className="sr-only"
            />
            {coverError ? (
              <p role="alert" className="max-w-44 text-xs text-red-600 dark:text-red-400">
                {coverError}
              </p>
            ) : null}
          </div>

          <div className="min-w-0 flex-1 space-y-4">
            <div>
              <label htmlFor="artist-name-input" className="block text-sm font-medium">
                {isVi ? 'Tên nghệ sĩ' : 'Artist name'}
              </label>
              <input
                id="artist-name-input"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setNameError(null);
                }}
                maxLength={80}
                placeholder={isVi ? 'VD: Luna Collective' : 'e.g. Luna Collective'}
                disabled={isSaving}
                aria-invalid={Boolean(nameError)}
                className="mt-1.5 h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] placeholder:text-[var(--melofy-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
              />
              {nameError ? (
                <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
                  {nameError}
                </p>
              ) : null}
            </div>

            <div>
              <label htmlFor="artist-bio-input" className="block text-sm font-medium">
                {isVi ? 'Tiểu sử nghệ sĩ' : 'Artist bio'}{' '}
                <span className="text-xs font-normal text-[var(--melofy-muted)]">
                  {isVi ? '(tùy chọn)' : '(optional)'}
                </span>
              </label>
              <textarea
                id="artist-bio-input"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                maxLength={500}
                placeholder={
                  isVi
                    ? 'Chia sẻ phong cách âm nhạc, nguồn cảm hứng và hành trình sáng tác của bạn.'
                    : 'Share your sound, influences, and release background.'
                }
                disabled={isSaving}
                className="mt-1.5 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 py-2 text-sm text-[var(--melofy-text)] placeholder:text-[var(--melofy-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
          {selectedArtist ? (
            <Button
              variant="danger"
              size="sm"
              leftIcon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
              onClick={() => setDeleteTarget(selectedArtist)}
              disabled={isSaving}
            >
              {isVi ? 'Xóa nghệ sĩ' : 'Delete artist'}
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" isLoading={isSaving}>
            {selectedArtist
              ? isVi
                ? 'Lưu hồ sơ nghệ sĩ'
                : 'Save artist profile'
              : isVi
                ? 'Tạo hồ sơ nghệ sĩ'
                : 'Create artist profile'}
          </Button>
        </div>
      </form>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => void handleConfirmDelete()}
        tone="danger"
        title={isVi ? 'Xóa hồ sơ nghệ sĩ' : 'Delete artist profile'}
        description={
          isVi
            ? `Xóa "${deleteTarget?.name ?? ''}" sẽ xóa vĩnh viễn tất cả album và bài hát thuộc nghệ sĩ này.`
            : `Deleting "${deleteTarget?.name ?? ''}" permanently removes all albums and tracks belonging to this artist.`
        }
        confirmLabel={isVi ? 'Xóa nghệ sĩ' : 'Delete artist'}
        isConfirming={isDeleting}
      />
    </section>
  );
}
