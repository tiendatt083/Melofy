import type { DemoHistoryItemDto } from '@melofy/shared';
import { api } from '../../../shared/services/index.js';

export interface HistoryCreatePayload {
  demoTrackId: string;
  playbackSessionId: string;
  listenedMs: number;
}

/** Records a qualifying simulated demo playback session via `POST /api/v1/history`. */
export async function recordPlaybackHistory(
  payload: HistoryCreatePayload,
): Promise<DemoHistoryItemDto> {
  return api.post<DemoHistoryItemDto>('/history', payload);
}
