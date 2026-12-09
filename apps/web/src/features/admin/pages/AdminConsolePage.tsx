import type { TrackDto } from '@melofy/shared';
import { ShieldCheck } from 'lucide-react';
import { useState } from 'react';
import { Badge, Tabs, type TabOption } from '../../../shared/components/index.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { CreatorRequestsSection } from '../components/CreatorRequestsSection.js';
import { TrackModerationTab } from '../components/TrackModerationTab.js';
import { UsersRolesSection } from '../components/UsersRolesSection.js';
import { useAdminGovernance } from '../hooks/useAdminGovernance.js';

export type AdminTab = 'tracks' | 'governance';

export interface AdminConsolePageProps {
  activeTrackId?: string | null;
  isPlayerPlaying?: boolean;
  onPlayTrack: (track: TrackDto, queueContext?: readonly TrackDto[]) => void;
}

const ADMIN_TABS: readonly TabOption<AdminTab>[] = [
  { value: 'tracks', label: 'Track Moderation' },
  { value: 'governance', label: 'Creator Requests & Users' },
];

export function AdminConsolePage({
  activeTrackId,
  isPlayerPlaying = false,
  onPlayTrack,
}: AdminConsolePageProps) {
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
            Administration
          </p>
          <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">Admin Console</h1>
          <p className="text-sm text-[var(--melofy-muted)]">
            Moderate catalog tracks, approve Creator applications, and govern user RBAC roles.
          </p>
        </div>

        <Badge tone="accent">
          <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
          <span>ADMIN</span>
        </Badge>
      </header>

      <Tabs
        ariaLabel="Admin Console sections"
        items={ADMIN_TABS}
        value={activeTab}
        onChange={setActiveTab}
      />

      {activeTab === 'tracks' ? (
        <TrackModerationTab
          activeTrackId={activeTrackId}
          isPlayerPlaying={isPlayerPlaying}
          onPlayTrack={onPlayTrack}
        />
      ) : (
        <div className="space-y-6">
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
          <UsersRolesSection
            currentAdminId={user?.id ?? null}
            users={users}
            isLoading={isLoadingUsers}
            error={usersError}
            pendingUserIds={pendingUserIds}
            onRetry={refetchAll}
            onChangeRole={changeUserRole}
          />
        </div>
      )}
    </div>
  );
}
