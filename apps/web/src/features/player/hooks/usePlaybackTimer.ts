import type { MusicSource } from '@melofy/shared';
import { useEffect } from 'react';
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
 * Drives simulation playback ticks using monotonic `performance.now()` outside the pure reducer.
 * Cleans up intervals reliably under StrictMode, pause, unmount, and source switches away from demo.
 */
export function usePlaybackTimer(activeSource: MusicSource = 'demo'): void {
  const { isPlaying, activeTrack } = usePlayerState();
  const dispatch = usePlayerDispatch();

  useEffect(() => {
    if (activeSource !== 'demo' && isPlaying) {
      dispatch({ type: 'PAUSE' });
      return;
    }

    if (activeSource !== 'demo' || !isPlaying || !activeTrack || activeTrack.source !== 'demo') {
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
    }, PLAYBACK_TICK_INTERVAL_MS);

    return () => {
      window.clearInterval(intervalId);
    };
  }, [activeSource, activeTrack, dispatch, isPlaying]);
}
