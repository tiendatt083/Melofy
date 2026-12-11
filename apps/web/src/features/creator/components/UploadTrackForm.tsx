import { MELOFY_LIMITS, type AlbumDto, type TrackDto } from '@melofy/shared';
import { CheckCircle2, FileAudio, ImagePlus, Upload } from 'lucide-react';
import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Button, EmptyState, notify } from '../../../shared/components/index.js';
import { normalizeAxiosError } from '../../../shared/services/index.js';
import { formatDuration } from '../../../shared/utils/format.js';
import {
  createSafeObjectUrl,
  probeAudioDurationMs,
  revokeSafeObjectUrl,
  uploadCreatorTrack,
  validateAudioFile,
  validateCoverFile,
} from '../services/creatorApi.js';

export interface UploadTrackFormProps {
  albums: readonly AlbumDto[];
  onUploaded: (track: TrackDto) => void;
  onGoToAlbums: () => void;
}

export function UploadTrackForm({ albums, onUploaded, onGoToAlbums }: UploadTrackFormProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const [title, setTitle] = useState('');
  const [albumId, setAlbumId] = useState(albums[0]?.id ?? '');
  const [trackNumberInput, setTrackNumberInput] = useState('');
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioPreviewUrl, setAudioPreviewUrl] = useState<string | null>(null);
  const [detectedDurationMs, setDetectedDurationMs] = useState<number | null>(null);
  const [coverFile, setCoverFile] = useState<File | null>(null);
  const [coverPreviewUrl, setCoverPreviewUrl] = useState<string | null>(null);

  const [audioError, setAudioError] = useState<string | null>(null);
  const [coverError, setCoverError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadPercent, setUploadPercent] = useState(0);
  const [publishedTrack, setPublishedTrack] = useState<TrackDto | null>(null);

  useEffect(() => {
    if (albums.length > 0 && !albums.some((album) => album.id === albumId)) {
      setAlbumId(albums[0]?.id ?? '');
    }
  }, [albumId, albums]);

  useEffect(() => {
    return () => {
      revokeSafeObjectUrl(audioPreviewUrl);
    };
  }, [audioPreviewUrl]);

  useEffect(() => {
    return () => {
      revokeSafeObjectUrl(coverPreviewUrl);
    };
  }, [coverPreviewUrl]);

  const handleAudioChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null;
    setPublishedTrack(null);

    if (!file) {
      setAudioFile(null);
      setAudioPreviewUrl(null);
      setDetectedDurationMs(null);
      setAudioError(null);
      return;
    }

    const validation = validateAudioFile(file);
    if (!validation.valid) {
      setAudioFile(null);
      setAudioPreviewUrl(null);
      setDetectedDurationMs(null);
      setAudioError(validation.error ?? 'Invalid audio file');
      return;
    }

    setAudioError(null);
    setAudioFile(file);

    if (!title.trim()) {
      const strippedName = file.name
        .replace(/\.[^.]+$/, '')
        .replace(/[-_]+/g, ' ')
        .trim();
      if (strippedName) {
        setTitle(strippedName.slice(0, 120));
      }
    }

    setAudioPreviewUrl(createSafeObjectUrl(file));

    const durationMs = await probeAudioDurationMs(file);
    setDetectedDurationMs(durationMs);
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
    setPublishedTrack(null);

    const trimmedTitle = title.trim();
    if (!trimmedTitle || trimmedTitle.length > 120) {
      setFormError('Track title must be between 1 and 120 characters.');
      return;
    }
    if (!albumId) {
      setFormError('Please select a target album.');
      return;
    }

    const audioCheck = validateAudioFile(audioFile);
    if (!audioCheck.valid || !audioFile) {
      setAudioError(audioCheck.error ?? 'Please select a valid audio file.');
      return;
    }
    if (coverError) {
      return;
    }

    let trackNumber: number | undefined;
    if (trackNumberInput.trim().length > 0) {
      const parsedNum = Number(trackNumberInput.trim());
      if (!Number.isInteger(parsedNum) || parsedNum <= 0) {
        setFormError('Track number must be a positive whole number.');
        return;
      }
      trackNumber = parsedNum;
    }

    setFormError(null);
    setIsUploading(true);
    setUploadPercent(10);

    try {
      const created = await uploadCreatorTrack({
        title: trimmedTitle,
        albumId,
        audio: audioFile,
        cover: coverFile,
        trackNumber,
        durationMs: detectedDurationMs,
        onProgress: (pct) => setUploadPercent(Math.max(10, pct)),
      });
      setUploadPercent(100);
      onUploaded(created);
      setPublishedTrack(created);
      setTitle('');
      setTrackNumberInput('');
      setAudioFile(null);
      setAudioPreviewUrl(null);
      setDetectedDurationMs(null);
      setCoverFile(null);
      setCoverPreviewUrl(null);
      notify.success(`"${created.title}" published live immediately.`);
    } catch (err) {
      setFormError(normalizeAxiosError(err).message);
    } finally {
      setIsUploading(false);
    }
  };

  if (albums.length === 0) {
    return (
      <section
        aria-labelledby="studio-upload-heading"
        className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
      >
        <h2 id="studio-upload-heading" className="text-lg font-semibold">
          {isVi ? 'Tải lên bài hát' : 'Upload Track'}
        </h2>
        <div className="mt-5">
          <EmptyState
            icon={<FileAudio className="h-8 w-8" />}
            title={isVi ? 'Hãy tạo một album trước' : 'Create an album first'}
            description={
              isVi
                ? 'Mỗi bài hát tải lên đều phải thuộc về một album của bạn.'
                : 'Every uploaded audio track belongs to one of your albums.'
            }
            action={
              <Button size="sm" onClick={onGoToAlbums}>
                {isVi ? 'Đi tới Album' : 'Go to Albums'}
              </Button>
            }
          />
        </div>
      </section>
    );
  }

  return (
    <section
      aria-labelledby="studio-upload-heading"
      className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div>
        <h2 id="studio-upload-heading" className="text-lg font-semibold">
          {isVi ? 'Tải lên bài hát' : 'Upload Track'}
        </h2>
        <p className="mt-1 text-sm text-[var(--melofy-muted)]">
          {isVi ? (
            <>
              Tải lên tệp âm thanh gốc hoặc miễn phí bản quyền `.mp3`, `.ogg`, `.wav` (tối đa{' '}
              {Math.round(MELOFY_LIMITS.MAX_AUDIO_SIZE_BYTES / (1024 * 1024))} MB). Bài hát đã tải
              sẽ phát hành công khai ngay lập tức.
            </>
          ) : (
            <>
              Upload royalty-free or original `.mp3`, `.ogg`, or `.wav` audio (max{' '}
              {Math.round(MELOFY_LIMITS.MAX_AUDIO_SIZE_BYTES / (1024 * 1024))} MB). Published tracks
              go live immediately.
            </>
          )}
        </p>
      </div>

      {publishedTrack ? (
        <div
          role="status"
          className="mt-4 flex items-start gap-2.5 rounded-[var(--melofy-radius-sm)] border border-emerald-500/40 bg-emerald-500/10 p-3.5 text-sm text-emerald-700 dark:text-emerald-300"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <div>
            <p className="font-semibold">
              {isVi ? 'Bài hát đã được phát hành ngay lập tức' : 'Track published live immediately'}
            </p>
            <p className="mt-0.5 text-xs opacity-90">
              {isVi ? (
                <>
                  &ldquo;{publishedTrack.title}&rdquo; hiện ở trạng thái {publishedTrack.status}{' '}
                  trong album {publishedTrack.albumTitle}.
                </>
              ) : (
                <>
                  &ldquo;{publishedTrack.title}&rdquo; is now {publishedTrack.status} in{' '}
                  {publishedTrack.albumTitle}.
                </>
              )}
            </p>
          </div>
        </div>
      ) : null}

      <form onSubmit={(e) => void handleSubmit(e)} noValidate className="mt-5 space-y-5">
        {formError ? (
          <p
            role="alert"
            className="rounded-[var(--melofy-radius-sm)] border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400"
          >
            {formError}
          </p>
        ) : null}

        <div className="rounded-[var(--melofy-radius-md)] border border-dashed border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <label htmlFor="track-audio-input" className="block text-sm font-medium">
                {isVi ? 'Tệp âm thanh (.mp3, .ogg, .wav)' : 'Audio file (.mp3, .ogg, .wav)'}
              </label>
              <p className="text-xs text-[var(--melofy-muted)]">
                {audioFile
                  ? `${audioFile.name} (${(audioFile.size / (1024 * 1024)).toFixed(2)} MB)${
                      detectedDurationMs
                        ? ` · ${isVi ? 'Thời lượng' : 'Duration'} ${formatDuration(detectedDurationMs)}`
                        : ''
                    }`
                  : isVi
                    ? 'Tối đa 15 MB · Thời lượng được nhận diện tự động từ tệp âm thanh.'
                    : 'Up to 15 MB · Duration is detected automatically from audio metadata.'}
              </p>
            </div>

            <label
              htmlFor="track-audio-input"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-3 py-2 text-xs font-medium hover:border-[var(--melofy-accent)]"
            >
              <FileAudio className="h-4 w-4" aria-hidden="true" />
              <span>
                {audioFile
                  ? isVi
                    ? 'Đổi tệp âm thanh'
                    : 'Replace audio'
                  : isVi
                    ? 'Chọn tệp âm thanh'
                    : 'Select audio file'}
              </span>
            </label>
            <input
              id="track-audio-input"
              type="file"
              accept=".mp3,.ogg,.wav,audio/mpeg,audio/mp3,audio/ogg,audio/wav,audio/x-wav"
              onChange={(e) => void handleAudioChange(e)}
              disabled={isUploading}
              className="sr-only"
            />
          </div>

          {audioError ? (
            <p role="alert" className="mt-2 text-xs text-red-600 dark:text-red-400">
              {audioError}
            </p>
          ) : null}

          {audioPreviewUrl ? (
            <div className="mt-3">
              <audio
                controls
                preload="metadata"
                src={audioPreviewUrl}
                aria-label="Audio preview before upload"
                className="w-full"
              />
            </div>
          ) : null}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="track-title-input" className="block text-sm font-medium">
              {isVi ? 'Tên bài hát' : 'Track title'}
            </label>
            <input
              id="track-title-input"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={120}
              placeholder={isVi ? 'VD: Velvet Midnight' : 'e.g. Velvet Midnight'}
              disabled={isUploading}
              className="mt-1.5 h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] placeholder:text-[var(--melofy-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
            />
          </div>

          <div>
            <label htmlFor="track-album-select" className="block text-sm font-medium">
              {isVi ? 'Album đích' : 'Target album'}
            </label>
            <select
              id="track-album-select"
              value={albumId}
              onChange={(e) => setAlbumId(e.target.value)}
              disabled={isUploading}
              className="mt-1.5 h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
            >
              {albums.map((album) => (
                <option key={album.id} value={album.id}>
                  {album.title}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="track-number-input" className="block text-sm font-medium">
              {isVi ? 'Số thứ tự bài hát' : 'Track number'}{' '}
              <span className="text-xs font-normal text-[var(--melofy-muted)]">
                {isVi ? '(tùy chọn)' : '(optional)'}
              </span>
            </label>
            <input
              id="track-number-input"
              type="number"
              min={1}
              step={1}
              value={trackNumberInput}
              onChange={(e) => setTrackNumberInput(e.target.value)}
              placeholder={isVi ? 'Tự động (số tiếp theo)' : 'Auto (next available)'}
              disabled={isUploading}
              className="mt-1.5 h-10 w-full rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-sm text-[var(--melofy-text)] placeholder:text-[var(--melofy-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
            />
          </div>

          <div>
            <span className="block text-sm font-medium">
              {isVi ? 'Ảnh bìa bài hát' : 'Track cover'}{' '}
              <span className="text-xs font-normal text-[var(--melofy-muted)]">
                {isVi ? '(tùy chọn, tối đa 2 MB)' : '(optional, max 2 MB)'}
              </span>
            </span>
            <div className="mt-1.5 flex items-center gap-3">
              {coverPreviewUrl ? (
                <img
                  src={coverPreviewUrl}
                  alt="Track cover preview"
                  className="h-10 w-10 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] object-cover"
                />
              ) : null}
              <label
                htmlFor="track-cover-input"
                className="inline-flex h-10 cursor-pointer items-center gap-1.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-3 text-xs font-medium hover:border-[var(--melofy-accent)]"
              >
                <ImagePlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>
                  {coverFile ? coverFile.name : isVi ? 'Chọn ảnh bìa' : 'Choose cover image'}
                </span>
              </label>
              <input
                id="track-cover-input"
                type="file"
                accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
                onChange={handleCoverChange}
                disabled={isUploading}
                className="sr-only"
              />
            </div>
            {coverError ? (
              <p role="alert" className="mt-1 text-xs text-red-600 dark:text-red-400">
                {coverError}
              </p>
            ) : null}
          </div>
        </div>

        {isUploading ? (
          <div className="space-y-1.5" role="status" aria-live="polite">
            <div className="flex items-center justify-between text-xs text-[var(--melofy-muted)]">
              <span>
                {isVi
                  ? 'Đang tải lên và phát hành bài hát...'
                  : 'Uploading and publishing track...'}
              </span>
              <span>{uploadPercent}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--melofy-bg-elevated)]">
              <div
                className="h-full bg-[var(--melofy-accent)] transition-all duration-150"
                style={{ width: `${uploadPercent}%` }}
              />
            </div>
          </div>
        ) : null}

        <div className="flex justify-end">
          <Button
            type="submit"
            leftIcon={<Upload className="h-4 w-4" aria-hidden="true" />}
            isLoading={isUploading}
          >
            {isVi ? 'Tải lên & Phát hành bài hát' : 'Upload & Publish Track'}
          </Button>
        </div>
      </form>
    </section>
  );
}
