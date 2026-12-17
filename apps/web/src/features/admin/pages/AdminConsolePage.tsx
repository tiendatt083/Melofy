import type { TrackDto } from '@melofy/shared';
import { ShieldCheck } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { AlbumModerationTab } from '../components/AlbumModerationTab.js';
import { CreatorRequestsSection } from '../components/CreatorRequestsSection.js';
import { TrackModerationTab } from '../components/TrackModerationTab.js';
import { UsersRolesSection } from '../components/UsersRolesSection.js';
import { useAdminGovernance } from '../hooks/useAdminGovernance.js';

export type AdminSection = 'tracks' | 'albums' | 'creatorRequests' | 'users';
export type AdminTab = AdminSection;

export interface AdminConsolePageProps {
  section?: AdminSection;
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
  onPlayTrack: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
}

export function AdminConsolePage({
  section = 'tracks',
  activeTrackId,
  isPlayerPlaying = false,
  onPlayTrack,
}: AdminConsolePageProps) {
  const { t } = useTranslation();
  const { user } = useAuthSession();

  const {
    requestStatus,
    setRequestStatus,
    requests,
    users,
    isLoadingRequests,
    isLoadingUsers,
    requestsError,
    usersError,
    pendingRequestIds,
    pendingUserIds,
    refetchAll,
    reviewRequest,
    changeUserRole,
  } = useAdminGovernance({
    loadRequests: section === 'creatorRequests',
    loadUsers: section === 'users',
  });

  const sectionHeader: Record<AdminSection, { title: string; subtitle?: string }> = {
    tracks: {
      title: t('admin.moderationTitle'),
    },
    albums: {
      title: t('admin.albumsTitle'),
      subtitle: t('admin.albumsDesc'),
    },
    creatorRequests: {
      title: t('admin.requestsTitle'),
      subtitle: t('admin.requestsDesc'),
    },
    users: {
      title: t('admin.usersTitle'),
      subtitle: t('admin.usersDesc'),
    },
  };

  const currentHeader = sectionHeader[section];

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--melofy-accent)]">
            {t('admin.eyebrow')}
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{currentHeader.title}</h1>
          {currentHeader.subtitle ? (
            <p className="text-sm text-[var(--melofy-muted)]">{currentHeader.subtitle}</p>
          ) : null}
        </div>

        <Badge tone="accent">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>ADMIN</span>
        </Badge>
      </header>

      {section === 'tracks' ? (
        <TrackModerationTab
          activeTrackId={activeTrackId}
          isPlayerPlaying={isPlayerPlaying}
          onPlayTrack={onPlayTrack}
        />
      ) : section === 'albums' ? (
        <AlbumModerationTab
          activeTrackId={activeTrackId}
          isPlayerPlaying={isPlayerPlaying}
          onPlayTrack={onPlayTrack}
        />
      ) : section === 'creatorRequests' ? (
        <CreatorRequestsSection
          statusFilter={requestStatus}
          onStatusFilterChange={setRequestStatus}
          requests={requests}
          isLoading={isLoadingRequests}
          error={requestsError}
          pendingRequestIds={pendingRequestIds}
          onRetry={refetchAll}
          onReview={reviewRequest}
        />
      ) : (
        <UsersRolesSection
          currentAdminId={user?.id ?? null}
          users={users}
          isLoading={isLoadingUsers}
          error={usersError}
          pendingUserIds={pendingUserIds}
          onRetry={refetchAll}
          onChangeRole={changeUserRole}
        />
      )}
    </div>
  );
}
