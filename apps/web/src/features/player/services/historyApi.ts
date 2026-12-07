import type { GuestPlayResultDto, PlaybackHistoryItemDto } from '@melofy/shared';
import { api } from '../../../shared/services/index.js';

export interface HistoryCreatePayload {
  trackId: string;
  playbackSessionId: string;
  listenedMs: number;
}

export interface GuestPlayCreatePayload {
  playbackSessionId: string;
}

/** Records a qualifying authenticated playback session via `POST /api/v1/history`. */
export async function recordPlaybackHistory(
  payload: HistoryCreatePayload,
): Promise<PlaybackHistoryItemDto> {
  return api.post<PlaybackHistoryItemDto>('/history', payload);
}

/** Records a rate-limited, session-deduped Guest play event via `POST /api/v1/music/tracks/:id/play`. */
export async function recordGuestTrackPlay(
  trackId: string,
  payload: GuestPlayCreatePayload,
): Promise<GuestPlayResultDto> {
  return api.post<GuestPlayResultDto>(
    `/music/tracks/${encodeURIComponent(trackId)}/play`,
    payload,
    { skipAuthRedirect: true },
  );
}
