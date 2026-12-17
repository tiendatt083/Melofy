import type {
  AdminUserDto,
  CreatorRequestDto,
  CreatorRequestStatus,
  UserRole,
} from '@melofy/shared';
import { useCallback, useEffect, useState } from 'react';
import {
  isAbortError,
  normalizeAxiosError,
  type ApiClientError,
} from '../../../shared/services/index.js';
import {
  approveAdminCreatorRequest,
  fetchAdminCreatorRequests,
  fetchAdminUsers,
  rejectAdminCreatorRequest,
  updateAdminUserRole,
} from '../services/adminApi.js';

export interface UseAdminGovernanceOptions {
  loadRequests?: boolean;
  loadUsers?: boolean;
}

export function useAdminGovernance(options: UseAdminGovernanceOptions = {}) {
  const { loadRequests = true, loadUsers = true } = options;
  const [requestStatus, setRequestStatus] = useState<CreatorRequestStatus>('PENDING');
  const [requests, setRequests] = useState<CreatorRequestDto[]>([]);
  const [users, setUsers] = useState<AdminUserDto[]>([]);
  const [isLoadingRequests, setIsLoadingRequests] = useState(loadRequests);
  const [isLoadingUsers, setIsLoadingUsers] = useState(loadUsers);
  const [requestsError, setRequestsError] = useState<ApiClientError | null>(null);
  const [usersError, setUsersError] = useState<ApiClientError | null>(null);
  const [pendingRequestIds, setPendingRequestIds] = useState<Set<string>>(() => new Set());
  const [pendingUserIds, setPendingUserIds] = useState<Set<string>>(() => new Set());
  const [refreshTick, setRefreshTick] = useState(0);

  const refetchAll = useCallback(() => {
    setRefreshTick((tick) => tick + 1);
  }, []);

  useEffect(() => {
    if (!loadRequests) {
      setIsLoadingRequests(false);
      return;
    }
    const controller = new AbortController();
    setIsLoadingRequests(true);
    setRequestsError(null);

    const run = async () => {
      try {
        const page = await fetchAdminCreatorRequests(
          { status: requestStatus, offset: 0 },
          controller.signal,
        );
        if (controller.signal.aborted) {
          return;
        }
        setRequests(page.items);
      } catch (err) {
        if (isAbortError(err) || controller.signal.aborted) {
          return;
        }
        setRequestsError(normalizeAxiosError(err));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingRequests(false);
        }
      }
    };

    void run();
    return () => {
      controller.abort();
    };
  }, [loadRequests, refreshTick, requestStatus]);

  useEffect(() => {
    if (!loadUsers) {
      setIsLoadingUsers(false);
      return;
    }
    const controller = new AbortController();
    setIsLoadingUsers(true);
    setUsersError(null);

    const run = async () => {
      try {
        const page = await fetchAdminUsers({}, controller.signal);
        if (controller.signal.aborted) {
          return;
        }
        setUsers(page.items);
      } catch (err) {
        if (isAbortError(err) || controller.signal.aborted) {
          return;
        }
        setUsersError(normalizeAxiosError(err));
      } finally {
        if (!controller.signal.aborted) {
          setIsLoadingUsers(false);
        }
      }
    };

    void run();
    return () => {
      controller.abort();
    };
  }, [loadUsers, refreshTick]);

  const reviewRequest = useCallback(
    async (requestId: string, decision: 'APPROVED' | 'REJECTED', reviewNote?: string | null) => {
      setPendingRequestIds((prev) => new Set(prev).add(requestId));
      try {
        const updated =
          decision === 'APPROVED'
            ? await approveAdminCreatorRequest(requestId, reviewNote)
            : await rejectAdminCreatorRequest(requestId, reviewNote);

        setRequests((prev) => prev.filter((item) => item.id !== updated.id));
        if (decision === 'APPROVED') {
          setUsers((prev) =>
            prev.map((user) =>
              user.id === updated.userId && user.role === 'USER'
                ? { ...user, role: 'CREATOR' }
                : user,
            ),
          );
        }
        return updated;
      } finally {
        setPendingRequestIds((prev) => {
          const next = new Set(prev);
          next.delete(requestId);
          return next;
        });
      }
    },
    [],
  );

  const changeUserRole = useCallback(async (userId: string, role: UserRole) => {
    setPendingUserIds((prev) => new Set(prev).add(userId));
    try {
      const updated = await updateAdminUserRole(userId, role);
      setUsers((prev) => prev.map((user) => (user.id === updated.id ? updated : user)));
      return updated;
    } finally {
      setPendingUserIds((prev) => {
        const next = new Set(prev);
        next.delete(userId);
        return next;
      });
    }
  }, []);

  return {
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
  };
}
