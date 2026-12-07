import { useEffect, useRef } from 'react';
import { notify } from '../../../shared/components/Toast.js';
import { usePlayerActions, usePlayerProgress, usePlayerState } from '../context/PlayerContext.js';
import { usePlaybackSessionTracker } from '../hooks/usePlaybackSessionTracker.js';
import { usePlaybackTimer } from '../hooks/usePlaybackTimer.js';
import { clampVolume } from '../reducer/playerReducer.js';

function isJsdomEnvironment(): boolean {
  return typeof navigator !== 'undefined' && /jsdom/i.test(navigator.userAgent);
}

function monotonicNow(): number {
  return typeof globalThis.performance?.now === 'function'
    ? globalThis.performance.now()
    : Date.now();
}

/**
 * Runtime audio engine mounted inside PlayerProvider & AuthSessionProvider.
 * Owns the HTML5 `<audio>` element, volume/seek/play/pause synchronization,
 * JSDOM fallback ticking, and Guest + User playCount/history threshold tracking.
 */
export function PlayerRuntime() {
  const { activeTrack, activeQueueId, playbackSessionId, isPlaying, volume } = usePlayerState();
  const { positionMs } = usePlayerProgress();
  const actions = usePlayerActions();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastAudioTimeUpdateMsRef = useRef<number>(0);
  const lastWallClockTickRef = useRef<number | null>(null);
  const lastBoundTrackKeyRef = useRef<string | null>(null);

  const isJsdom = isJsdomEnvironment();
  usePlaybackTimer(isJsdom);
  usePlaybackSessionTracker();

  // Synchronize HTML5 <audio> volume
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }
    audio.volume = clampVolume(volume, 0.8);
  }, [volume]);

  // Synchronize track src & session resets (never autoplay unless isPlaying is true)
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    const nextKey = activeTrack
      ? `${activeQueueId ?? activeTrack.id}::${playbackSessionId ?? ''}`
      : null;
    if (lastBoundTrackKeyRef.current === nextKey) {
      return;
    }
    lastBoundTrackKeyRef.current = nextKey;
    lastAudioTimeUpdateMsRef.current = 0;
    lastWallClockTickRef.current = isPlaying ? monotonicNow() : null;

    if (!activeTrack?.audioUrl) {
      audio.pause();
      audio.removeAttribute('src');
      if (!isJsdom && typeof audio.load === 'function') {
        audio.load();
      }
      return;
    }

    const currentSrcAttr = audio.getAttribute('src');
    if (currentSrcAttr !== activeTrack.audioUrl) {
      audio.src = activeTrack.audioUrl;
    } else {
      try {
        audio.currentTime = 0;
      } catch {
        // Ignore currentTime updates before media is seekable
      }
    }
  }, [activeQueueId, activeTrack, isJsdom, isPlaying, playbackSessionId]);

  // Synchronize play / pause state with audio.play() / audio.pause()
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) {
      return;
    }

    if (!isPlaying || !activeTrack) {
      lastWallClockTickRef.current = null;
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
  }, [actions, activeQueueId, activeTrack, isJsdom, isPlaying, playbackSessionId]);

  // Synchronize out-of-band seeks (slider / previous restart) to <audio>.currentTime
  useEffect(() => {
    const audio = audioRef.current;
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
  }, [activeTrack, positionMs]);

  const handleTimeUpdate = () => {
    const audio = audioRef.current;
    if (!audio || !isPlaying || !activeTrack) {
      return;
    }

    const currentMs = Math.round(audio.currentTime * 1000);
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
  };

  const handleEnded = () => {
    if (!activeTrack) {
      return;
    }
    lastAudioTimeUpdateMsRef.current = 0;
    lastWallClockTickRef.current = null;
    actions.next(false);
  };

  const handleError = () => {
    const audio = audioRef.current;
    if (!audio || !audio.getAttribute('src') || !activeTrack?.audioUrl) {
      return;
    }
    if (isPlaying) {
      actions.pause();
      notify.error(`Unable to play "${activeTrack.title}". Audio source unavailable.`);
    }
  };

  return (
    <audio
      ref={audioRef}
      preload="metadata"
      aria-hidden="true"
      className="hidden"
      onTimeUpdate={handleTimeUpdate}
      onEnded={handleEnded}
      onError={handleError}
    />
  );
}
