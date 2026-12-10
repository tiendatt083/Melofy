import {
  AdminTrackVisibilitySchema,
  AdminUserRolePatchSchema,
  CreatorRequestReviewSchema,
  MELOFY_LIMITS,
  type AdminTrackModerationDto,
  type AdminUserDto,
  type CreatorRequestDto,
  type CreatorRequestStatus,
  type TrackStatus,
  type UserRole,
} from '@melofy/shared';
import { api, type PaginatedResult } from '../../../shared/services/index.js';

export interface FetchAdminTracksParams {
  status?: TrackStatus;
  q?: string;
  limit?: number;
  offset?: number;
}

export function fetchAdminTracks(
  params: FetchAdminTracksParams = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<AdminTrackModerationDto>> {
  const search = new URLSearchParams();
  if (params.status) {
    search.set('status', params.status);
  }
  const trimmedQ = params.q?.trim() ?? '';
  if (trimmedQ.length > 0) {
    search.set('q', trimmedQ);
  }
  search.set('limit', String(params.limit ?? MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT));
  search.set('offset', String(params.offset ?? 0));
  return api.getPaginated<AdminTrackModerationDto>(`/admin/tracks?${search.toString()}`, {
    signal,
  });
}

export function setAdminTrackVisibility(
  trackId: string,
  status: TrackStatus,
): Promise<AdminTrackModerationDto> {
  const payload = AdminTrackVisibilitySchema.parse({ status });
  return api.patch<AdminTrackModerationDto>(
    `/admin/tracks/${encodeURIComponent(trackId)}/visibility`,
    payload,
  );
}

export async function deleteAdminTrack(trackId: string): Promise<void> {
  await api.delete<void>(`/admin/tracks/${encodeURIComponent(trackId)}`);
}

export interface FetchAdminCreatorRequestsParams {
  status?: CreatorRequestStatus;
  limit?: number;
  offset?: number;
}

export function fetchAdminCreatorRequests(
  params: FetchAdminCreatorRequestsParams = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<CreatorRequestDto>> {
  const search = new URLSearchParams();
  search.set('status', params.status ?? 'PENDING');
  search.set('limit', String(params.limit ?? MELOFY_LIMITS.PAGINATION_DEFAULT_LIMIT));
  search.set('offset', String(params.offset ?? 0));
  return api.getPaginated<CreatorRequestDto>(`/admin/creator-requests?${search.toString()}`, {
    signal,
  });
}

export function approveAdminCreatorRequest(
  requestId: string,
  reviewNote?: string | null,
): Promise<CreatorRequestDto> {
  const normalizedNote = reviewNote && reviewNote.trim().length > 0 ? reviewNote.trim() : null;
  const payload = CreatorRequestReviewSchema.parse(
    normalizedNote !== null ? { reviewNote: normalizedNote } : {},
  );
  return api.post<CreatorRequestDto>(
    `/admin/creator-requests/${encodeURIComponent(requestId)}/approve`,
    payload,
  );
}

export function rejectAdminCreatorRequest(
  requestId: string,
  reviewNote?: string | null,
): Promise<CreatorRequestDto> {
  const normalizedNote = reviewNote && reviewNote.trim().length > 0 ? reviewNote.trim() : null;
  const payload = CreatorRequestReviewSchema.parse(
    normalizedNote !== null ? { reviewNote: normalizedNote } : {},
  );
  return api.post<CreatorRequestDto>(
    `/admin/creator-requests/${encodeURIComponent(requestId)}/reject`,
    payload,
  );
}

export function fetchAdminUsers(
  params: { limit?: number; offset?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<AdminUserDto>> {
  const limit = params.limit ?? MELOFY_LIMITS.PAGINATION_MAX_LIMIT;
  const offset = params.offset ?? 0;
  return api.getPaginated<AdminUserDto>(`/admin/users?limit=${limit}&offset=${offset}`, {
    signal,
  });
}

export function updateAdminUserRole(userId: string, role: UserRole): Promise<AdminUserDto> {
  const payload = AdminUserRolePatchSchema.parse({ role });
  return api.patch<AdminUserDto>(`/admin/users/${encodeURIComponent(userId)}/role`, payload);
}
