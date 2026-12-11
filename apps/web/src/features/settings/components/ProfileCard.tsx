import { MELOFY_LIMITS, type AuthMeDto, type UserRole } from '@melofy/shared';
import { Camera, CheckCircle2, Shield, UserCheck } from 'lucide-react';
import { useEffect, useRef, useState, type ChangeEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, notify, type BadgeTone } from '../../../shared/components/index.js';
import { normalizeAxiosError } from '../../../shared/services/index.js';
import { uploadMyAvatar } from '../services/settingsApi.js';

export interface ProfileCardProps {
  user: AuthMeDto;
  onAvatarUpdated?: () => Promise<unknown> | void;
}

const IMAGE_EXTENSION_RE = /\.(jpg|jpeg|png|webp)$/i;

const ROLE_LABELS: Record<UserRole, { label: string; tone: BadgeTone }> = {
  USER: { label: 'USER', tone: 'neutral' },
  CREATOR: { label: 'CREATOR', tone: 'demo' },
  ADMIN: { label: 'ADMIN', tone: 'accent' },
};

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

function validateAvatarFile(file: File): string | null {
  const hasValidExt = IMAGE_EXTENSION_RE.test(file.name);
  const normalizedType = file.type.toLowerCase();
  const allowedMimes = new Set<string>(MELOFY_LIMITS.ALLOWED_IMAGE_MIME_TYPES);
  const hasValidMime = normalizedType === '' ? hasValidExt : allowedMimes.has(normalizedType);

  if (!hasValidExt || !hasValidMime) {
    return 'Unsupported image format. Only JPG, PNG, and WEBP are accepted.';
  }
  if (file.size <= 0) {
    return 'Avatar image file cannot be empty.';
  }
  if (file.size > MELOFY_LIMITS.MAX_COVER_SIZE_BYTES) {
    return `Avatar image exceeds the ${Math.round(MELOFY_LIMITS.MAX_COVER_SIZE_BYTES / (1024 * 1024))} MB limit.`;
  }
  return null;
}

export function ProfileCard({ user, onAvatarUpdated }: ProfileCardProps) {
  const { t, i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [isUploadingAvatar, setIsUploadingAvatar] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setAvatarFailed(false);
  }, [user.avatarUrl]);

  const roleMeta = ROLE_LABELS[user.role];
  const googleConnected = Boolean(user.connected?.google);
  const changeAvatarLabel = isVi ? 'Đổi ảnh đại diện' : 'Change avatar';

  const handleFileChange = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const validationError = validateAvatarFile(file);
    if (validationError) {
      setAvatarError(validationError);
      return;
    }

    setAvatarError(null);
    setIsUploadingAvatar(true);
    try {
      await uploadMyAvatar(file);
      await onAvatarUpdated?.();
      notify.success(isVi ? 'Đã cập nhật ảnh đại diện hồ sơ cá nhân.' : 'Profile avatar updated.');
    } catch (err) {
      const msg = normalizeAxiosError(err).message;
      setAvatarError(msg);
      notify.error(msg);
    } finally {
      setIsUploadingAvatar(false);
    }
  };

  return (
    <section
      aria-labelledby="settings-profile-heading"
      className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <h2 id="settings-profile-heading" className="sr-only">
        {t('settings.profileTitle')}
      </h2>

      <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-4 sm:gap-5">
          {user.avatarUrl && !avatarFailed ? (
            <img
              src={user.avatarUrl}
              alt={user.displayName}
              referrerPolicy="no-referrer"
              className="h-24 w-24 shrink-0 rounded-full border-2 border-[var(--melofy-border)] object-cover sm:h-28 sm:w-28"
              onError={() => setAvatarFailed(true)}
            />
          ) : (
            <div
              aria-hidden="true"
              className="flex h-24 w-24 shrink-0 items-center justify-center rounded-full border-2 border-[var(--melofy-border)] bg-[var(--melofy-accent-soft)] text-2xl font-semibold text-[var(--melofy-accent)] sm:h-28 sm:w-28"
            >
              {getInitials(user.displayName)}
            </div>
          )}

          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <p className="truncate text-xl font-bold text-[var(--melofy-text)]">
                {user.displayName}
              </p>
              <Badge tone={roleMeta.tone}>
                <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{roleMeta.label}</span>
              </Badge>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--melofy-muted)]">
              {googleConnected ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>{t('settings.googleConnected')}</span>
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[var(--melofy-muted)]">
                  <UserCheck className="h-4 w-4" aria-hidden="true" />
                  <span>{t('settings.demoSession')}</span>
                </span>
              )}
            </div>

            {avatarError ? (
              <p role="alert" className="text-xs text-[var(--melofy-danger)]">
                {avatarError}
              </p>
            ) : null}
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end">
          <input
            ref={fileInputRef}
            type="file"
            aria-label={isVi ? 'Chọn ảnh đại diện' : 'Choose avatar image'}
            accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
            onChange={(event) => void handleFileChange(event)}
            className="sr-only"
          />
          <button
            type="button"
            disabled={isUploadingAvatar}
            aria-label={changeAvatarLabel}
            onClick={() => fileInputRef.current?.click()}
            className="group relative inline-flex h-10 w-10 items-center justify-center rounded-full border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] text-[var(--melofy-muted)] transition-colors duration-150 hover:border-[var(--melofy-accent)]/70 hover:bg-[var(--melofy-accent-soft)] hover:text-[var(--melofy-accent)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Camera className="h-4 w-4" aria-hidden="true" />
            <span
              aria-hidden="true"
              className="pointer-events-none absolute bottom-full right-0 z-20 mb-2 scale-95 whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--melofy-text)] opacity-0 shadow-md transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
            >
              {changeAvatarLabel}
            </span>
          </button>
        </div>
      </div>
    </section>
  );
}
