import type { TrackDto } from '@melofy/shared';
import { useCallback, useEffect, useRef } from 'react';
import { notify } from '../../../shared/components/Toast.js';
import { useOptionalMusicStreak } from '../../streak/context/MusicStreakContext.js';
import {
  computeEqualPowerGains,
  useOptionalPlaybackPreferences,
} from '../context/PlaybackPreferencesContext.js';
import { usePlayerActions, usePlayerProgress, usePlayerState } from '../context/PlayerContext.js';
import { usePlaybackSessionTracker } from '../hooks/usePlaybackSessionTracker.js';
import { usePlaybackTimer } from '../hooks/usePlaybackTimer.js';
import { clampVolume } from '../reducer/playerReducer.js';
import type { QueueItem, RepeatMode } from '../types/player.types.js';

function isJsdomEnvironment(): boolean {
  return typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
}

function monotonicNow(): number {
  return typeof globalThis.performance?.now === 'function'
    ? globalThis.performance.now()
    : Date.now();
}

function getNextAutoAdvanceTrack(
  queue: readonly QueueItem[],
  activeIndex: number,
  repeatMode: RepeatMode,
): { track: TrackDto; queueId: string } | null {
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
  const crossfadeOutgoingDeckRef = useRef<HTMLAudioElement | null>(null);
  const preactivatedNextQueueIdRef = useRef<string | null>(null);

  const streakRef = useRef(streak);
  streakRef.current = streak;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const isPlayingRef = useRef(isPlaying);
  isPlayingRef.current = isPlaying;
  const activeTrackRef = useRef(activeTrack);
  activeTrackRef.current = activeTrack;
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

  const cancelCrossfadeRamp = useCallback(() => {
    if (crossfadeIntervalRef.current !== null) {
      window.clearInterval(crossfadeIntervalRef.current);
      crossfadeIntervalRef.current = null;
    }
    if (crossfadeOutgoingDeckRef.current) {
      stopAndClearDeck(crossfadeOutgoingDeckRef.current, true);
      crossfadeOutgoingDeckRef.current = null;
    }
    const activeDeck = getActiveDeck();
    if (activeDeck) {
      activeDeck.volume = clampVolume(volumeRef.current, 0.8);
    }
  }, [getActiveDeck]);

  const beginCrossfadeOrGaplessTransition = useCallback(
    (nextTarget: { track: TrackDto; queueId: string }, durationMs: number) => {
      const incomingDeck = getStandbyDeck();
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

      const masterVol = clampVolume(volumeRef.current, 0.8);
      const useCrossfade = durationMs >= 500;
      incomingDeck.volume = useCrossfade ? 0 : masterVol;

      const nextDeckIndex: 0 | 1 = activeDeckIndexRef.current === 0 ? 1 : 0;

      try {
        const playPromise = incomingDeck.play();
        if (playPromise && typeof playPromise.catch === 'function') {
          void playPromise.catch(() => {
            if (activeDeckIndexRef.current === nextDeckIndex) {
              incomingDeck.volume = clampVolume(volumeRef.current, 0.8);
            }
          });
        }
      } catch {
        return false;
      }

      activeDeckIndexRef.current = nextDeckIndex;
      preactivatedNextQueueIdRef.current = nextTarget.queueId;
      lastAudioTimeUpdateMsRef.current = 0;
      lastWallClockTickRef.current = monotonicNow();

      actions.next(false);

      if (!useCrossfade) {
        stopAndClearDeck(outgoingDeck, true);
        incomingDeck.volume = masterVol;
        return true;
      }

      crossfadeOutgoingDeckRef.current = outgoingDeck;
      const startedAt = monotonicNow();

      crossfadeIntervalRef.current = window.setInterval(() => {
        const elapsed = monotonicNow() - startedAt;
        const progress = Math.min(1, elapsed / durationMs);
        const liveMaster = clampVolume(volumeRef.current, 0.8);
        const { outGain, inGain } = computeEqualPowerGains(progress);

        outgoingDeck.volume = liveMaster * outGain;
        incomingDeck.volume = liveMaster * inGain;

        if (progress >= 1) {
          if (crossfadeIntervalRef.current !== null) {
            window.clearInterval(crossfadeIntervalRef.current);
            crossfadeIntervalRef.current = null;
          }
          stopAndClearDeck(outgoingDeck, true);
          if (crossfadeOutgoingDeckRef.current === outgoingDeck) {
            crossfadeOutgoingDeckRef.current = null;
          }
          incomingDeck.volume = liveMaster;
        }
      }, 50);

      return true;
    },
    [actions, cancelCrossfadeRamp, getActiveDeck, getStandbyDeck],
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

      // Automix standby preload & crossfade trigger (real browser only)
      if (!isJsdom && automixEnabledRef.current) {
        const effectiveDurationMs = rawDurationMs ?? currentTrack.durationMs;
        if (effectiveDurationMs > 3_500) {
          const remainingMs = Math.max(0, effectiveDurationMs - currentMs);
          const nextTarget = getNextAutoAdvanceTrack(
            queueRef.current,
            activeIndexRef.current,
            repeatModeRef.current,
          );
          const standbyDeck = getStandbyDeck();

          if (
            nextTarget?.track.audioUrl &&
            standbyDeck &&
            crossfadeOutgoingDeckRef.current !== standbyDeck
          ) {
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
            const sessionKey = playbackSessionIdRef.current ?? currentTrack.id;

            if (
              effectiveCrossfadeMs >= 500 &&
              remainingMs > 250 &&
              remainingMs <= effectiveCrossfadeMs &&
              crossfadeTriggeredSessionRef.current !== sessionKey
            ) {
              crossfadeTriggeredSessionRef.current = sessionKey;
              beginCrossfadeOrGaplessTransition(nextTarget, effectiveCrossfadeMs);
            }
          }
        }
      }
    },
    [actions, beginCrossfadeOrGaplessTransition, getDeck, getStandbyDeck, isJsdom],
  );

  const handleDeckPlaying = useCallback((deckIndex: 0 | 1) => {
    if (deckIndex !== activeDeckIndexRef.current) {
      return;
    }
    const audio = deckIndex === 0 ? deck0Ref.current : deck1Ref.current;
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

  const handleDeckSeeked = useCallback((deckIndex: 0 | 1) => {
    if (deckIndex !== activeDeckIndexRef.current) {
      return;
    }
    const audio = deckIndex === 0 ? deck0Ref.current : deck1Ref.current;
    if (audio) {
      lastAudioTimeUpdateMsRef.current = Math.round(audio.currentTime * 1000);
    }
    lastWallClockTickRef.current = isPlayingRef.current && !audio?.paused ? monotonicNow() : null;
  }, []);

  const handleDeckEnded = useCallback(
    (deckIndex: 0 | 1) => {
      if (deckIndex !== activeDeckIndexRef.current || !activeTrackRef.current) {
        return;
      }
      lastAudioTimeUpdateMsRef.current = 0;
      lastWallClockTickRef.current = null;
      streakRef.current?.releaseActivePlaybackLease();

      // Gapless Automix transition when crossfadeSeconds === 0
      if (!isJsdom && automixEnabledRef.current && crossfadeSecondsRef.current === 0) {
        const nextTarget = getNextAutoAdvanceTrack(
          queueRef.current,
          activeIndexRef.current,
          repeatModeRef.current,
        );
        if (nextTarget && beginCrossfadeOrGaplessTransition(nextTarget, 0)) {
          return;
        }
      }

      actions.next(false);
    },
    [actions, beginCrossfadeOrGaplessTransition, isJsdom],
  );

  const handleDeckError = useCallback(
    (deckIndex: 0 | 1) => {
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

  // Cleanup secondary deck and timers on unmount
  useEffect(() => {
    return () => {
      cancelCrossfadeRamp();
      deck1CleanupRef.current?.();
      deck1CleanupRef.current = null;
      stopAndClearDeck(deck1Ref.current, true);
      deck1Ref.current = null;
    };
  }, [cancelCrossfadeRamp]);

  // Synchronize master HTML5 <audio> volume on active deck (and scale during crossfade via ref)
  useEffect(() => {
    const activeAudio = getActiveDeck();
    if (!activeAudio) {
      return;
    }
    if (crossfadeIntervalRef.current === null) {
      activeAudio.volume = clampVolume(volume, 0.8);
    }
  }, [getActiveDeck, volume]);

  // Synchronize track src & session resets on the active deck (respecting pre-started Automix transitions)
  useEffect(() => {
    const nextKey = activeTrack
      ? `${activeQueueId ?? activeTrack.id}::${playbackSessionId ?? ''}`
      : null;
    if (lastBoundTrackKeyRef.current === nextKey) {
      return;
    }
    lastBoundTrackKeyRef.current = nextKey;
    crossfadeTriggeredSessionRef.current = null;
    lastAudioTimeUpdateMsRef.current = 0;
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
    if (currentSrcAttr !== activeTrack.audioUrl) {
      activeAudio.src = activeTrack.audioUrl;
    } else {
      try {
        activeAudio.currentTime = 0;
      } catch {
        // Ignore currentTime updates before media is seekable
      }
    }
  }, [
    activeQueueId,
    activeTrack,
    cancelCrossfadeRamp,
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
    const deltaFromAudio = Math.abs(positionMs - lastAudioTimeUpdateMsRef.current);
    if (deltaFromAudio > 600 || (positionMs === 0 && lastAudioTimeUpdateMsRef.current > 0)) {
      lastAudioTimeUpdateMsRef.current = positionMs;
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
