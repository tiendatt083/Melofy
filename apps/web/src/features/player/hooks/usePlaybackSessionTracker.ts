import { getHistoryThresholdMs } from '@melofy/shared';
import { useEffect, useRef } from 'react';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { normalizeAxiosError } from '../../../shared/services/index.js';
import { usePlayerProgress, usePlayerState } from '../context/PlayerContext.js';
import {
  recordGuestTrackPlay,
  recordPlaybackHistory,
  type HistoryCreatePayload,
} from '../services/historyApi.js';

export const MAX_HISTORY_RETRIES = 1;
export const HISTORY_RETRY_DELAY_MS = 1_500;

function isRetryableTrackingError(status: number, code: string): boolean {
  if (code === 'ABORTED') {
    return false;
  }
  return status === 0 || status === 429 || status >= 500;
}

/**
 * Tracks qualifying playback sessions (`accumulatedPlayedMs >= min(10s, durationMs)`):
 * - `authenticated`: emits `POST /api/v1/history` (saves history + increments DB `playCount`).
 * - `unauthenticated` (Guest): emits `POST /api/v1/music/tracks/:id/play` once per `playbackSessionId`.
 * Waits while `authStatus === 'unknown'` so initial session check never triggers duplicate Guest plays.
 */
export function usePlaybackSessionTracker(): void {
  const { status: authStatus } = useAuthSession();
  const { activeTrack, playbackSessionId, lastCompletedSession } = usePlayerState();
  const { accumulatedPlayedMs } = usePlayerProgress();

  const recordedSessionsRef = useRef<Set<string>>(new Set());
  const inFlightSessionsRef = useRef<Set<string>>(new Set());
  const failedSessionsRef = useRef<Set<string>>(new Set());
  const retryTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
  const isMountedRef = useRef(true);
  const authStatusRef = useRef(authStatus);
  authStatusRef.current = authStatus;

  const clearAllRetryTimers = () => {
    for (const timer of retryTimersRef.current.values()) {
      clearTimeout(timer);
    }
    retryTimersRef.current.clear();
  };

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      clearAllRetryTimers();
    };
  }, []);

  // Reset tracking timers when auth state transitions between Guest and Authenticated
  useEffect(() => {
    clearAllRetryTimers();
    recordedSessionsRef.current.clear();
    inFlightSessionsRef.current.clear();
    failedSessionsRef.current.clear();
  }, [authStatus]);

  useEffect(() => {
    if (authStatus === 'unknown') {
      return;
    }

    const candidates: HistoryCreatePayload[] = [];

    if (
      activeTrack &&
      playbackSessionId &&
      accumulatedPlayedMs >= getHistoryThresholdMs(activeTrack.durationMs)
    ) {
      candidates.push({
        trackId: activeTrack.id,
        playbackSessionId,
        listenedMs: Math.min(Math.round(accumulatedPlayedMs), activeTrack.durationMs),
      });
    }

    if (
      lastCompletedSession &&
      lastCompletedSession.listenedMs >= getHistoryThresholdMs(lastCompletedSession.durationMs)
    ) {
      candidates.push({
        trackId: lastCompletedSession.trackId,
        playbackSessionId: lastCompletedSession.playbackSessionId,
        listenedMs: Math.min(
          Math.round(lastCompletedSession.listenedMs),
          lastCompletedSession.durationMs,
        ),
      });
    }

    const expectedMode = authStatus;

    const attemptSubmit = async (payload: HistoryCreatePayload, attempt: number): Promise<void> => {
      const sessionId = payload.playbackSessionId;
      if (
        !isMountedRef.current ||
        authStatusRef.current !== expectedMode ||
        recordedSessionsRef.current.has(sessionId) ||
        inFlightSessionsRef.current.has(sessionId) ||
        failedSessionsRef.current.has(sessionId)
      ) {
        return;
      }

      inFlightSessionsRef.current.add(sessionId);

      try {
        if (expectedMode === 'authenticated') {
          await recordPlaybackHistory(payload);
        } else {
          await recordGuestTrackPlay(payload.trackId, {
            playbackSessionId: payload.playbackSessionId,
          });
        }
        inFlightSessionsRef.current.delete(sessionId);
        if (isMountedRef.current && authStatusRef.current === expectedMode) {
          recordedSessionsRef.current.add(sessionId);
        }
      } catch (err) {
        inFlightSessionsRef.current.delete(sessionId);
        if (!isMountedRef.current || authStatusRef.current !== expectedMode) {
          return;
        }

        const normalized = normalizeAxiosError(err);
        if (
          attempt < MAX_HISTORY_RETRIES &&
          isRetryableTrackingError(normalized.status, normalized.code)
        ) {
          const delayMs =
            normalized.retryAfter !== undefined
              ? Math.max(250, normalized.retryAfter * 1000)
              : HISTORY_RETRY_DELAY_MS;

          const existingTimer = retryTimersRef.current.get(sessionId);
          if (existingTimer) {
            clearTimeout(existingTimer);
          }

          const timer = setTimeout(() => {
            retryTimersRef.current.delete(sessionId);
            void attemptSubmit(payload, attempt + 1);
          }, delayMs);

          retryTimersRef.current.set(sessionId, timer);
          return;
        }

        failedSessionsRef.current.add(sessionId);
      }
    };

    for (const candidate of candidates) {
      if (
        !recordedSessionsRef.current.has(candidate.playbackSessionId) &&
        !inFlightSessionsRef.current.has(candidate.playbackSessionId) &&
        !failedSessionsRef.current.has(candidate.playbackSessionId) &&
        !retryTimersRef.current.has(candidate.playbackSessionId)
      ) {
        void attemptSubmit(candidate, 0);
      }
    }
  }, [accumulatedPlayedMs, activeTrack, authStatus, lastCompletedSession, playbackSessionId]);
}
