import type { AdminUserDto, UserRole } from '@melofy/shared';
import { ChevronDown, ListFilter, Mic2, Shield, User, Users } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, useNavigate } from 'react-router-dom';
import {
  Dropdown,
  EmptyState,
  ErrorState,
  Skeleton,
  notify,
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
const USER_TABLE_GRID =
  'sm:grid sm:grid-cols-[minmax(0,1fr)_6.5rem_6.5rem_10rem] sm:items-center sm:gap-3';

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
  const navigate = useNavigate();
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
      aria-label={isVi ? 'Người dùng & Vai trò' : 'Users & Roles'}
      className="space-y-4 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="text-sm text-[var(--melofy-muted)]">
          {isVi
            ? `${visibleUsers.length} tài khoản`
            : `${visibleUsers.length} account${visibleUsers.length === 1 ? '' : 's'}`}
        </p>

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
          <div
            className={`hidden border-b border-[var(--melofy-border)]/70 px-4 pb-2.5 text-[11px] font-semibold uppercase tracking-wider text-[var(--melofy-muted)] ${USER_TABLE_GRID}`}
          >
            <span>{isVi ? 'Tên nghệ sĩ' : 'Artist name'}</span>
            <span className="text-center">{isVi ? 'Bài hát' : 'Tracks'}</span>
            <span className="text-center">{isVi ? 'Album' : 'Albums'}</span>
            <span className="text-right">{isVi ? 'Quyền' : 'Role'}</span>
          </div>

          {visibleUsers.map((user) => {
            const isSelf = currentAdminId === user.id;
            const isPending = pendingUserIds.has(user.id);
            const primaryName = user.artistName?.trim() || user.displayName;
            const showAccountSubname = Boolean(
              user.artistName?.trim() && user.artistName.trim() !== user.displayName,
            );
            const albumCount = user.albumCount ?? 0;
            const detailHref = `/admin/users/${encodeURIComponent(user.id)}`;

            return (
              <div
                key={user.id}
                data-testid={`admin-user-row-${user.id}`}
                onClick={(event) => {
                  if (!(event.target as HTMLElement).closest('a, select, option, label, button')) {
                    void navigate(detailHref);
                  }
                }}
                className={`group/row flex cursor-pointer flex-col gap-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-4 py-3 transition-colors hover:border-[var(--melofy-accent)]/55 hover:bg-[var(--melofy-surface-hover)]/60 ${USER_TABLE_GRID}`}
              >
                <Link
                  to={detailHref}
                  className="min-w-0 rounded-[var(--melofy-radius-xs)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-semibold text-[var(--melofy-text)] transition-colors group-hover/row:text-[var(--melofy-accent)]">
                      {primaryName}
                    </p>
                    {isSelf ? (
                      <span className="text-xs font-medium text-[var(--melofy-accent)]">
                        {isVi ? '(Bạn)' : '(You)'}
                      </span>
                    ) : null}
                  </div>
                  {showAccountSubname ? (
                    <p className="mt-0.5 truncate text-xs text-[var(--melofy-muted)]">
                      {user.displayName}
                    </p>
                  ) : null}
                </Link>

                <div className="flex items-center justify-between text-sm sm:justify-center">
                  <span className="text-xs text-[var(--melofy-muted)] sm:hidden">
                    {isVi ? 'Bài hát' : 'Tracks'}
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--melofy-text)]">
                    {user.trackCount}
                  </span>
                </div>

                <div className="flex items-center justify-between text-sm sm:justify-center">
                  <span className="text-xs text-[var(--melofy-muted)] sm:hidden">
                    {isVi ? 'Album' : 'Albums'}
                  </span>
                  <span className="font-semibold tabular-nums text-[var(--melofy-text)]">
                    {albumCount}
                  </span>
                </div>

                <div className="flex shrink-0 items-center justify-between gap-2 sm:justify-end">
                  <span className="text-xs text-[var(--melofy-muted)] sm:hidden">
                    {isVi ? 'Quyền' : 'Role'}
                  </span>
                  {user.role === 'ADMIN' ? (
                    <span
                      aria-label={`Locked ADMIN role for ${user.displayName}`}
                      className="inline-flex h-9 items-center gap-1.5 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-accent)]/35 bg-[var(--melofy-accent-soft)] px-3 text-xs font-semibold text-[var(--melofy-accent)]"
                    >
                      <Shield className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{isVi ? 'ADMIN (Cố định)' : 'ADMIN (Locked)'}</span>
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
