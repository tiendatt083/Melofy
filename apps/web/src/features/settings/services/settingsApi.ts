import {
  CreatorRequestCreateSchema,
  DeleteAccountSchema,
  PreferencesPatchSchema,
  type AuthMeDto,
  type CreatorRequestDto,
  type PreferencesDto,
  type ThemeMode,
} from '@melofy/shared';
import type { z } from 'zod';
import { api } from '../../../shared/services/index.js';

export type CreatorRequestCreateInput = z.infer<typeof CreatorRequestCreateSchema>;

export function fetchThemePreference(signal?: AbortSignal): Promise<PreferencesDto> {
  return api.get<PreferencesDto>('/preferences', {
    signal,
    skipAuthRedirect: true,
  });
}

export function updateThemePreference(theme: ThemeMode): Promise<PreferencesDto> {
  const payload = PreferencesPatchSchema.parse({ theme });
  return api.patch<PreferencesDto>('/preferences', payload, {
    skipAuthRedirect: true,
  });
}

export function fetchMyCreatorRequest(signal?: AbortSignal): Promise<CreatorRequestDto | null> {
  return api.get<CreatorRequestDto | null>('/creator-requests/me', {
    signal,
  });
}

export function submitCreatorRequest(input: CreatorRequestCreateInput): Promise<CreatorRequestDto> {
  const normalizedInput: CreatorRequestCreateInput = {
    stageName: input.stageName.trim(),
    bio: input.bio.trim(),
    ...(input.portfolioUrl && input.portfolioUrl.trim().length > 0
      ? { portfolioUrl: input.portfolioUrl.trim() }
      : {}),
  };
  const payload = CreatorRequestCreateSchema.parse(normalizedInput);
  return api.post<CreatorRequestDto>('/creator-requests', payload);
}

export function uploadMyAvatar(file: File): Promise<AuthMeDto> {
  const formData = new FormData();
  formData.append('avatar', file);
  return api.patch<AuthMeDto>('/users/me/avatar', formData);
}

export async function deleteOwnAccount(confirmText: string): Promise<void> {
  const payload = DeleteAccountSchema.parse({ confirmText });
  await api.delete<void>('/users/me', {
    data: payload,
    skipAuthRedirect: true,
  });
}
