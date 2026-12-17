import { CreatorTrackPatchSchema, type TrackDto } from '@melofy/shared';
import { Edit3, Eye, EyeOff, ImagePlus, Music2, Pause, Play, Trash2 } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Badge,
  Button,
  ConfirmDialog,
  EmptyState,
  IconButton,
  Modal,
  TooltipIconButton,
  notify,
} from '../../../shared/components/index.js';
import { normalizeAxiosError } from '../../../shared/services/index.js';
import { formatDuration, formatPlayCount } from '../../../shared/utils/format.js';
import {
  createSafeObjectUrl,
  deleteCreatorTrack,
  revokeSafeObjectUrl,
  updateCreatorTrack,
  validateCoverFile,
} from '../services/creatorApi.js';

export interface TracksTablePanelProps {
  tracks: readonly TrackDto[];
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
  onPlayTrack: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
  onUpdated: (track: TrackDto) => void;
  onDeleted: (trackId: string) => void;
  onGoToUpload: () => void;
}

export function TracksTablePanel({
  tracks,
  activeTrackId,
  isPlayerPlaying = false,
  onPlayTrack,
  onUpdated,
  onDeleted,
  onGoToUpload,
}: TracksTablePanelProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const [editingTrack, setEditingTrack] = useState<TrackDto | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editCoverFile, setEditCoverFile] = useState<File | null>(null);
  const [editCoverPreviewUrl, setEditCoverPreviewUrl] = useState<string | null>(null);
  const [editCoverError, setEditCoverError] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<TrackDto | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    return () => {
      revokeSafeObjectUrl(editCoverPreviewUrl);
    };
  }, [editCoverPreviewUrl]);

  const closeEditModal = () => {
    if (isSaving) return;
    setEditingTrack(null);
    setEditCoverFile(null);
    setEditCoverPreviewUrl((prev) => {
      revokeSafeObjectUrl(prev);
      return null;
    });
    setEditCoverError(null);
    setEditError(null);
  };

  const openEditModal = (track: TrackDto) => {
    setEditingTrack(track);
    setEditTitle(track.title);
    setEditCoverFile(null);
    setEditCoverPreviewUrl((prev) => {
      revokeSafeObjectUrl(prev);
      return null;
    });
    setEditCoverError(null);
    setEditError(null);
  };

  const handleEditCoverChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    event.target.value = '';
    if (!file) {
      setEditCoverFile(null);
      setEditCoverPreviewUrl(null);
      setEditCoverError(null);
      return;
    }

    const validation = validateCoverFile(file);
    if (!validation.valid) {
      setEditCoverFile(null);
      setEditCoverPreviewUrl(null);
      setEditCoverError(validation.error ?? 'Invalid cover image');
      return;
    }

    setEditCoverError(null);
    setEditCoverFile(file);
    setEditCoverPreviewUrl(createSafeObjectUrl(file));
  };

  const handleSaveEdit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!editingTrack) return;

    const parsed = CreatorTrackPatchSchema.safeParse({
      title: editTitle.trim(),
    });

    if (!parsed.success) {
      setEditError(parsed.error.issues[0]?.message ?? 'Invalid track update values.');
      return;
    }
    if (editCoverError) {
      return;
    }

    setEditError(null);
    setIsSaving(true);
    try {
      const updated = await updateCreatorTrack(editingTrack.id, {
        ...parsed.data,
        cover: editCoverFile,
      });
      onUpdated(updated);
      notify.success(`Updated track "${updated.title}".`);
      setEditingTrack(null);
      setEditCoverFile(null);
      setEditCoverPreviewUrl((prev) => {
        revokeSafeObjectUrl(prev);
        return null;
      });
    } catch (err) {
      setEditError(normalizeAxiosError(err).message);
    } finally {
      setIsSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await deleteCreatorTrack(deleteTarget.id);
      onDeleted(deleteTarget.id);
      notify.success(`Deleted track "${deleteTarget.title}".`);
      setDeleteTarget(null);
    } catch (err) {
      notify.error(normalizeAxiosError(err).message);
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <section
      aria-labelledby="studio-tracks-heading"
      className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="studio-tracks-heading" className="text-lg font-semibold">
            {isVi ? 'Bài hát của tôi' : 'My Tracks'}
          </h2>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            {isVi
              ? 'Theo dõi lượt nghe thực, trạng thái kiểm duyệt, thông tin bài hát và nghe thử âm thanh.'
              : 'Track real play counts, moderation visibility status, metadata, and audio playback.'}
          </p>
        </div>
        <Button size="sm" onClick={onGoToUpload}>
          {isVi ? 'Tải lên bài hát' : 'Upload track'}
        </Button>
      </div>

      {tracks.length === 0 ? (
        <div className="mt-5">
          <EmptyState
            icon={<Music2 className="h-8 w-8" />}
            title={isVi ? 'Chưa có bài hát nào được tải lên' : 'No uploaded tracks yet'}
            description={
              isVi
                ? 'Tải lên tệp .mp3, .ogg hoặc .wav để phát hành trực tiếp lên Melofy.'
                : 'Upload an .mp3, .ogg, or .wav track to publish directly to Melofy.'
            }
            action={
              <Button size="sm" onClick={onGoToUpload}>
                {isVi ? 'Tải lên bài hát đầu tiên' : 'Upload first track'}
              </Button>
            }
          />
        </div>
      ) : (
        <div className="mt-5 space-y-2.5">
          {tracks.map((track) => {
            const isActive = activeTrackId === track.id;
            const isCurrentPlaying = isActive && isPlayerPlaying;
            const isHidden = track.status === 'HIDDEN';

            return (
              <div
                key={track.id}
                data-testid={`creator-track-row-${track.id}`}
                className="flex flex-col gap-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <IconButton
                    label={isCurrentPlaying ? `Pause ${track.title}` : `Play ${track.title}`}
                    icon={
                      isCurrentPlaying ? (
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

                  {track.coverUrl ? (
                    <img
                      src={track.coverUrl}
                      alt={track.title}
                      referrerPolicy="no-referrer"
                      className="h-11 w-11 shrink-0 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] object-cover"
                    />
                  ) : (
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-muted)]">
                      <Music2 className="h-4 w-4" aria-hidden="true" />
                    </div>
                  )}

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
                        <span>
                          {isHidden
                            ? isVi
                              ? 'Bị Admin ẨN'
                              : 'HIDDEN by Admin'
                            : isVi
                              ? 'ĐÃ PHÁT HÀNH'
                              : 'PUBLISHED'}
                        </span>
                      </Badge>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-[var(--melofy-muted)]">
                      {track.albumTitle ? `${track.albumTitle} · ` : ''}
                      {formatDuration(track.durationMs)} ·{' '}
                      <span data-testid={`creator-track-plays-${track.id}`}>
                        {formatPlayCount(track.playCount)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex shrink-0 items-center justify-end gap-2">
                  <TooltipIconButton
                    variant="secondary"
                    size="sm"
                    label={`Edit ${track.title}`}
                    tooltip={isVi ? 'Sửa' : 'Edit'}
                    onClick={() => openEditModal(track)}
                    icon={<Edit3 className="h-4 w-4" aria-hidden="true" />}
                  />
                  <TooltipIconButton
                    variant="danger"
                    size="sm"
                    tooltipAlign="right"
                    label={`Delete ${track.title}`}
                    tooltip={isVi ? 'Xóa' : 'Delete'}
                    onClick={() => setDeleteTarget(track)}
                    icon={<Trash2 className="h-4 w-4" aria-hidden="true" />}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Modal
        open={Boolean(editingTrack)}
        onClose={closeEditModal}
        title={isVi ? 'Chỉnh sửa bài hát' : 'Edit track'}
        description={
          isVi ? 'Cập nhật tên bài hát và ảnh bìa.' : 'Update track title and cover image.'
        }
        footer={
          <>
            <Button variant="secondary" onClick={closeEditModal} disabled={isSaving}>
              {isVi ? 'Hủy' : 'Cancel'}
            </Button>
            <Button type="submit" form="creator-edit-track-form" isLoading={isSaving}>
              {isVi ? 'Lưu bài hát' : 'Save track'}
            </Button>
          </>
        }
      >
        <form
          id="creator-edit-track-form"
          onSubmit={(e) => void handleSaveEdit(e)}
          noValidate
          className="space-y-4"
        >
          {editingTrack?.status === 'HIDDEN' ? (
            <p
              role="status"
              className="rounded-[var(--melofy-radius-sm)] border border-amber-500/35 bg-amber-500/10 p-3 text-xs text-amber-700 dark:text-amber-300"
            >
              {isVi
                ? 'Bài hát này hiện đang bị Admin ẨN theo quy định kiểm duyệt. Lưu thay đổi vẫn giữ nguyên trạng thái ẨN.'
                : 'This track is currently HIDDEN by Admin moderation. Saving changes preserves its HIDDEN status.'}
            </p>
          ) : null}

          {editError ? (
            <p
              role="alert"
              className="rounded-[var(--melofy-radius-sm)] border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400"
            >
              {editError}
            </p>
          ) : null}

          <div>
            <label htmlFor="edit-track-title-input" className="block text-sm font-medium">
              {isVi ? 'Tên bài hát' : 'Track title'}
            </label>
            <input
              id="edit-track-title-input"
              type="text"
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              maxLength={120}
              disabled={isSaving}
              className="mt-1.5 h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
            />
          </div>

          <div className="space-y-2">
            <span className="block text-sm font-medium">
              {isVi ? 'Ảnh bài hát' : 'Track cover image'}{' '}
              <span className="text-xs font-normal text-[var(--melofy-muted)]">
                {isVi ? '(tùy chọn · tối đa 2 MB)' : '(optional · max 2 MB)'}
              </span>
            </span>
            <div className="flex items-center gap-3">
              {(editCoverPreviewUrl ?? editingTrack?.coverUrl) ? (
                <img
                  src={(editCoverPreviewUrl ?? editingTrack?.coverUrl)!}
                  alt={editingTrack?.title ?? 'Track cover preview'}
                  referrerPolicy="no-referrer"
                  className="h-16 w-16 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] object-cover"
                />
              ) : (
                <div className="flex h-16 w-16 items-center justify-center rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] text-[var(--melofy-muted)]">
                  <Music2 className="h-6 w-6" aria-hidden="true" />
                </div>
              )}

              <label
                htmlFor="edit-track-cover-input"
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 py-2 text-xs font-medium hover:border-[var(--melofy-accent)]"
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{isVi ? 'Đổi ảnh bài hát' : 'Choose track cover'}</span>
              </label>
              <input
                id="edit-track-cover-input"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleEditCoverChange}
                disabled={isSaving}
                className="sr-only"
              />
            </div>
            {editCoverError ? (
              <p role="alert" className="text-xs text-red-600 dark:text-red-400">
                {editCoverError}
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
        title={isVi ? 'Xóa bài hát' : 'Delete track'}
        description={
          isVi
            ? `Xóa vĩnh viễn "${deleteTarget?.title ?? ''}" và tệp âm thanh đã lưu? Hành động này không thể hoàn tác.`
            : `Permanently delete "${deleteTarget?.title ?? ''}" and its stored audio file? This cannot be undone.`
        }
        confirmLabel={isVi ? 'Xóa bài hát' : 'Delete track'}
        isConfirming={isDeleting}
      />
    </section>
  );
}
