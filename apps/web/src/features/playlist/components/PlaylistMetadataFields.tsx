import { MELOFY_LIMITS } from '@melofy/shared';
import { AlertCircle } from 'lucide-react';
import { useId, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Input } from '../../../shared/components/index.js';
import type { ApiClientError } from '../../../shared/services/index.js';
import { cn } from '../../../shared/utils/cn.js';

export interface PlaylistMetadataFieldErrors {
  name?: string;
  description?: string;
}

export function validatePlaylistMetadataInput(
  rawName: string,
  rawDescription: string,
):
  | {
      ok: true;
      data: { name: string; description: string | null };
    }
  | {
      ok: false;
      errors: PlaylistMetadataFieldErrors;
    } {
  const trimmedName = rawName.trim();
  const trimmedDescription = rawDescription.trim();
  const errors: PlaylistMetadataFieldErrors = {};

  if (trimmedName.length < MELOFY_LIMITS.PLAYLIST_NAME_MIN) {
    errors.name = 'Playlist name is required.';
  } else if (trimmedName.length > MELOFY_LIMITS.PLAYLIST_NAME_MAX) {
    errors.name = `Playlist name must be ${MELOFY_LIMITS.PLAYLIST_NAME_MAX} characters or fewer.`;
  }

  if (trimmedDescription.length > MELOFY_LIMITS.PLAYLIST_DESCRIPTION_MAX) {
    errors.description = `Description must be ${MELOFY_LIMITS.PLAYLIST_DESCRIPTION_MAX} characters or fewer.`;
  }

  if (errors.name || errors.description) {
    return { ok: false, errors };
  }

  return {
    ok: true,
    data: {
      name: trimmedName,
      description: trimmedDescription.length > 0 ? trimmedDescription : null,
    },
  };
}

export function extractPlaylistValidationErrors(apiError: ApiClientError): {
  fieldErrors: PlaylistMetadataFieldErrors;
  message: string;
} {
  const fieldErrors: PlaylistMetadataFieldErrors = {};
  for (const detail of apiError.details ?? []) {
    if (detail.path === 'name' && !fieldErrors.name) {
      fieldErrors.name = detail.message;
    } else if (detail.path === 'description' && !fieldErrors.description) {
      fieldErrors.description = detail.message;
    }
  }
  return {
    fieldErrors,
    message: apiError.message,
  };
}

export interface PlaylistMetadataFieldsProps {
  name: string;
  description: string;
  fieldErrors: PlaylistMetadataFieldErrors;
  submitError: string | null;
  submitErrorAction?: ReactNode;
  disabled?: boolean;
  onNameChange: (value: string) => void;
  onDescriptionChange: (value: string) => void;
}

export function PlaylistMetadataFields({
  name,
  description,
  fieldErrors,
  submitError,
  submitErrorAction,
  disabled = false,
  onNameChange,
  onDescriptionChange,
}: PlaylistMetadataFieldsProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const descriptionId = useId();
  const descriptionHintId = `${descriptionId}-hint`;
  const descriptionErrorId = `${descriptionId}-error`;
  const trimmedDescriptionLength = description.trim().length;

  return (
    <>
      {submitError && (
        <div
          role="alert"
          className="space-y-2.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-danger)]/50 bg-[var(--melofy-danger-soft)] px-3.5 py-2.5 text-sm text-[var(--melofy-danger)]"
        >
          <div className="flex items-start gap-2">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <span>{submitError}</span>
          </div>
          {submitErrorAction && <div>{submitErrorAction}</div>}
        </div>
      )}

      <Input
        label={isVi ? 'Tên danh sách phát' : 'Playlist name'}
        name="name"
        value={name}
        onChange={(event) => onNameChange(event.target.value)}
        placeholder={isVi ? 'VD: Tập trung ban đêm' : 'e.g. Late Night Focus'}
        maxLength={MELOFY_LIMITS.PLAYLIST_NAME_MAX}
        required
        disabled={disabled}
        error={fieldErrors.name}
        hint={`${isVi ? 'Bắt buộc' : 'Required'} · ${name.trim().length}/${MELOFY_LIMITS.PLAYLIST_NAME_MAX} ${isVi ? 'ký tự' : 'characters'}`}
      />

      <div className="flex flex-col gap-1.5">
        <label htmlFor={descriptionId} className="text-sm font-medium text-[var(--melofy-text)]">
          {isVi ? 'Mô tả' : 'Description'}
        </label>
        <textarea
          id={descriptionId}
          name="description"
          rows={3}
          value={description}
          onChange={(event) => onDescriptionChange(event.target.value)}
          disabled={disabled}
          placeholder={
            isVi
              ? 'Ghi chú tùy chọn về tâm trạng, nhịp độ hoặc dịp nghe'
              : 'Optional notes on mood, tempo, or occasion'
          }
          aria-invalid={fieldErrors.description ? true : undefined}
          aria-describedby={
            [fieldErrors.description ? descriptionErrorId : undefined, descriptionHintId]
              .filter(Boolean)
              .join(' ') || undefined
          }
          className={cn(
            'w-full resize-none rounded-[var(--melofy-radius-sm)] border bg-[var(--melofy-surface)] px-3.5 py-2 text-sm text-[var(--melofy-text)]',
            'placeholder:text-[var(--melofy-muted)] transition-colors duration-150',
            'disabled:cursor-not-allowed disabled:opacity-50',
            fieldErrors.description
              ? 'border-[var(--melofy-danger)]'
              : 'border-[var(--melofy-border)] focus:border-[var(--melofy-accent)]',
          )}
        />
        {fieldErrors.description && (
          <p
            id={descriptionErrorId}
            role="alert"
            className="flex items-center gap-1.5 text-xs text-[var(--melofy-danger)]"
          >
            <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>{fieldErrors.description}</span>
          </p>
        )}
        {!fieldErrors.description && (
          <p id={descriptionHintId} className="text-xs text-[var(--melofy-muted)]">
            {isVi ? 'Tùy chọn' : 'Optional'} · {trimmedDescriptionLength}/
            {MELOFY_LIMITS.PLAYLIST_DESCRIPTION_MAX} {isVi ? 'ký tự' : 'characters'}
          </p>
        )}
      </div>
    </>
  );
}
