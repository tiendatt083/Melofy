import type { AuthMeDto, UserRole } from '@melofy/shared';
import { CheckCircle2, Shield, UserCheck } from 'lucide-react';
import { useState } from 'react';
import { Badge, type BadgeTone } from '../../../shared/components/index.js';

export interface ProfileCardProps {
  user: AuthMeDto;
}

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

export function ProfileCard({ user }: ProfileCardProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);
  const roleMeta = ROLE_LABELS[user.role];
  const googleConnected = Boolean(user.connected?.google);

  return (
    <section
      aria-labelledby="settings-profile-heading"
      className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="settings-profile-heading" className="text-base font-semibold">
            Profile
          </h2>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            Your Melofy identity, role permissions, and sign-in provider.
          </p>
        </div>
        <Badge tone={roleMeta.tone}>
          <Shield className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{roleMeta.label}</span>
        </Badge>
      </div>

      <div className="mt-5 flex flex-col gap-4 sm:flex-row sm:items-center">
        {user.avatarUrl && !avatarFailed ? (
          <img
            src={user.avatarUrl}
            alt={user.displayName}
            className="h-16 w-16 shrink-0 rounded-full border border-[var(--melofy-border)] object-cover"
            onError={() => setAvatarFailed(true)}
          />
        ) : (
          <div
            aria-hidden="true"
            className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full border border-[var(--melofy-border)] bg-[var(--melofy-accent-soft)] text-lg font-semibold text-[var(--melofy-accent)]"
          >
            {getInitials(user.displayName)}
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <p className="truncate text-lg font-semibold text-[var(--melofy-text)]">
              {user.displayName}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-sm text-[var(--melofy-muted)]">
            {googleConnected ? (
              <span className="inline-flex items-center gap-1.5 text-emerald-600 dark:text-emerald-400">
                <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                <span>Google account connected</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[var(--melofy-muted)]">
                <UserCheck className="h-4 w-4" aria-hidden="true" />
                <span>Dev demo session</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
