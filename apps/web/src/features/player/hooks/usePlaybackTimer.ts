import { useEffect, useRef } from 'react';
import { useOptionalMusicStreak } from '../../streak/context/MusicStreakContext.js';
import { usePlayerDispatch, usePlayerState } from '../context/PlayerContext.js';

export const PLAYBACK_TICK_INTERVAL_MS = 250;

let timerSessionCounter = 0;

function nextRuntimeUuid(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  timerSessionCounter += 1;
  return `00000000-0000-4100-8000-${timerSessionCounter.toString(16).padStart(12, '0')}`;
}

function monotonicNow(): number {
  return typeof globalThis.performance?.now === 'function'
    ? globalThis.performance.now()
    : Date.now();
}

/**
 * Fallback monotonic playback ticker used when HTMLMediaElement events are unavailable (e.g. JSDOM).
 * Cleans up intervals reliably under StrictMode, pause, and unmount.
 */
export function usePlaybackTimer(enabled: boolean = true): void {
  const { isPlaying, activeTrack } = usePlayerState();
  const dispatch = usePlayerDispatch();
  const streak = useOptionalMusicStreak();
  const streakRef = useRef(streak);
  streakRef.current = streak;

  useEffect(() => {
    if (!enabled || !isPlaying || !activeTrack) {
      return;
    }

    let lastTimestamp = monotonicNow();

    const intervalId = window.setInterval(() => {
      const now = monotonicNow();
      const rawDelta = now - lastTimestamp;
      const integerDelta = Math.floor(rawDelta);

      if (integerDelta <= 0) {
        return;
      }

      lastTimestamp += integerDelta;
      dispatch({
        type: 'TICK',
        deltaMs: integerDelta,
        sessionId: nextRuntimeUuid(),
      });
      streakRef.current?.recordPlaybackDeltaMs(integerDelta);
    }, PLAYBACK_TICK_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
      streakRef.current?.releaseActivePlaybackLease();
    };
  }, [activeTrack, dispatch, enabled, isPlaying]);
}
