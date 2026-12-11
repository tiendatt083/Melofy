import type { AdminUserDto, UserRole } from '@melofy/shared';
import { ChevronDown, ListFilter, Mic2, Shield, User, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Badge,
  Dropdown,
  EmptyState,
  ErrorState,
  Skeleton,
  notify,
  type BadgeTone,
  type DropdownItem,
} from '../../../shared/components/index.js';
import { normalizeAxiosError, type ApiClientError } from '../../../shared/services/index.js';

export type AdminUserRoleFilter = 'ALL' | 'CREATOR' | 'USER';

export interface UsersRolesSectionProps {
  currentAdminId: string | null;
  users: readonly AdminUserDto[];
  isLoading: boolean;
  error: ApiClientError | null;
  pendingUserIds: ReadonlySet<string>;
  onRetry: () => void;
  onChangeRole: (userId: string, role: UserRole) => Promise<AdminUserDto>;
}

const ROLE_OPTIONS: readonly UserRole[] = ['USER', 'CREATOR'];

const ROLE_BADGE_TONE: Record<UserRole, BadgeTone> = {
  USER: 'neutral',
  CREATOR: 'demo',
  ADMIN: 'accent',
};

export function UsersRolesSection({
  currentAdminId,
  users,
  isLoading,
  error,
  pendingUserIds,
  onRetry,
  onChangeRole,
}: UsersRolesSectionProps) {
  const { i18n } = useTranslation();
  const isVi = i18n.resolvedLanguage === 'vi';
  const [roleFilter, setRoleFilter] = useState<AdminUserRoleFilter>('ALL');
  const [roleError, setRoleError] = useState<string | null>(null);

  const filterLabelByValue: Record<AdminUserRoleFilter, string> = {
    ALL: isVi ? 'Tất cả' : 'All',
    CREATOR: 'Creator',
    USER: 'User',
  };

  const roleFilterItems: DropdownItem[] = [
    {
      id: 'ALL',
      label: filterLabelByValue.ALL,
      icon: <Users className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />,
      onSelect: () => setRoleFilter('ALL'),
    },
    {
      id: 'CREATOR',
      label: filterLabelByValue.CREATOR,
      icon: <Mic2 className="h-4 w-4 text-[var(--melofy-warning)]" aria-hidden="true" />,
      onSelect: () => setRoleFilter('CREATOR'),
    },
    {
      id: 'USER',
      label: filterLabelByValue.USER,
      icon: <User className="h-4 w-4 text-[var(--melofy-muted)]" aria-hidden="true" />,
      onSelect: () => setRoleFilter('USER'),
    },
  ];

  // Always keep ADMIN account(s) pinned at the top across every filter option.
  const adminUsers = users
    .filter((u) => u.role === 'ADMIN')
    .sort((a, b) => (a.id === currentAdminId ? -1 : b.id === currentAdminId ? 1 : 0));
  const filteredNonAdmins = users.filter((u) => {
    if (u.role === 'ADMIN') {
      return false;
    }
    if (roleFilter === 'ALL') {
      return true;
    }
    return u.role === roleFilter;
  });
  const visibleUsers = [...adminUsers, ...filteredNonAdmins];

  const handleRoleSelect = async (user: AdminUserDto, nextRole: UserRole) => {
    if (nextRole === user.role) {
      return;
    }
    setRoleError(null);
    try {
      const updated = await onChangeRole(user.id, nextRole);
      notify.success(`Updated ${updated.displayName} role to ${updated.role}.`);
    } catch (err) {
      const normalized = normalizeAxiosError(err);
      setRoleError(normalized.message);
      notify.error(normalized.message);
    }
  };

  return (
    <section
      aria-labelledby="admin-users-heading"
      className="space-y-4 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 id="admin-users-heading" className="text-lg font-semibold">
            {isVi ? 'Người dùng & Vai trò' : 'Users & Roles'}
          </h2>
          <p className="mt-1 text-sm text-[var(--melofy-muted)]">
            {isVi
              ? 'Phân quyền giữa USER và CREATOR. Tài khoản ADMIN được khóa cố định và luôn hiển thị đầu danh sách.'
              : 'Manage permissions between USER and CREATOR accounts. ADMIN accounts remain locked and pinned at the top.'}
          </p>
        </div>

        <Dropdown
          triggerLabel={isVi ? 'Lọc người dùng theo vai trò' : 'Filter users by role'}
          triggerClassName="min-h-10 w-auto min-w-[144px] justify-between gap-2.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface-elevated)] px-3.5 py-2 text-sm font-medium text-[var(--melofy-text)] hover:border-[var(--melofy-accent)] hover:bg-[var(--melofy-surface-hover)]"
          triggerIcon={
            <>
              <span className="inline-flex items-center gap-2">
                <ListFilter className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />
                <span>{filterLabelByValue[roleFilter]}</span>
              </span>
              <ChevronDown className="h-4 w-4 text-[var(--melofy-muted)]" aria-hidden="true" />
            </>
          }
          items={roleFilterItems}
        />
      </div>

      {roleError ? (
        <p
          role="alert"
          className="rounded-[var(--melofy-radius-sm)] border border-red-500/35 bg-red-500/10 px-3 py-2 text-sm text-red-600 dark:text-red-400"
        >
          {roleError}
        </p>
      ) : null}

      {isLoading ? (
        <div className="space-y-3" role="status" aria-busy="true" aria-label="Loading users">
          <Skeleton className="h-16 w-full" label="Loading user row" />
          <Skeleton className="h-16 w-full" label="Loading user row" />
        </div>
      ) : error ? (
        <ErrorState
          title={isVi ? 'Không thể tải danh sách người dùng' : 'Unable to load users'}
          message={error.message}
          onRetry={onRetry}
        />
      ) : visibleUsers.length === 0 ? (
        <EmptyState
          icon={<Users className="h-8 w-8" />}
          title={isVi ? 'Không tìm thấy người dùng' : 'No users found'}
          description={
            isVi
              ? 'Các tài khoản đã đăng ký sẽ hiển thị tại đây.'
              : 'Registered accounts will appear here.'
          }
        />
      ) : (
        <div className="space-y-2.5">
          {visibleUsers.map((user) => {
            const isSelf = currentAdminId === user.id;
            const isPending = pendingUserIds.has(user.id);

            return (
              <div
                key={user.id}
                data-testid={`admin-user-row-${user.id}`}
                className="flex flex-col gap-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] p-3.5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-[var(--melofy-text)]">
                      {user.displayName}
                    </p>
                    {isSelf ? (
                      <span className="text-xs font-medium text-[var(--melofy-accent)]">
                        {isVi ? '(Bạn)' : '(You)'}
                      </span>
                    ) : null}
                    <Badge tone={ROLE_BADGE_TONE[user.role]}>
                      <Shield className="h-3 w-3" aria-hidden="true" />
                      <span>{user.role}</span>
                    </Badge>
                  </div>
                  <p className="text-xs text-[var(--melofy-muted)]">
                    {isVi
                      ? `${user.trackCount} bài hát đã tải lên`
                      : `${user.trackCount} uploaded track${user.trackCount === 1 ? '' : 's'}`}
                    {user.role === 'ADMIN'
                      ? isVi
                        ? ' · Quyền quản trị cố định'
                        : ' · Locked Admin role'
                      : ''}
                  </p>
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {user.role === 'ADMIN' ? (
                    <span
                      aria-label={`Locked ADMIN role for ${user.displayName}`}
                      className="inline-flex h-9 items-center rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-3 text-xs font-medium text-[var(--melofy-muted)]"
                    >
                      {isVi ? 'ADMIN (Cố định)' : 'ADMIN (Locked)'}
                    </span>
                  ) : (
                    <>
                      <label htmlFor={`role-select-${user.id}`} className="sr-only">
                        Role for {user.displayName}
                      </label>
                      <select
                        id={`role-select-${user.id}`}
                        aria-label={`Role for ${user.displayName}`}
                        value={user.role}
                        disabled={isPending}
                        onChange={(e) => void handleRoleSelect(user, e.target.value as UserRole)}
                        className="h-9 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] px-3 text-xs font-medium text-[var(--melofy-text)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-focus)]"
                      >
                        {ROLE_OPTIONS.map((roleOption) => (
                          <option key={roleOption} value={roleOption}>
                            {roleOption}
                          </option>
                        ))}
                      </select>
                    </>
                  )}
                </div>
              </div>
            );
          })}
          {roleFilter !== 'ALL' && filteredNonAdmins.length === 0 ? (
            <p className="rounded-[var(--melofy-radius-sm)] border border-dashed border-[var(--melofy-border)] px-4 py-3 text-center text-xs text-[var(--melofy-muted)]">
              {isVi
                ? `Không có tài khoản ${roleFilter} nào khác.`
                : `No other ${roleFilter} accounts found.`}
            </p>
          ) : null}
        </div>
      )}
    </section>
  );
}
