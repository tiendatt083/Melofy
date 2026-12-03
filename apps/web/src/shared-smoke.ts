import { DEMO_TRACKS, MELOFY_LIMITS, type MusicSource, type TrackDto } from '@melofy/shared';

export function getWebSharedSmokeSummary(): {
  source: MusicSource;
  trackCount: number;
  firstTrack: TrackDto | undefined;
  apiPrefix: string;
} {
  return {
    source: 'demo',
    trackCount: DEMO_TRACKS.length,
    firstTrack: DEMO_TRACKS[0],
    apiPrefix: MELOFY_LIMITS.API_PREFIX,
  };
}
