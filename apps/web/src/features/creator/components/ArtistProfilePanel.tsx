import { CreatorArtistUpsertSchema, type ArtistDto } from '@melofy/shared';
import { Camera, Pencil } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, Modal, TooltipIconButton, notify } from '../../../shared/components/index.js';
import { normalizeAxiosError } from '../../../shared/services/index.js';
import { useAuth } from '../../auth/index.js';
import {
  createCreatorArtist,
  createSafeObjectUrl,
  revokeSafeObjectUrl,
  updateCreatorArtist,
  validateCoverFile,
} from '../services/creatorApi.js';

export interface ArtistProfilePanelProps {
  artists: readonly ArtistDto[];
  onSaved: (artist: ArtistDto) => void;
}

function getInitials(displayName: string): string {
  const parts = displayName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return 'M';
  }
  if (parts.length === 1) {
    return (parts[0]?.slice(0, 2) ?? 'M').toUpperCase();
  }
  return `${parts[0]?.[0] ?? ''}${parts[parts.length - 1]?.[0] ?? ''}`.toUpperCase();
}

export function ArtistProfilePanel({ artists, onSaved }: ArtistProfilePanelProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const { user, refreshSession } = useAuth();
  const selectedArtist = artists[0] ?? null;

  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [name, setName] = useState(selectedArtist?.name ?? '');
  const [bio, setBio] = useState(selectedArtist?.bio ?? '');
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);
  const [viewAvatarFailed, setViewAvatarFailed] = useState(false);
  const [editAvatarFailed, setEditAvatarFailed] = useState(false);
  const [nameError, setNameError] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const resetDraft = () => {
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
  };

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

  const savedCover = selectedArtist?.coverUrl ?? user?.avatarUrl ?? null;
  const modalCover = coverPreviewUrl ?? savedCover;

  useEffect(() => {
    setViewAvatarFailed(false);
  }, [savedCover]);

  useEffect(() => {
    setEditAvatarFailed(false);
  }, [modalCover]);

  useEffect(() => {
    return () => {
      revokeSafeObjectUrl(coverPreviewUrl);
    };
  }, [coverPreviewUrl]);

  const openEditModal = () => {
    resetDraft();
    setIsEditModalOpen(true);
  };

  const closeEditModal = () => {
    if (isSaving) return;
    setIsEditModalOpen(false);
    resetDraft();
  };

  const handleCoverChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = '';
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
      if (coverFile) {
        await refreshSession();
      }
      setCoverFile(null);
      setCoverPreviewUrl(null);
      setIsEditModalOpen(false);
      notify.success(
        selectedArtist ? `Updated artist "${saved.name}".` : `Created artist "${saved.name}".`,
      );
    } catch (err) {
      setSubmitError(normalizeAxiosError(err).message);
    } finally {
      setIsSaving(false);
    }
  };

  const changeCoverLabel = isVi ? 'Đổi ảnh đại diện' : 'Upload cover';
  const editButtonLabel = selectedArtist
    ? isVi
      ? 'Chỉnh sửa hồ sơ nghệ sĩ'
      : 'Edit artist profile'
    : isVi
      ? 'Tạo hồ sơ nghệ sĩ'
      : 'Create artist profile';
  const saveLabel = isVi ? 'Lưu' : 'Save';
  const displayFallbackName = selectedArtist?.name || user?.displayName || 'Melofy';
  const modalFallbackName = name.trim() || user?.displayName || 'Melofy';

  return (
    <section
      aria-labelledby="studio-artist-heading"
      className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="studio-artist-heading" className="text-lg font-semibold">
            {isVi ? 'Hồ sơ Nghệ sĩ' : 'Artist Profile'}
          </h2>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            {isVi
              ? 'Xem danh tính Nghệ sĩ công khai và ảnh đại diện của bạn.'
              : 'View your public Artist identity and profile avatar.'}
          </p>
        </div>

        <TooltipIconButton
          variant="secondary"
          size="md"
          tooltipAlign="right"
          label={editButtonLabel}
          tooltip={editButtonLabel}
          onClick={openEditModal}
          icon={<Pencil className="h-4 w-4" aria-hidden="true" />}
        />
      </div>

      <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-center">
        <div className="shrink-0">
          {savedCover && !viewAvatarFailed ? (
            <img
              src={savedCover}
              alt={selectedArtist?.name || user?.displayName || 'Artist avatar'}
              referrerPolicy="no-referrer"
              className="h-24 w-24 rounded-full border-2 border-[var(--melofy-border)] object-cover sm:h-28 sm:w-28"
              onError={() => setViewAvatarFailed(true)}
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-24 w-24 items-center justify-center rounded-full border-2 border-[var(--melofy-border)] bg-[var(--melofy-accent-soft)] text-2xl font-semibold text-[var(--melofy-accent)] sm:h-28 sm:w-28"
            >
              {getInitials(displayFallbackName)}
            </div>
          )}
        </div>

        <div className="min-w-0 flex-1 space-y-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--melofy-muted)]">
              {isVi ? 'Tên nghệ sĩ' : 'Artist name'}
            </p>
            <p className="mt-0.5 text-lg font-semibold text-[var(--melofy-text)]">
              {selectedArtist?.name ||
                (isVi ? 'Chưa thiết lập tên nghệ sĩ' : 'No artist name set yet')}
            </p>
          </div>

          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[var(--melofy-muted)]">
              {isVi ? 'Tiểu sử nghệ sĩ' : 'Artist bio'}
            </p>
            <p className="mt-0.5 whitespace-pre-line text-sm text-[var(--melofy-muted)]">
              {selectedArtist?.bio?.trim()
                ? selectedArtist.bio
                : isVi
                  ? 'Chưa có tiểu sử nghệ sĩ.'
                  : 'No artist bio added yet.'}
            </p>
          </div>
        </div>
      </div>

      <Modal
        open={isEditModalOpen}
        onClose={closeEditModal}
        title={editButtonLabel}
        description={
          isVi
            ? 'Cập nhật tên nghệ sĩ, tiểu sử và ảnh đại diện công khai.'
            : 'Update your public artist name, bio, and profile avatar.'
        }
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={closeEditModal} disabled={isSaving}>
              {isVi ? 'Hủy' : 'Cancel'}
            </Button>
            <Button type="submit" form="creator-artist-profile-form" isLoading={isSaving}>
              {saveLabel}
            </Button>
          </>
        }
      >
        <form
          id="creator-artist-profile-form"
          onSubmit={(e) => void handleSubmit(e)}
          noValidate
          className="space-y-4"
        >
          {submitError ? (
            <p
              role="alert"
              className="rounded-[var(--melofy-radius-sm)] border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400"
            >
              {submitError}
            </p>
          ) : null}

          <div className="flex flex-col items-center gap-2 pt-1">
            <div className="relative inline-block shrink-0">
              {modalCover && !editAvatarFailed ? (
                <img
                  src={modalCover}
                  alt={name || user?.displayName || 'Artist avatar preview'}
                  referrerPolicy="no-referrer"
                  className="h-28 w-28 rounded-full border-2 border-[var(--melofy-border)] object-cover"
                  onError={() => setEditAvatarFailed(true)}
                />
              ) : (
                <div
                  aria-hidden="true"
                  className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-[var(--melofy-border)] bg-[var(--melofy-accent-soft)] text-3xl font-semibold text-[var(--melofy-accent)]"
                >
                  {getInitials(modalFallbackName)}
                </div>
              )}

              <input
                ref={fileInputRef}
                id="artist-cover-input"
                type="file"
                aria-label={isVi ? 'Chọn ảnh nghệ sĩ' : 'Choose artist avatar'}
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleCoverChange}
                disabled={isSaving}
                className="sr-only"
              />
              <button
                type="button"
                disabled={isSaving}
                aria-label={changeCoverLabel}
                onClick={() => fileInputRef.current?.click()}
                className="group absolute bottom-0 right-0 z-10 inline-flex h-10 w-10 items-center justify-center rounded-full border-2 border-[var(--melofy-surface)] bg-[var(--melofy-bg-elevated)] text-[var(--melofy-text)] shadow-md transition-colors duration-150 hover:border-[var(--melofy-accent)]/70 hover:bg-[var(--melofy-accent-soft)] hover:text-[var(--melofy-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span
                  aria-hidden="true"
                  className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 scale-95 whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--melofy-text)] opacity-0 shadow-md transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
                >
                  {changeCoverLabel}
                </span>
              </button>
            </div>

            {coverError ? (
              <p role="alert" className="text-center text-xs text-red-600 dark:text-red-400">
                {coverError}
              </p>
            ) : null}
          </div>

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
        </form>
      </Modal>
    </section>
  );
}
