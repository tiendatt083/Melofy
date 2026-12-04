import { getHistoryThresholdMs } from '@melofy/shared';
import { useEffect, useRef } from 'react';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import { normalizeAxiosError } from '../../../shared/services/index.js';
import { usePlayerProgress, usePlayerState } from '../context/PlayerContext.js';
import { recordPlaybackHistory, type HistoryCreatePayload } from '../services/historyApi.js';

export const MAX_HISTORY_RETRIES = 1;
export const HISTORY_RETRY_DELAY_MS = 1_500;

function isRetryableHistoryError(status: number, code: string): boolean {
  if (code === 'ABORTED') {
    return false;
  }
  return status === 0 || status === 429 || status >= 500;
}

/**
 * Emits `POST /api/v1/history` at most once per qualifying authenticated demo playback session
 * (`accumulatedPlayedMs >= min(10s, durationMs)`), using the exact same UUID across retries.
 * Guests never persist history to DB.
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

  // Reset user-scoped tracking state whenever session logs out or changes away from authenticated
  useEffect(() => {
    if (authStatus !== 'authenticated') {
      clearAllRetryTimers();
      recordedSessionsRef.current.clear();
      inFlightSessionsRef.current.clear();
      failedSessionsRef.current.clear();
    }
  }, [authStatus]);

  useEffect(() => {
    if (authStatus !== 'authenticated') {
      return;
    }

    const candidates: HistoryCreatePayload[] = [];

    if (
      activeTrack &&
      activeTrack.source === 'demo' &&
      playbackSessionId &&
      accumulatedPlayedMs >= getHistoryThresholdMs(activeTrack.durationMs)
    ) {
      candidates.push({
        demoTrackId: activeTrack.id,
        playbackSessionId,
        listenedMs: Math.min(Math.round(accumulatedPlayedMs), activeTrack.durationMs),
      });
    }

    if (
      lastCompletedSession &&
      lastCompletedSession.listenedMs >= getHistoryThresholdMs(lastCompletedSession.durationMs)
    ) {
      candidates.push({
        demoTrackId: lastCompletedSession.demoTrackId,
        playbackSessionId: lastCompletedSession.playbackSessionId,
        listenedMs: Math.min(
          Math.round(lastCompletedSession.listenedMs),
          lastCompletedSession.durationMs,
        ),
      });
    }

    const attemptSubmit = async (payload: HistoryCreatePayload, attempt: number): Promise<void> => {
      const sessionId = payload.playbackSessionId;
      if (
        !isMountedRef.current ||
        recordedSessionsRef.current.has(sessionId) ||
        inFlightSessionsRef.current.has(sessionId) ||
        failedSessionsRef.current.has(sessionId)
      ) {
        return;
      }

      inFlightSessionsRef.current.add(sessionId);

      try {
        await recordPlaybackHistory(payload);
        inFlightSessionsRef.current.delete(sessionId);
        if (isMountedRef.current && authStatusRef.current === 'authenticated') {
          recordedSessionsRef.current.add(sessionId);
        }
      } catch (err) {
        inFlightSessionsRef.current.delete(sessionId);
        if (!isMountedRef.current || authStatusRef.current !== 'authenticated') {
          return;
        }

        const normalized = normalizeAxiosError(err);
        if (
          attempt < MAX_HISTORY_RETRIES &&
          isRetryableHistoryError(normalized.status, normalized.code)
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
