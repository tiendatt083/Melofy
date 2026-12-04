import type { MusicSource } from '@melofy/shared';
import { usePlaybackSessionTracker } from '../hooks/usePlaybackSessionTracker.js';
import { usePlaybackTimer } from '../hooks/usePlaybackTimer.js';

export interface PlayerRuntimeProps {
  source?: MusicSource;
}

/**
 * Headless runtime controller mounted inside PlayerProvider & AuthSessionProvider.
 * Owns monotonic timer ticks and authenticated history threshold submission outside the reducer.
 */
export function PlayerRuntime({ source = 'demo' }: PlayerRuntimeProps) {
  usePlaybackTimer(source);
  usePlaybackSessionTracker();
  return null;
}
