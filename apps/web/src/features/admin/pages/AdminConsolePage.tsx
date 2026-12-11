import type { TrackDto } from '@melofy/shared';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Badge, Tabs } from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { AlbumModerationTab } from '../components/AlbumModerationTab.js';
import { CreatorRequestsSection } from '../components/CreatorRequestsSection.js';
import { TrackModerationTab } from '../components/TrackModerationTab.js';
import { UsersRolesSection } from '../components/UsersRolesSection.js';
import { useAdminGovernance } from '../hooks/useAdminGovernance.js';

export type AdminTab = 'tracks' | 'albums' | 'creatorRequests' | 'users';

export interface AdminConsolePageProps {
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
  onPlayTrack: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
}

export function AdminConsolePage({
  activeTrackId,
  isPlayerPlaying = false,
  onPlayTrack,
}: AdminConsolePageProps) {
  const { t } = useTranslation();
  const { user } = useAuthSession();
  const [activeTab, setActiveTab] = useState<AdminTab>('tracks');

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
  } = useAdminGovernance();

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-[var(--melofy-accent)]">
            {t('admin.eyebrow')}
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{t('admin.title')}</h1>
          <p className="text-sm text-[var(--melofy-muted)]">{t('admin.subtitle')}</p>
        </div>

        <Badge tone="accent">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>ADMIN</span>
        </Badge>
      </header>

      <Tabs
        ariaLabel="Admin Console sections"
        items={[
          { value: 'tracks', label: t('admin.tabTracks') },
          { value: 'albums', label: t('admin.tabAlbums') },
          { value: 'creatorRequests', label: t('admin.tabCreatorRequests') },
          { value: 'users', label: t('admin.tabUsers') },
        ]}
        value={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === 'tracks' ? (
        <TrackModerationTab
          activeTrackId={activeTrackId}
          isPlayerPlaying={isPlayerPlaying}
          onPlayTrack={onPlayTrack}
        />
      ) : activeTab === 'albums' ? (
        <AlbumModerationTab
          activeTrackId={activeTrackId}
          isPlayerPlaying={isPlayerPlaying}
          onPlayTrack={onPlayTrack}
        />
      ) : activeTab === 'creatorRequests' ? (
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
