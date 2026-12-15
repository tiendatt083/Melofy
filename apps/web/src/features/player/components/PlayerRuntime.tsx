import type { TrackDto } from '@melofy/shared';
import { useCallback, useEffect, useRef } from 'react';
import { notify } from '../../../shared/components/Toast.js';
import { useOptionalMusicStreak } from '../../streak/context/MusicStreakContext.js';
import {
  computeEqualPowerGains,
  useOptionalPlaybackPreferences,
} from '../context/PlaybackPreferencesContext.js';
import {
  usePlayerActions,
  usePlayerProgress,
  usePlayerState,
  useRegisterAutoplayNextHandler,
} from '../context/PlayerContext.js';
import { usePlaybackSessionTracker } from '../hooks/usePlaybackSessionTracker.js';
import { usePlaybackTimer } from '../hooks/usePlaybackTimer.js';
import { clampVolume } from '../reducer/playerReducer.js';
import { pickRandomNextTrack } from '../services/autoplayApi.js';
import type { QueueItem, RepeatMode } from '../types/player.types.js';

interface ActiveOverlap {
  deckIndex: 0 | 1;
  target: { track: TrackDto; queueId: string; isAutoplay?: boolean };
  overlapMs: number;
  startedAtMs: number;
  sourceTrackKey: string;
}

function isJsdomEnvironment(): boolean {
  return typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
}

function monotonicNow(): number {
  return typeof globalThis.performance?.now === 'function'
    ? globalThis.performance.now()
    : Date.now();
}

function getSeedKey(
  queueId: string | null | undefined,
  trackId: string | null | undefined,
  sessionId: string | null | undefined,
): string | null {
  if (!trackId) {
    return null;
  }
  return `${queueId ?? trackId}::${sessionId ?? ''}`;
}

function getNextAutoAdvanceTrack(
  queue: readonly QueueItem[],
  activeIndex: number,
  repeatMode: RepeatMode,
): { track: TrackDto; queueId: string; isAutoplay?: boolean } | null {
  if (queue.length === 0 || activeIndex < 0 || repeatMode === 'one') {
    return null;
  }
  const nextItem =
    activeIndex + 1 < queue.length
      ? queue[activeIndex + 1]
      : repeatMode === 'all'
        ? queue[0]
        : undefined;
  return nextItem ? { track: nextItem.track, queueId: nextItem.queueId } : null;
}

function stopAndClearDeck(deck: HTMLAudioElement | null, resetSrc: boolean): void {
  if (!deck) {
    return;
  }
  deck.pause();
  if (resetSrc) {
    deck.removeAttribute('src');
    if (typeof deck.load === 'function') {
      try {
        deck.load();
      } catch {
        // Ignore load reset errors on detached/mocked media elements
      }
    }
  }
}

/**
 * Runtime audio engine mounted inside PlayerProvider & AuthSessionProvider.
 * Owns HTML5 `<audio>` playback, Spotify-style Automix & Crossfade dual-deck transitions,
 * volume/seek/play/pause synchronization, JSDOM fallback ticking, and playCount/history tracking.
 */
export function PlayerRuntime() {
  const {
    queue,
    activeIndex,
    activeTrack,
    activeQueueId,
    playbackSessionId,
    isPlaying,
    volume,
    repeatMode,
  } = usePlayerState();
  const { positionMs } = usePlayerProgress();
  const actions = usePlayerActions();
  const registerAutoplayNextHandler = useRegisterAutoplayNextHandler();
  const streak = useOptionalMusicStreak();
  const playbackPrefsCtx = useOptionalPlaybackPreferences();

  const automixEnabled = playbackPrefsCtx?.preferences.automixEnabled ?? false;
  const crossfadeSeconds = playbackPrefsCtx?.preferences.crossfadeSeconds ?? 0;

  const deck0Ref = useRef<HTMLAudioElement | null>(null);
  const deck1Ref = useRef<HTMLAudioElement | null>(null);
  const activeDeckIndexRef = useRef<0 | 1>(0);

  const lastAudioTimeUpdateMsRef = useRef<number>(0);
  const lastWallClockTickRef = useRef<number | null>(null);
  const lastBoundTrackKeyRef = useRef<string | null>(null);
  const crossfadeTriggeredSessionRef = useRef<string | null>(null);
  const crossfadeIntervalRef = useRef<number | null>(null);
  const overlapStateRef = useRef<ActiveOverlap | null>(null);
  const preactivatedNextQueueIdRef = useRef<string | null>(null);
  const preactivatedPositionMsRef = useRef<number | null>(null);
  const pendingSeekOnReadyMsRef = useRef<number | null>(null);
  const recentAutoplayIdsRef = useRef<Set<string>>(new Set());
  const autoplayCandidateRef = useRef<{ seedKey: string; item: QueueItem } | null>(null);
  const autoplayPromiseRef = useRef<{
    seedKey: string;
    promise: Promise<QueueItem | null>;
    abortController: AbortController;
  } | null>(null);
  const autoplayTriggerGuardRef = useRef<string | null>(null);
  const autoplayQueueCounterRef = useRef(0);

  const streakRef = useRef(streak);
  streakRef.current = streak;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const positionMsRef = useRef(positionMs);
  positionMsRef.current = positionMs;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const activeTrackRef = useRef(activeTrack);
  activeTrackRef.current = activeTrack;
  const activeQueueIdRef = useRef(activeQueueId);
  activeQueueIdRef.current = activeQueueId;
  const queueRef = useRef(queue);
  queueRef.current = queue;
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;
  const repeatModeRef = useRef(repeatMode);
  repeatModeRef.current = repeatMode;
  const playbackSessionIdRef = useRef(playbackSessionId);
  playbackSessionIdRef.current = playbackSessionId;
  const automixEnabledRef = useRef(automixEnabled);
  automixEnabledRef.current = automixEnabled;
  const crossfadeSecondsRef = useRef(crossfadeSeconds);
  crossfadeSecondsRef.current = crossfadeSeconds;

  const isJsdom = isJsdomEnvironment();
  usePlaybackTimer(isJsdom);
  usePlaybackSessionTracker();

  const recordRecentAutoplay = useCallback((trackId: string) => {
    const recent = recentAutoplayIdsRef.current;
    if (recent.has(trackId)) {
      recent.delete(trackId);
    }
    recent.add(trackId);
    if (recent.size > 40) {
      const oldest = recent.values().next().value;
      if (oldest) {
        recent.delete(oldest);
      }
    }
  }, []);

  const clearInflightAutoplay = useCallback(() => {
    if (autoplayPromiseRef.current) {
      autoplayPromiseRef.current.abortController.abort();
      autoplayPromiseRef.current = null;
    }
    autoplayCandidateRef.current = null;
  }, []);

  const ensureAutoplayCandidate = useCallback((track: TrackDto): Promise<QueueItem | null> => {
    const seedKey = getSeedKey(activeQueueIdRef.current, track.id, playbackSessionIdRef.current);
    if (!seedKey) {
      return Promise.resolve(null);
    }
    if (autoplayCandidateRef.current?.seedKey === seedKey) {
      return Promise.resolve(autoplayCandidateRef.current.item);
    }
    if (autoplayPromiseRef.current?.seedKey === seedKey) {
      return autoplayPromiseRef.current.promise;
    }

    if (autoplayPromiseRef.current) {
      autoplayPromiseRef.current.abortController.abort();
      autoplayPromiseRef.current = null;
    }

    const abortController = new AbortController();
    const queueTrackIds = new Set(queueRef.current.map((item) => item.track.id));
    const promise = pickRandomNextTrack({
      currentTrack: track,
      queueTrackIds,
      recentAutoplayIds: recentAutoplayIdsRef.current,
      signal: abortController.signal,
    })
      .then((picked) => {
        if (abortController.signal.aborted || !picked) {
          return null;
        }
        autoplayQueueCounterRef.current += 1;
        const item: QueueItem = {
          queueId: `${picked.id}::autoplay::${autoplayQueueCounterRef.current}`,
          track: picked,
        };
        const liveSeedKey = getSeedKey(
          activeQueueIdRef.current,
          activeTrackRef.current?.id,
          playbackSessionIdRef.current,
        );
        if (liveSeedKey === seedKey) {
          autoplayCandidateRef.current = { seedKey, item };
        }
        return item;
      })
      .catch(() => null)
      .finally(() => {
        if (autoplayPromiseRef.current?.seedKey === seedKey) {
          autoplayPromiseRef.current = null;
        }
      });

    autoplayPromiseRef.current = { seedKey, promise, abortController };
    return promise;
  }, []);

  const getDeck = useCallback(
    (index: 0 | 1): HTMLAudioElement | null => (index === 0 ? deck0Ref.current : deck1Ref.current),
    [],
  );

  const getActiveDeck = useCallback(
    (): HTMLAudioElement | null => getDeck(activeDeckIndexRef.current),
    [getDeck],
  );

  const getStandbyDeck = useCallback(
    (): HTMLAudioElement | null => getDeck(activeDeckIndexRef.current === 0 ? 1 : 0),
    [getDeck],
  );

  const clearCrossfadeInterval = useCallback(() => {
    if (crossfadeIntervalRef.current !== null) {
      window.clearInterval(crossfadeIntervalRef.current);
      crossfadeIntervalRef.current = null;
    }
  }, []);

  const cancelCrossfadeRamp = useCallback(() => {
    clearCrossfadeInterval();
    if (overlapStateRef.current) {
      stopAndClearDeck(getDeck(overlapStateRef.current.deckIndex), true);
      overlapStateRef.current = null;
    }
    const activeDeck = getActiveDeck();
    if (activeDeck) {
      activeDeck.volume = clampVolume(volumeRef.current, 0.8);
    }
  }, [clearCrossfadeInterval, getActiveDeck, getDeck]);

  const startOverlapFadeIn = useCallback(
    (
      nextTarget: { track: TrackDto; queueId: string; isAutoplay?: boolean },
      overlapMs: number,
      sourceTrackKey: string,
    ) => {
      const incomingDeckIndex: 0 | 1 = activeDeckIndexRef.current === 0 ? 1 : 0;
      const incomingDeck = getDeck(incomingDeckIndex);
      const outgoingDeck = getActiveDeck();
      if (!incomingDeck || !outgoingDeck || !nextTarget.track.audioUrl) {
        return false;
      }

      cancelCrossfadeRamp();

      if (incomingDeck.getAttribute('src') !== nextTarget.track.audioUrl) {
        incomingDeck.src = nextTarget.track.audioUrl;
      }
      try {
        incomingDeck.currentTime = 0;
      } catch {
        // Ignore before metadata is ready
      }

      incomingDeck.volume = 0;

      try {
        const playPromise = incomingDeck.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          void playPromise.catch(() => {
            if (overlapStateRef.current?.deckIndex === incomingDeckIndex) {
              cancelCrossfadeRamp();
            }
          });
        }
      } catch {
        return false;
      }

      const startedAtMs = monotonicNow();
      overlapStateRef.current = {
        deckIndex: incomingDeckIndex,
        target: nextTarget,
        overlapMs,
        startedAtMs,
        sourceTrackKey,
      };

      crossfadeIntervalRef.current = window.setInterval(() => {
        const overlap = overlapStateRef.current;
        if (!overlap || overlap.sourceTrackKey !== sourceTrackKey) {
          clearCrossfadeInterval();
          return;
        }

        const elapsedMs = monotonicNow() - overlap.startedAtMs;
        const inProgress = Math.min(1, Math.max(0, elapsedMs / overlap.overlapMs));
        const outProgress =
          Number.isFinite(outgoingDeck.duration) && outgoingDeck.duration > 0
            ? Math.min(
                1,
                Math.max(
                  0,
                  1 -
                    Math.max(0, (outgoingDeck.duration - outgoingDeck.currentTime) * 1000) /
                      overlap.overlapMs,
                ),
              )
            : inProgress;

        const liveMaster = clampVolume(volumeRef.current, 0.8);
        const { outGain } = computeEqualPowerGains(outProgress);
        const { inGain } = computeEqualPowerGains(inProgress);

        outgoingDeck.volume = liveMaster * outGain;
        incomingDeck.volume = liveMaster * inGain;

        if (inProgress >= 1 && outProgress >= 1) {
          clearCrossfadeInterval();
          incomingDeck.volume = liveMaster;
        }
      }, 50);

      return true;
    },
    [cancelCrossfadeRamp, clearCrossfadeInterval, getActiveDeck, getDeck],
  );

  const promoteOverlapToActive = useCallback(
    (manual: boolean) => {
      const overlap = overlapStateRef.current;
      if (!overlap) {
        return false;
      }

      overlapStateRef.current = null;
      clearCrossfadeInterval();

      const outgoingDeck = getActiveDeck();
      const incomingDeck = getDeck(overlap.deckIndex);
      stopAndClearDeck(outgoingDeck, true);

      if (!incomingDeck) {
        return false;
      }

      const liveMaster = clampVolume(volumeRef.current, 0.8);
      incomingDeck.volume = liveMaster;

      if (incomingDeck.paused && overlap.target.track.audioUrl) {
        try {
          const playPromise = incomingDeck.play();
          if (playPromise && typeof playPromise.catch === 'function') {
            void playPromise.catch(() => undefined);
          }
        } catch {
          // Ignore synchronous play failure; effect sync handles retry/error
        }
      }

      const carriedPosMs =
        Number.isFinite(incomingDeck.currentTime) && incomingDeck.currentTime > 0
          ? Math.round(incomingDeck.currentTime * 1000)
          : 0;
      const rawIncomingDurationMs =
        Number.isFinite(incomingDeck.duration) && incomingDeck.duration > 0
          ? Math.round(incomingDeck.duration * 1000)
          : undefined;

      activeDeckIndexRef.current = overlap.deckIndex;
      preactivatedNextQueueIdRef.current = overlap.target.queueId;
      preactivatedPositionMsRef.current = carriedPosMs > 0 ? carriedPosMs : null;
      lastAudioTimeUpdateMsRef.current = carriedPosMs;
      lastWallClockTickRef.current = monotonicNow();

      if (overlap.target.isAutoplay) {
        autoplayCandidateRef.current = null;
        recordRecentAutoplay(overlap.target.track.id);
        actions.autoplayAppendTrack(overlap.target.track, {
          manual,
          queueId: overlap.target.queueId,
        });
      } else {
        actions.next(manual);
      }

      if (carriedPosMs > 0) {
        actions.syncProgress(carriedPosMs, rawIncomingDurationMs, 0);
      }
      return true;
    },
    [actions, clearCrossfadeInterval, getActiveDeck, getDeck, recordRecentAutoplay],
  );

  const triggerEndOfQueueAutoplay = useCallback(
    async (manual: boolean) => {
      const currentTrack = activeTrackRef.current;
      if (!currentTrack) {
        return;
      }
      const seedKey = getSeedKey(
        activeQueueIdRef.current,
        currentTrack.id,
        playbackSessionIdRef.current,
      );
      if (!seedKey || autoplayTriggerGuardRef.current === seedKey) {
        return;
      }
      autoplayTriggerGuardRef.current = seedKey;

      const cachedItem =
        autoplayCandidateRef.current?.seedKey === seedKey
          ? autoplayCandidateRef.current.item
          : null;
      const candidate = cachedItem ?? (await ensureAutoplayCandidate(currentTrack));

      const liveSeedKey = getSeedKey(
        activeQueueIdRef.current,
        activeTrackRef.current?.id,
        playbackSessionIdRef.current,
      );
      if (liveSeedKey !== seedKey) {
        return;
      }

      autoplayCandidateRef.current = null;
      if (!candidate) {
        autoplayTriggerGuardRef.current = null;
        actions.next(manual);
        return;
      }

      recordRecentAutoplay(candidate.track.id);
      actions.autoplayAppendTrack(candidate.track, { manual, queueId: candidate.queueId });
    },
    [actions, ensureAutoplayCandidate, recordRecentAutoplay],
  );

  const handleDeckTimeUpdate = useCallback(
    (deckIndex: 0 | 1) => {
      if (deckIndex !== activeDeckIndexRef.current) {
        return;
      }
      const audio = getDeck(deckIndex);
      const currentTrack = activeTrackRef.current;
      if (!audio || !isPlayingRef.current || !currentTrack) {
        return;
      }

      if (!isJsdom && (audio.paused || audio.seeking || audio.readyState < 2)) {
        lastWallClockTickRef.current = null;
        return;
      }

      const currentMs = Math.round(audio.currentTime * 1000);
      const prevAudioMs = lastAudioTimeUpdateMsRef.current;
      const audioAdvanceMs = currentMs - prevAudioMs;
      const rawDurationMs =
        Number.isFinite(audio.duration) && audio.duration > 0
          ? Math.round(audio.duration * 1000)
          : undefined;

      const now = monotonicNow();
      const prevTick = lastWallClockTickRef.current;
      lastWallClockTickRef.current = now;
      const elapsedWallMs =
        prevTick !== null ? Math.max(0, Math.min(1_500, Math.round(now - prevTick))) : 0;

      lastAudioTimeUpdateMsRef.current = currentMs;
      actions.syncProgress(currentMs, rawDurationMs, elapsedWallMs);

      if (!isJsdom && elapsedWallMs > 0 && audioAdvanceMs > 0 && audioAdvanceMs <= 2_500) {
        streakRef.current?.recordPlaybackDeltaMs(elapsedWallMs);
      }

      // Pre-fetch random autoplay candidate near the end of the final track
      const effectiveDurationMs = rawDurationMs ?? currentTrack.durationMs;
      const remainingMs = Math.max(0, effectiveDurationMs - currentMs);
      const isAtQueueEnd =
        repeatModeRef.current === 'off' &&
        queueRef.current.length > 0 &&
        activeIndexRef.current >= queueRef.current.length - 1;
      const prefetchWindowMs = Math.max(15_000, crossfadeSecondsRef.current * 1000 + 6_000);

      if (
        !isJsdom &&
        isAtQueueEnd &&
        (effectiveDurationMs <= 20_000 || remainingMs <= prefetchWindowMs)
      ) {
        void ensureAutoplayCandidate(currentTrack);
      }

      // Automix standby preload & crossfade trigger (real browser only)
      if (!isJsdom && automixEnabledRef.current) {
        if (effectiveDurationMs > 3_500) {
          const currentSeedKey = getSeedKey(
            activeQueueIdRef.current,
            currentTrack.id,
            playbackSessionIdRef.current,
          );
          const queueNext = getNextAutoAdvanceTrack(
            queueRef.current,
            activeIndexRef.current,
            repeatModeRef.current,
          );
          const prefetchedNext =
            !queueNext && isAtQueueEnd && autoplayCandidateRef.current?.seedKey === currentSeedKey
              ? { ...autoplayCandidateRef.current.item, isAutoplay: true }
              : null;
          const nextTarget = queueNext ?? prefetchedNext;
          const standbyDeck = getStandbyDeck();

          if (nextTarget?.track.audioUrl && standbyDeck && !overlapStateRef.current) {
            const targetCrossfadeMs = crossfadeSecondsRef.current * 1000;
            const preloadWindowMs = Math.max(12_000, targetCrossfadeMs + 3_000);

            if (
              remainingMs <= preloadWindowMs &&
              standbyDeck.getAttribute('src') !== nextTarget.track.audioUrl
            ) {
              standbyDeck.preload = 'auto';
              standbyDeck.src = nextTarget.track.audioUrl;
              standbyDeck.volume = 0;
            }

            const effectiveCrossfadeMs = Math.min(
              targetCrossfadeMs,
              Math.floor(Math.max(0, effectiveDurationMs - 2_000) / 2),
            );
            const sourceKey =
              currentSeedKey ??
              `${activeQueueIdRef.current ?? currentTrack.id}::${currentTrack.id}`;

            if (
              effectiveCrossfadeMs >= 500 &&
              remainingMs > 250 &&
              remainingMs <= effectiveCrossfadeMs &&
              crossfadeTriggeredSessionRef.current !== sourceKey
            ) {
              crossfadeTriggeredSessionRef.current = sourceKey;
              startOverlapFadeIn(nextTarget, effectiveCrossfadeMs, sourceKey);
            }
          }
        }
      }
    },
    [actions, ensureAutoplayCandidate, getDeck, getStandbyDeck, isJsdom, startOverlapFadeIn],
  );

  const handleDeckLoadedMetadata = useCallback(
    (deckIndex: 0 | 1) => {
      if (deckIndex !== activeDeckIndexRef.current) {
        return;
      }
      const audio = getDeck(deckIndex);
      if (!audio) {
        return;
      }
      const pendingMs = pendingSeekOnReadyMsRef.current;
      if (pendingMs !== null && pendingMs > 0) {
        pendingSeekOnReadyMsRef.current = null;
        const maxSeconds =
          Number.isFinite(audio.duration) && audio.duration > 0 ? audio.duration : pendingMs / 1000;
        const targetSeconds = Math.min(maxSeconds, Math.max(0, pendingMs / 1000));
        lastAudioTimeUpdateMsRef.current = Math.round(targetSeconds * 1000);
        try {
          audio.currentTime = targetSeconds;
        } catch {
          // Ignore if browser media element is not yet seekable
        }
      }
    },
    [getDeck],
  );

  const handleDeckPlaying = useCallback((deckIndex: 0 | 1) => {
    if (deckIndex !== activeDeckIndexRef.current) {
      return;
    }
    const audio = deckIndex === 0 ? deck0Ref.current : deck1Ref.current;
    if (audio && pendingSeekOnReadyMsRef.current !== null && audio.readyState >= 1) {
      const targetSeconds = pendingSeekOnReadyMsRef.current / 1000;
      pendingSeekOnReadyMsRef.current = null;
      try {
        audio.currentTime = targetSeconds;
      } catch {
        // Ignore seek errors before media is ready
      }
    }
    lastWallClockTickRef.current = monotonicNow();
    if (audio) {
      lastAudioTimeUpdateMsRef.current = Math.round(audio.currentTime * 1000);
    }
  }, []);

  const handleDeckPauseOrStall = useCallback((deckIndex: 0 | 1) => {
    if (deckIndex !== activeDeckIndexRef.current) {
      return;
    }
    lastWallClockTickRef.current = null;
    streakRef.current?.releaseActivePlaybackLease();
  }, []);

  const handleDeckSeeking = useCallback((deckIndex: 0 | 1) => {
    if (deckIndex !== activeDeckIndexRef.current) {
      return;
    }
    lastWallClockTickRef.current = null;
  }, []);

  const handleDeckSeeked = useCallback(
    (deckIndex: 0 | 1) => {
      if (deckIndex !== activeDeckIndexRef.current) {
        return;
      }
      const audio = deckIndex === 0 ? deck0Ref.current : deck1Ref.current;
      if (audio) {
        lastAudioTimeUpdateMsRef.current = Math.round(audio.currentTime * 1000);
        const overlap = overlapStateRef.current;
        if (
          overlap &&
          Number.isFinite(audio.duration) &&
          audio.duration > 0 &&
          (audio.duration - audio.currentTime) * 1000 > overlap.overlapMs + 500
        ) {
          cancelCrossfadeRamp();
          crossfadeTriggeredSessionRef.current = null;
        }
      }
      lastWallClockTickRef.current = isPlayingRef.current && !audio?.paused ? monotonicNow() : null;
    },
    [cancelCrossfadeRamp],
  );

  const handleDeckEnded = useCallback(
    (deckIndex: 0 | 1) => {
      // If a short standby overlap track ended before Track A finished, cancel standby cleanly.
      if (deckIndex === overlapStateRef.current?.deckIndex) {
        cancelCrossfadeRamp();
        return;
      }

      if (deckIndex !== activeDeckIndexRef.current || !activeTrackRef.current) {
        return;
      }
      lastAudioTimeUpdateMsRef.current = 0;
      lastWallClockTickRef.current = null;
      streakRef.current?.releaseActivePlaybackLease();

      const currentSeedKey = getSeedKey(
        activeQueueIdRef.current,
        activeTrackRef.current.id,
        playbackSessionIdRef.current,
      );
      if (
        overlapStateRef.current &&
        overlapStateRef.current.sourceTrackKey === currentSeedKey &&
        promoteOverlapToActive(false)
      ) {
        return;
      }

      const isAtQueueEnd =
        repeatModeRef.current === 'off' &&
        queueRef.current.length > 0 &&
        activeIndexRef.current >= queueRef.current.length - 1;

      if (isAtQueueEnd) {
        void triggerEndOfQueueAutoplay(false);
        return;
      }

      actions.next(false);
    },
    [actions, cancelCrossfadeRamp, promoteOverlapToActive, triggerEndOfQueueAutoplay],
  );

  const handleDeckError = useCallback(
    (deckIndex: 0 | 1) => {
      if (deckIndex === overlapStateRef.current?.deckIndex) {
        cancelCrossfadeRamp();
        return;
      }
      if (deckIndex !== activeDeckIndexRef.current) {
        return;
      }
      const audio = getDeck(deckIndex);
      const currentTrack = activeTrackRef.current;
      if (!audio || !audio.getAttribute('src') || !currentTrack?.audioUrl) {
        return;
      }
      if (isPlayingRef.current) {
        lastWallClockTickRef.current = null;
        streakRef.current?.releaseActivePlaybackLease();
        cancelCrossfadeRamp();
        actions.pause();
        notify.error(`Unable to play "${currentTrack.title}". Audio source unavailable.`);
      }
    },
    [actions, cancelCrossfadeRamp, getDeck],
  );

  const deck1CleanupRef = useRef<(() => void) | null>(null);

  // Lazily instantiate Deck 1 (`new Audio()`) in real browsers when Automix is enabled
  useEffect(() => {
    if (isJsdom || !automixEnabled || deck1Ref.current) {
      return;
    }

    const secondaryAudio = new Audio();
    secondaryAudio.preload = 'auto';
    deck1Ref.current = secondaryAudio;

    const onPlaying = () => handleDeckPlaying(1);
    const onPauseOrStall = () => handleDeckPauseOrStall(1);
    const onSeeking = () => handleDeckSeeking(1);
    const onSeeked = () => handleDeckSeeked(1);
    const onTimeUpdate = () => handleDeckTimeUpdate(1);
    const onEnded = () => handleDeckEnded(1);
    const onError = () => handleDeckError(1);

    secondaryAudio.addEventListener('playing', onPlaying);
    secondaryAudio.addEventListener('pause', onPauseOrStall);
    secondaryAudio.addEventListener('waiting', onPauseOrStall);
    secondaryAudio.addEventListener('stalled', onPauseOrStall);
    secondaryAudio.addEventListener('seeking', onSeeking);
    secondaryAudio.addEventListener('seeked', onSeeked);
    secondaryAudio.addEventListener('timeupdate', onTimeUpdate);
    secondaryAudio.addEventListener('ended', onEnded);
    secondaryAudio.addEventListener('error', onError);

    deck1CleanupRef.current = () => {
      secondaryAudio.removeEventListener('playing', onPlaying);
      secondaryAudio.removeEventListener('pause', onPauseOrStall);
      secondaryAudio.removeEventListener('waiting', onPauseOrStall);
      secondaryAudio.removeEventListener('stalled', onPauseOrStall);
      secondaryAudio.removeEventListener('seeking', onSeeking);
      secondaryAudio.removeEventListener('seeked', onSeeked);
      secondaryAudio.removeEventListener('timeupdate', onTimeUpdate);
      secondaryAudio.removeEventListener('ended', onEnded);
      secondaryAudio.removeEventListener('error', onError);
    };
  }, [
    automixEnabled,
    handleDeckEnded,
    handleDeckError,
    handleDeckPauseOrStall,
    handleDeckPlaying,
    handleDeckSeeked,
    handleDeckSeeking,
    handleDeckTimeUpdate,
    isJsdom,
  ]);

  // Cancel active fade-out cleanly if Automix is turned off mid-crossfade
  useEffect(() => {
    if (!automixEnabled || crossfadeSeconds === 0) {
      cancelCrossfadeRamp();
    }
  }, [automixEnabled, cancelCrossfadeRamp, crossfadeSeconds]);

  // Register manual Next handler (promote active overlap immediately or continue into random autoplay)
  useEffect(() => {
    if (!registerAutoplayNextHandler) {
      return;
    }
    registerAutoplayNextHandler((manual) => {
      const currentSeedKey = getSeedKey(
        activeQueueIdRef.current,
        activeTrackRef.current?.id,
        playbackSessionIdRef.current,
      );
      if (
        overlapStateRef.current &&
        overlapStateRef.current.sourceTrackKey === currentSeedKey &&
        promoteOverlapToActive(manual)
      ) {
        return true;
      }
      const isAtQueueEnd =
        repeatModeRef.current === 'off' &&
        queueRef.current.length > 0 &&
        activeIndexRef.current >= queueRef.current.length - 1;
      if (!isAtQueueEnd || !activeTrackRef.current) {
        return false;
      }
      void triggerEndOfQueueAutoplay(manual);
      return true;
    });
    return () => {
      registerAutoplayNextHandler(null);
    };
  }, [promoteOverlapToActive, registerAutoplayNextHandler, triggerEndOfQueueAutoplay]);

  // Cleanup secondary deck and timers on unmount
  useEffect(() => {
    return () => {
      clearInflightAutoplay();
      cancelCrossfadeRamp();
      deck1CleanupRef.current?.();
      deck1CleanupRef.current = null;
      stopAndClearDeck(deck1Ref.current, true);
      deck1Ref.current = null;
    };
  }, [cancelCrossfadeRamp, clearInflightAutoplay]);

  // Synchronize master HTML5 <audio> volume on active deck (and scale during crossfade via ref)
  useEffect(() => {
    const activeAudio = getActiveDeck();
    if (!activeAudio) {
      return;
    }
    if (crossfadeIntervalRef.current === null && !overlapStateRef.current) {
      activeAudio.volume = clampVolume(volume, 0.8);
    }
  }, [getActiveDeck, volume]);

  // Synchronize track src & session resets on the active deck (respecting pre-started Automix overlap)
  useEffect(() => {
    const nextKey = activeTrack
      ? `${activeQueueId ?? activeTrack.id}::${playbackSessionId ?? ''}`
      : null;
    if (lastBoundTrackKeyRef.current === nextKey) {
      return;
    }
    lastBoundTrackKeyRef.current = nextKey;
    crossfadeTriggeredSessionRef.current = null;
    autoplayTriggerGuardRef.current = null;
    clearInflightAutoplay();
    lastAudioTimeUpdateMsRef.current = preactivatedPositionMsRef.current ?? 0;
    lastWallClockTickRef.current = isPlaying ? monotonicNow() : null;

    if (
      activeQueueId &&
      preactivatedNextQueueIdRef.current &&
      preactivatedNextQueueIdRef.current === activeQueueId
    ) {
      preactivatedNextQueueIdRef.current = null;
      return;
    }

    preactivatedNextQueueIdRef.current = null;
    preactivatedPositionMsRef.current = null;
    cancelCrossfadeRamp();

    const activeAudio = getActiveDeck();
    if (!activeAudio) {
      return;
    }

    if (!activeTrack?.audioUrl) {
      stopAndClearDeck(activeAudio, true);
      return;
    }

    const currentSrcAttr = activeAudio.getAttribute('src');
    const restoredPositionMs = positionMsRef.current;
    if (currentSrcAttr !== activeTrack.audioUrl) {
      if (restoredPositionMs > 0) {
        lastAudioTimeUpdateMsRef.current = restoredPositionMs;
        pendingSeekOnReadyMsRef.current = restoredPositionMs;
        activeAudio.src = activeTrack.audioUrl;
        try {
          activeAudio.currentTime = restoredPositionMs / 1000;
          if (activeAudio.readyState >= 1) {
            pendingSeekOnReadyMsRef.current = null;
          }
        } catch {
          // Wait for loadedmetadata before seeking
        }
      } else {
        pendingSeekOnReadyMsRef.current = null;
        activeAudio.src = activeTrack.audioUrl;
      }
    } else {
      pendingSeekOnReadyMsRef.current = null;
      try {
        activeAudio.currentTime = restoredPositionMs > 0 ? restoredPositionMs / 1000 : 0;
      } catch {
        // Ignore currentTime updates before media is seekable
      }
    }
  }, [
    activeQueueId,
    activeTrack,
    cancelCrossfadeRamp,
    clearInflightAutoplay,
    getActiveDeck,
    isJsdom,
    isPlaying,
    playbackSessionId,
  ]);

  // Synchronize play / pause state with activeDeck.play() / activeDeck.pause()
  useEffect(() => {
    const audio = getActiveDeck();
    if (!audio) {
      return;
    }

    if (!isPlaying || !activeTrack) {
      lastWallClockTickRef.current = null;
      streakRef.current?.releaseActivePlaybackLease();
      cancelCrossfadeRamp();
      audio.pause();
      return;
    }

    if (!activeTrack.audioUrl) {
      actions.pause();
      notify.info(`"${activeTrack.title}" does not have an audio file yet.`);
      return;
    }

    lastWallClockTickRef.current = monotonicNow();

    // JSDOM does not implement real media decoding unless a test explicitly stubs audio.play
    const hasCustomPlayStub = !isJsdom || Object.prototype.hasOwnProperty.call(audio, 'play');
    if (!hasCustomPlayStub) {
      return;
    }

    let cancelled = false;
    try {
      const maybePromise = audio.play();
      if (maybePromise && typeof maybePromise.catch === 'function') {
        void maybePromise.catch((err: unknown) => {
          if (cancelled) {
            return;
          }
          const errName = err instanceof Error ? err.name : '';
          if (errName === 'AbortError') {
            return;
          }
          actions.pause();
          notify.error('Playback could not start. Click Play to try again.');
        });
      }
    } catch {
      actions.pause();
      notify.error('Playback could not start in this browser.');
    }

    return () => {
      cancelled = true;
    };
  }, [
    actions,
    activeQueueId,
    activeTrack,
    cancelCrossfadeRamp,
    clearInflightAutoplay,
    getActiveDeck,
    isJsdom,
    isPlaying,
    playbackSessionId,
  ]);

  // Synchronize out-of-band seeks (slider / previous restart) to activeDeck.currentTime
  useEffect(() => {
    const audio = getActiveDeck();
    if (!audio || !activeTrack?.audioUrl) {
      return;
    }
    if (preactivatedPositionMsRef.current !== null) {
      if (positionMs === preactivatedPositionMsRef.current) {
        preactivatedPositionMsRef.current = null;
        return;
      }
      if (positionMs === 0) {
        return;
      }
      preactivatedPositionMsRef.current = null;
    }
    const deltaFromAudio = Math.abs(positionMs - lastAudioTimeUpdateMsRef.current);
    if (deltaFromAudio > 600 || (positionMs === 0 && lastAudioTimeUpdateMsRef.current > 0)) {
      lastAudioTimeUpdateMsRef.current = positionMs;
      if (audio.readyState < 1 && positionMs > 0) {
        pendingSeekOnReadyMsRef.current = positionMs;
      } else {
        pendingSeekOnReadyMsRef.current = null;
      }
      try {
        audio.currentTime = positionMs / 1000;
      } catch {
        // Ignore seek before metadata is loaded
      }
    }
  }, [activeTrack, getActiveDeck, positionMs]);

  return (
    <audio
      ref={deck0Ref}
      preload="metadata"
      aria-hidden="true"
      className="hidden"
      onLoadedMetadata={() => handleDeckLoadedMetadata(0)}
      onPlaying={() => handleDeckPlaying(0)}
      onPause={() => handleDeckPauseOrStall(0)}
      onWaiting={() => handleDeckPauseOrStall(0)}
      onStalled={() => handleDeckPauseOrStall(0)}
      onSeeking={() => handleDeckSeeking(0)}
      onSeeked={() => handleDeckSeeked(0)}
      onTimeUpdate={() => handleDeckTimeUpdate(0)}
      onEnded={() => handleDeckEnded(0)}
      onError={() => handleDeckError(0)}
    />
  );
}
