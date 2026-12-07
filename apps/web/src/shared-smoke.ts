import { DEMO_TRACKS, MELOFY_LIMITS, type TrackDto } from '@melofy/shared';

export function getWebSharedSmokeSummary(): {
  trackCount: number;
  firstTrack: TrackDto | undefined;
  apiPrefix: string;
} {
  return {
    trackCount: DEMO_TRACKS.length,
    firstTrack: DEMO_TRACKS[0],
    apiPrefix: MELOFY_LIMITS.API_PREFIX,
  };
}
