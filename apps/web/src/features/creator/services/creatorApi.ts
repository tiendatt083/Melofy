import {
  CreatorAlbumUpsertSchema,
  CreatorArtistUpsertSchema,
  CreatorTrackPatchSchema,
  MELOFY_LIMITS,
  type AlbumDto,
  type ArtistDto,
  type TrackDto,
} from '@melofy/shared';
import type { AxiosProgressEvent } from 'axios';
import { api, type PaginatedResult } from '../../../shared/services/index.js';

const AUDIO_EXTENSION_RE = /\.(mp3|ogg|wav)$/i;
const IMAGE_EXTENSION_RE = /\.(jpg|jpeg|png|webp)$/i;

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function validateAudioFile(file: File | null | undefined): FileValidationResult {
  if (!file) {
    return { valid: false, error: 'Please select an audio file (.mp3, .ogg, or .wav).' };
  }
  const hasValidExt = AUDIO_EXTENSION_RE.test(file.name);
  const normalizedType = file.type.toLowerCase();
  const allowedMimes = new Set<string>(MELOFY_LIMITS.ALLOWED_AUDIO_MIME_TYPES);
  const hasValidMime = normalizedType === '' ? hasValidExt : allowedMimes.has(normalizedType);

  if (!hasValidExt || !hasValidMime) {
    return {
      valid: false,
      error: 'Unsupported audio format. Only MP3, OGG, and WAV files are accepted.',
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Audio file cannot be empty.' };
  }
  if (file.size > MELOFY_LIMITS.MAX_AUDIO_SIZE_BYTES) {
    return {
      valid: false,
      error: `Audio file exceeds the ${Math.round(MELOFY_LIMITS.MAX_AUDIO_SIZE_BYTES / (1024 * 1024))} MB limit.`,
    };
  }
  return { valid: true };
}

export function validateCoverFile(file: File | null | undefined): FileValidationResult {
  if (!file) {
    return { valid: true };
  }
  const hasValidExt = IMAGE_EXTENSION_RE.test(file.name);
  const normalizedType = file.type.toLowerCase();
  const allowedMimes = new Set<string>(MELOFY_LIMITS.ALLOWED_IMAGE_MIME_TYPES);
  const hasValidMime = normalizedType === '' ? hasValidExt : allowedMimes.has(normalizedType);

  if (!hasValidExt || !hasValidMime) {
    return {
      valid: false,
      error: 'Unsupported cover image format. Only JPG, PNG, and WEBP are accepted.',
    };
  }
  if (file.size <= 0) {
    return { valid: false, error: 'Cover image file cannot be empty.' };
  }
  if (file.size > MELOFY_LIMITS.MAX_COVER_SIZE_BYTES) {
    return {
      valid: false,
      error: `Cover image exceeds the ${Math.round(MELOFY_LIMITS.MAX_COVER_SIZE_BYTES / (1024 * 1024))} MB limit.`,
    };
  }
  return { valid: true };
}

export function createSafeObjectUrl(blob: Blob): string | null {
  if (typeof URL === 'undefined' || typeof URL.createObjectURL !== 'function') {
    return null;
  }
  try {
    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export function revokeSafeObjectUrl(url: string | null | undefined): void {
  if (!url || typeof URL === 'undefined' || typeof URL.revokeObjectURL !== 'function') {
    return;
  }
  try {
    URL.revokeObjectURL(url);
  } catch {
    // ignore cleanup failures in non-browser environments
  }
}

/**
 * Probes an audio File's duration in milliseconds using a temporary <audio> element.
 * Returns null if browser/test environment cannot decode metadata.
 */
export function probeAudioDurationMs(file: File): Promise<number | null> {
  if (typeof document === 'undefined') {
    return Promise.resolve(null);
  }
  const objectUrl = createSafeObjectUrl(file);
  if (!objectUrl) {
    return Promise.resolve(null);
  }

  return new Promise((resolve) => {
    const audio = document.createElement('audio');
    audio.preload = 'metadata';

    let settled = false;
    const cleanup = () => {
      audio.removeEventListener('loadedmetadata', onLoaded);
      audio.removeEventListener('error', onError);
      window.clearTimeout(timeoutId);
      audio.src = '';
      revokeSafeObjectUrl(objectUrl);
    };

    const finish = (durationMs: number | null) => {
      if (settled) return;
      settled = true;
      cleanup();
      resolve(durationMs);
    };

    const onLoaded = () => {
      const seconds = audio.duration;
      if (Number.isFinite(seconds) && seconds > 0) {
        finish(Math.max(1000, Math.round(seconds * 1000)));
      } else {
        finish(null);
      }
    };

    const onError = () => {
      finish(null);
    };

    const timeoutId = window.setTimeout(() => finish(null), 2000);
    audio.addEventListener('loadedmetadata', onLoaded);
    audio.addEventListener('error', onError);
    audio.src = objectUrl;
  });
}

export function fetchCreatorArtists(
  params: { limit?: number; offset?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<ArtistDto>> {
  const limit = params.limit ?? MELOFY_LIMITS.PAGINATION_MAX_LIMIT;
  const offset = params.offset ?? 0;
  return api.getPaginated<ArtistDto>(`/creator/artists?limit=${limit}&offset=${offset}`, {
    signal,
  });
}

export interface CreatorArtistInput {
  name: string;
  bio?: string | null;
  cover?: File | null;
}

export function createCreatorArtist(input: CreatorArtistInput): Promise<ArtistDto> {
  const validated = CreatorArtistUpsertSchema.parse({
    name: input.name,
    bio: input.bio && input.bio.trim().length > 0 ? input.bio.trim() : null,
  });
  const formData = new FormData();
  formData.append('name', validated.name);
  if (validated.bio) {
    formData.append('bio', validated.bio);
  }
  if (input.cover) {
    formData.append('cover', input.cover);
  }
  return api.post<ArtistDto>('/creator/artists', formData);
}

export function updateCreatorArtist(
  artistId: string,
  input: Partial<CreatorArtistInput>,
): Promise<ArtistDto> {
  const formData = new FormData();
  if (input.name !== undefined) {
    formData.append('name', input.name.trim());
  }
  if (input.bio !== undefined) {
    formData.append('bio', input.bio ? input.bio.trim() : '');
  }
  if (input.cover) {
    formData.append('cover', input.cover);
  }
  return api.patch<ArtistDto>(`/creator/artists/${encodeURIComponent(artistId)}`, formData);
}

export async function deleteCreatorArtist(artistId: string): Promise<void> {
  await api.delete<void>(`/creator/artists/${encodeURIComponent(artistId)}`);
}

export function fetchCreatorAlbums(
  params: { limit?: number; offset?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<AlbumDto>> {
  const limit = params.limit ?? MELOFY_LIMITS.PAGINATION_MAX_LIMIT;
  const offset = params.offset ?? 0;
  return api.getPaginated<AlbumDto>(`/creator/albums?limit=${limit}&offset=${offset}`, {
    signal,
  });
}

export interface CreatorAlbumCreateInput {
  title: string;
  artistId: string;
  releaseDate?: string | null;
  cover?: File | null;
  trackIds?: readonly string[];
}

export interface CreatorAlbumUpdateInput {
  title?: string;
  releaseDate?: string | null;
  cover?: File | null;
  trackIds?: readonly string[];
}

export function createCreatorAlbum(input: CreatorAlbumCreateInput): Promise<AlbumDto> {
  const validated = CreatorAlbumUpsertSchema.parse({
    title: input.title,
    releaseDate:
      input.releaseDate && input.releaseDate.trim().length > 0 ? input.releaseDate.trim() : null,
  });
  const formData = new FormData();
  formData.append('title', validated.title);
  formData.append('artistId', input.artistId);
  if (validated.releaseDate) {
    formData.append('releaseDate', validated.releaseDate);
  }
  if (input.cover) {
    formData.append('cover', input.cover);
  }
  if (input.trackIds !== undefined) {
    formData.append('trackIds', JSON.stringify([...input.trackIds]));
  }
  return api.post<AlbumDto>('/creator/albums', formData);
}

export function updateCreatorAlbum(
  albumId: string,
  input: CreatorAlbumUpdateInput,
): Promise<AlbumDto> {
  const validated = CreatorAlbumUpsertSchema.partial().parse({
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.releaseDate !== undefined
      ? {
          releaseDate:
            input.releaseDate && input.releaseDate.trim().length > 0
              ? input.releaseDate.trim()
              : null,
        }
      : {}),
  });
  const formData = new FormData();
  if (validated.title !== undefined) {
    formData.append('title', validated.title);
  }
  if (input.releaseDate !== undefined) {
    formData.append('releaseDate', validated.releaseDate ?? '');
  }
  if (input.cover) {
    formData.append('cover', input.cover);
  }
  if (input.trackIds !== undefined) {
    formData.append('trackIds', JSON.stringify([...input.trackIds]));
  }
  return api.patch<AlbumDto>(`/creator/albums/${encodeURIComponent(albumId)}`, formData);
}

export async function deleteCreatorAlbum(albumId: string): Promise<void> {
  await api.delete<void>(`/creator/albums/${encodeURIComponent(albumId)}`);
}

export function fetchCreatorTracks(
  params: { limit?: number; offset?: number } = {},
  signal?: AbortSignal,
): Promise<PaginatedResult<TrackDto>> {
  const limit = params.limit ?? MELOFY_LIMITS.PAGINATION_MAX_LIMIT;
  const offset = params.offset ?? 0;
  return api.getPaginated<TrackDto>(`/creator/tracks?limit=${limit}&offset=${offset}`, {
    signal,
  });
}

export interface UploadCreatorTrackInput {
  title: string;
  albumId?: string | null;
  audio: File;
  cover?: File | null;
  trackNumber?: number;
  durationMs?: number | null;
  onProgress?: (percent: number) => void;
}

export function uploadCreatorTrack(input: UploadCreatorTrackInput): Promise<TrackDto> {
  const formData = new FormData();
  formData.append('title', input.title.trim());
  if (input.albumId && input.albumId.trim().length > 0) {
    formData.append('albumId', input.albumId.trim());
  }
  if (
    input.trackNumber !== undefined &&
    Number.isInteger(input.trackNumber) &&
    input.trackNumber > 0
  ) {
    formData.append('trackNumber', String(input.trackNumber));
  }
  if (input.durationMs !== undefined && input.durationMs !== null && input.durationMs > 0) {
    formData.append('durationMs', String(Math.round(input.durationMs)));
  }
  formData.append('audio', input.audio);
  if (input.cover) {
    formData.append('cover', input.cover);
  }

  return api.post<TrackDto>('/creator/tracks', formData, {
    timeout: 60_000,
    onUploadProgress: input.onProgress
      ? (event: AxiosProgressEvent) => {
          const total = event.total ?? input.audio.size;
          if (total > 0) {
            const pct = Math.min(100, Math.round((event.loaded / total) * 100));
            input.onProgress?.(pct);
          }
        }
      : undefined,
  });
}

export interface UpdateCreatorTrackInput {
  title?: string;
  trackNumber?: number;
  cover?: File | null;
}

export function updateCreatorTrack(
  trackId: string,
  input: UpdateCreatorTrackInput,
): Promise<TrackDto> {
  if (input.cover) {
    const formData = new FormData();
    if (input.title !== undefined) {
      const trimmed = input.title.trim();
      CreatorTrackPatchSchema.parse({ title: trimmed });
      formData.append('title', trimmed);
    }
    if (input.trackNumber !== undefined) {
      CreatorTrackPatchSchema.parse({ trackNumber: input.trackNumber });
      formData.append('trackNumber', String(input.trackNumber));
    }
    formData.append('cover', input.cover);
    return api.patch<TrackDto>(`/creator/tracks/${encodeURIComponent(trackId)}`, formData);
  }

  const payload = CreatorTrackPatchSchema.parse({
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.trackNumber !== undefined ? { trackNumber: input.trackNumber } : {}),
  });
  return api.patch<TrackDto>(`/creator/tracks/${encodeURIComponent(trackId)}`, payload);
}

export async function deleteCreatorTrack(trackId: string): Promise<void> {
  await api.delete<void>(`/creator/tracks/${encodeURIComponent(trackId)}`);
}
