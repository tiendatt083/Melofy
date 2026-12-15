import type { TrackDto } from '@melofy/shared';
import {
  INITIAL_PLAYER_STATE,
  PREVIOUS_RESTART_THRESHOLD_MS,
  type PlayerAction,
  type PlayerState,
  type QueueItem,
  type RepeatMode,
} from '../types/player.types.js';

const REPEAT_CYCLE_ORDER: readonly RepeatMode[] = ['off', 'all', 'one'];

export function isValidPlayableTrack(track: TrackDto | null | undefined): track is TrackDto {
  return Boolean(
    track &&
    typeof track.id === 'string' &&
    track.id.trim().length > 0 &&
    Number.isFinite(track.durationMs) &&
    track.durationMs > 0,
  );
}

export function clampVolume(volume: number, fallback: number): number {
  if (!Number.isFinite(volume)) {
    return fallback;
  }
  return Math.min(1, Math.max(0, volume));
}

export function clampPosition(
  positionMs: number,
  durationMs: number,
  fallback: number = 0,
): number {
  const safeDuration = Number.isFinite(durationMs) && durationMs > 0 ? durationMs : 0;
  if (!Number.isFinite(positionMs)) {
    return Math.min(safeDuration, Math.max(0, fallback));
  }
  return Math.min(safeDuration, Math.max(0, positionMs));
}

function allocateQueueId(trackId: string, usedIds: Set<string>, preferredId?: string): string {
  if (preferredId && preferredId.trim().length > 0 && !usedIds.has(preferredId)) {
    usedIds.add(preferredId);
    return preferredId;
  }
  let counter = 1;
  while (usedIds.has(`${trackId}::${counter}`)) {
    counter += 1;
  }
  const generated = `${trackId}::${counter}`;
  usedIds.add(generated);
  return generated;
}

function buildQueueItems(
  tracks: readonly TrackDto[],
  preferredQueueIds?: readonly string[],
): QueueItem[] {
  const usedIds = new Set<string>();
  const items: QueueItem[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    const track = tracks[i];
    if (!isValidPlayableTrack(track)) {
      continue;
    }
    const queueId = allocateQueueId(track.id, usedIds, preferredQueueIds?.[i]);
    items.push({ queueId, track });
  }
  return items;
}

function createDeterministicRng(seedSource: string): () => number {
  let hash = 2166136261;
  for (let i = 0; i < seedSource.length; i += 1) {
    hash ^= seedSource.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return () => {
    hash += 0x6d2b79f5;
    let t = Math.imul(hash ^ (hash >>> 15), 1 | hash);
    t ^= t + Math.imul(t ^ (t >>> 7), 61 | t);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleQueueItems(items: readonly QueueItem[], random?: () => number): QueueItem[] {
  const copy = [...items];
  const rng = random ?? createDeterministicRng(items.map((item) => item.queueId).join('|'));
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const raw = rng();
    const bounded = Number.isFinite(raw) ? Math.min(0.999999999, Math.max(0, raw)) : 0;
    const j = Math.floor(bounded * (i + 1));
    const current = copy[i];
    const swapWith = copy[j];
    if (current && swapWith) {
      copy[i] = swapWith;
      copy[j] = current;
    }
  }
  return copy;
}

function buildShuffledQueue(
  canonicalOrder: readonly QueueItem[],
  activeQueueId: string | null,
  options?: { random?: () => number; shuffledOrder?: readonly string[] },
): { queue: QueueItem[]; activeIndex: number } {
  if (canonicalOrder.length === 0) {
    return { queue: [], activeIndex: -1 };
  }

  const activeItem = activeQueueId
    ? canonicalOrder.find((item) => item.queueId === activeQueueId)
    : undefined;

  if (!activeItem) {
    const shuffled = shuffleQueueItems(canonicalOrder, options?.random);
    return { queue: shuffled, activeIndex: -1 };
  }

  const others = canonicalOrder.filter((item) => item.queueId !== activeItem.queueId);

  if (options?.shuffledOrder && options.shuffledOrder.length > 0) {
    const byId = new Map(others.map((item) => [item.queueId, item]));
    const ordered: QueueItem[] = [];
    for (const id of options.shuffledOrder) {
      const match = byId.get(id);
      if (match) {
        ordered.push(match);
        byId.delete(id);
      }
    }
    for (const leftover of byId.values()) {
      ordered.push(leftover);
    }
    return { queue: [activeItem, ...ordered], activeIndex: 0 };
  }

  const shuffledOthers = shuffleQueueItems(others, options?.random);
  return { queue: [activeItem, ...shuffledOthers], activeIndex: 0 };
}

function nextDeterministicSessionId(
  currentSessionId: string | null,
  _activeQueueId: string,
  explicitSessionId?: string,
): string {
  if (explicitSessionId && explicitSessionId.trim().length > 0) {
    return explicitSessionId;
  }
  const hexMatch = currentSessionId?.match(/^00000000-0000-4000-8000-([0-9a-f]{12})$/i);
  const nextSeq = hexMatch?.[1] ? Number.parseInt(hexMatch[1], 16) + 1 : 1;
  return `00000000-0000-4000-8000-${nextSeq.toString(16).padStart(12, '0')}`;
}

function activateIndex(
  state: PlayerState,
  queue: readonly QueueItem[],
  canonicalOrder: readonly QueueItem[],
  targetIndex: number,
  options: { isPlaying: boolean; sessionId?: string },
): PlayerState {
  const safeIndex = Math.min(Math.max(0, targetIndex), queue.length - 1);
  const activeItem = queue[safeIndex];
  if (!activeItem) {
    return INITIAL_PLAYER_STATE;
  }

  return {
    ...state,
    queue,
    canonicalOrder,
    activeQueueId: activeItem.queueId,
    activeIndex: safeIndex,
    isPlaying: options.isPlaying,
    positionMs: 0,
    durationMs: activeItem.track.durationMs,
    playbackSessionId: nextDeterministicSessionId(
      state.playbackSessionId,
      activeItem.queueId,
      options.sessionId,
    ),
    accumulatedPlayedMs: 0,
  };
}

function advanceTrack(
  state: PlayerState,
  options: { manual: boolean; sessionId?: string },
): PlayerState {
  if (state.queue.length === 0 || state.activeIndex < 0) {
    return state;
  }

  const currentItem = state.queue[state.activeIndex];
  if (!currentItem) {
    return state;
  }

  const completedSession =
    !options.manual && state.playbackSessionId && state.accumulatedPlayedMs > 0
      ? {
          trackId: currentItem.track.id,
          playbackSessionId: state.playbackSessionId,
          listenedMs: Math.round(state.accumulatedPlayedMs),
          durationMs: currentItem.track.durationMs,
        }
      : state.lastCompletedSession;

  // Repeat One replays same track on natural completion; manual Next skips past Repeat One.
  if (!options.manual && state.repeatMode === 'one') {
    const nextState = activateIndex(state, state.queue, state.canonicalOrder, state.activeIndex, {
      isPlaying: true,
      sessionId: options.sessionId,
    });
    return { ...nextState, lastCompletedSession: completedSession };
  }

  const nextIndex = state.activeIndex + 1;
  if (nextIndex < state.queue.length) {
    const nextState = activateIndex(state, state.queue, state.canonicalOrder, nextIndex, {
      isPlaying: true,
      sessionId: options.sessionId,
    });
    return { ...nextState, lastCompletedSession: completedSession };
  }

  if (state.repeatMode === 'all') {
    const nextState = activateIndex(state, state.queue, state.canonicalOrder, 0, {
      isPlaying: true,
      sessionId: options.sessionId,
    });
    return { ...nextState, lastCompletedSession: completedSession };
  }

  // Repeat off/one at final track stops playback cleanly.
  return {
    ...state,
    isPlaying: false,
    positionMs: options.manual ? 0 : state.durationMs,
    lastCompletedSession: completedSession,
  };
}

/**
 * Pure audio player reducer.
 * Enforces playable track validation, unique queueIds, >3s previous restart,
 * repeat modes (off/one/all), and strict clamping of position & volume.
 */
export function playerReducer(state: PlayerState, action: PlayerAction): PlayerState {
  switch (action.type) {
    case 'PLAY_TRACK': {
      if (!isValidPlayableTrack(action.track)) {
        return state;
      }

      const rawTracks =
        action.queueContext && action.queueContext.length > 0
          ? action.queueContext
          : [action.track];
      const builtQueue = buildQueueItems(rawTracks, action.queueIds);
      const foundIndex = builtQueue.findIndex((item) => item.track.id === action.track.id);

      const finalQueue =
        foundIndex >= 0 ? builtQueue : buildQueueItems([action.track], action.queueIds);
      const targetIndex = foundIndex >= 0 ? foundIndex : 0;

      if (state.shuffleEnabled && finalQueue.length > 1) {
        const selected = finalQueue[targetIndex];
        const { queue: shuffledQueue, activeIndex } = buildShuffledQueue(
          finalQueue,
          selected?.queueId ?? null,
        );
        return activateIndex(state, shuffledQueue, finalQueue, activeIndex, {
          isPlaying: true,
          sessionId: action.sessionId,
        });
      }

      return activateIndex(state, finalQueue, finalQueue, targetIndex, {
        isPlaying: true,
        sessionId: action.sessionId,
      });
    }

    case 'SET_QUEUE': {
      if (action.tracks.length === 0) {
        return {
          ...INITIAL_PLAYER_STATE,
          volume: state.volume,
          repeatMode: state.repeatMode,
          shuffleEnabled: state.shuffleEnabled,
        };
      }

      const nextQueue = buildQueueItems(action.tracks, action.queueIds);
      if (nextQueue.length === 0) {
        return state;
      }

      const requestedIndex = action.startIndex ?? 0;
      const clampedIndex = Math.min(
        nextQueue.length - 1,
        Math.max(0, Number.isInteger(requestedIndex) ? requestedIndex : 0),
      );

      if (state.shuffleEnabled && nextQueue.length > 1) {
        const selected = nextQueue[clampedIndex];
        const { queue: shuffledQueue, activeIndex } = buildShuffledQueue(
          nextQueue,
          selected?.queueId ?? null,
        );
        return activateIndex(state, shuffledQueue, nextQueue, activeIndex, {
          isPlaying: action.autoplay ?? true,
          sessionId: action.sessionId,
        });
      }

      return activateIndex(state, nextQueue, nextQueue, clampedIndex, {
        isPlaying: action.autoplay ?? true,
        sessionId: action.sessionId,
      });
    }

    case 'PLAY': {
      if (state.queue.length === 0 || state.activeIndex < 0) {
        return state;
      }
      const activeItem = state.queue[state.activeIndex];
      if (!activeItem) {
        return state;
      }

      if (state.positionMs >= state.durationMs && state.durationMs > 0) {
        return {
          ...state,
          isPlaying: true,
          positionMs: 0,
          playbackSessionId: nextDeterministicSessionId(
            state.playbackSessionId,
            activeItem.queueId,
            action.sessionId,
          ),
          accumulatedPlayedMs: 0,
        };
      }

      if (state.isPlaying) {
        return state;
      }

      return {
        ...state,
        isPlaying: true,
        playbackSessionId:
          state.playbackSessionId ??
          nextDeterministicSessionId(null, activeItem.queueId, action.sessionId),
      };
    }

    case 'PAUSE': {
      if (!state.isPlaying) {
        return state;
      }
      return {
        ...state,
        isPlaying: false,
      };
    }

    case 'TOGGLE_PLAY': {
      return state.isPlaying
        ? playerReducer(state, { type: 'PAUSE' })
        : playerReducer(state, { type: 'PLAY', sessionId: action.sessionId });
    }

    case 'SEEK': {
      if (state.queue.length === 0 || state.activeIndex < 0) {
        return state;
      }
      const clamped = clampPosition(action.positionMs, state.durationMs, state.positionMs);
      if (clamped === state.positionMs) {
        return state;
      }
      return {
        ...state,
        positionMs: clamped,
      };
    }

    case 'TICK': {
      if (
        !state.isPlaying ||
        state.queue.length === 0 ||
        state.activeIndex < 0 ||
        !Number.isFinite(action.deltaMs) ||
        action.deltaMs <= 0
      ) {
        return state;
      }

      const remainingMs = Math.max(0, state.durationMs - state.positionMs);
      const effectiveDelta = Math.min(action.deltaMs, remainingMs);
      const nextPosition = clampPosition(state.positionMs + action.deltaMs, state.durationMs);
      const nextAccumulated = state.accumulatedPlayedMs + effectiveDelta;

      if (nextPosition >= state.durationMs) {
        return advanceTrack(
          {
            ...state,
            positionMs: state.durationMs,
            accumulatedPlayedMs: nextAccumulated,
          },
          { manual: false, sessionId: action.sessionId },
        );
      }

      return {
        ...state,
        positionMs: nextPosition,
        accumulatedPlayedMs: nextAccumulated,
      };
    }

    case 'SYNC_PROGRESS': {
      if (
        !state.isPlaying ||
        state.queue.length === 0 ||
        state.activeIndex < 0 ||
        !Number.isFinite(action.positionMs)
      ) {
        return state;
      }

      const effectiveDuration =
        action.durationMs && Number.isFinite(action.durationMs) && action.durationMs > 0
          ? Math.round(action.durationMs)
          : state.durationMs;
      const nextPosition = clampPosition(action.positionMs, effectiveDuration, state.positionMs);
      const rawForward = nextPosition - state.positionMs;
      const deltaPlayed =
        action.deltaPlayedMs !== undefined && Number.isFinite(action.deltaPlayedMs)
          ? Math.max(0, action.deltaPlayedMs)
          : rawForward > 0 && rawForward <= 2_000
            ? rawForward
            : 0;

      return {
        ...state,
        positionMs: nextPosition,
        durationMs: effectiveDuration,
        accumulatedPlayedMs: state.accumulatedPlayedMs + deltaPlayed,
      };
    }

    case 'NEXT': {
      return advanceTrack(state, {
        manual: action.manual ?? true,
        sessionId: action.sessionId,
      });
    }

    case 'PREVIOUS': {
      if (state.queue.length === 0 || state.activeIndex < 0) {
        return state;
      }

      if (state.positionMs > PREVIOUS_RESTART_THRESHOLD_MS) {
        return {
          ...state,
          positionMs: 0,
        };
      }

      if (state.activeIndex > 0) {
        return activateIndex(state, state.queue, state.canonicalOrder, state.activeIndex - 1, {
          isPlaying: state.isPlaying,
          sessionId: action.sessionId,
        });
      }

      if (state.repeatMode === 'all' && state.queue.length > 1) {
        return activateIndex(state, state.queue, state.canonicalOrder, state.queue.length - 1, {
          isPlaying: state.isPlaying,
          sessionId: action.sessionId,
        });
      }

      return {
        ...state,
        positionMs: 0,
      };
    }

    case 'SET_VOLUME': {
      const clamped = clampVolume(action.volume, state.volume);
      if (clamped === state.volume) {
        return state;
      }
      return {
        ...state,
        volume: clamped,
      };
    }

    case 'SET_REPEAT': {
      if (action.repeatMode === state.repeatMode) {
        return state;
      }
      return {
        ...state,
        repeatMode: action.repeatMode,
      };
    }

    case 'CYCLE_REPEAT': {
      const idx = REPEAT_CYCLE_ORDER.indexOf(state.repeatMode);
      const nextMode = REPEAT_CYCLE_ORDER[(idx + 1) % REPEAT_CYCLE_ORDER.length] ?? 'off';
      return {
        ...state,
        repeatMode: nextMode,
      };
    }

    case 'ADD_TO_QUEUE': {
      if (!isValidPlayableTrack(action.track)) {
        return state;
      }

      const usedIds = new Set<string>([
        ...state.queue.map((item) => item.queueId),
        ...state.canonicalOrder.map((item) => item.queueId),
      ]);
      const queueId = allocateQueueId(action.track.id, usedIds, action.queueId);
      const newItem: QueueItem = { queueId, track: action.track };

      if (state.queue.length === 0) {
        return activateIndex(state, [newItem], [newItem], 0, {
          isPlaying: false,
          sessionId: action.sessionId,
        });
      }

      const insertNext = action.position === 'next' && state.activeIndex >= 0;
      const nextQueue = [...state.queue];
      if (insertNext) {
        nextQueue.splice(state.activeIndex + 1, 0, newItem);
      } else {
        nextQueue.push(newItem);
      }

      const nextCanonical = [...state.canonicalOrder];
      const canonicalActiveIdx = state.activeQueueId
        ? nextCanonical.findIndex((item) => item.queueId === state.activeQueueId)
        : -1;
      if (insertNext && canonicalActiveIdx >= 0) {
        nextCanonical.splice(canonicalActiveIdx + 1, 0, newItem);
      } else {
        nextCanonical.push(newItem);
      }

      return {
        ...state,
        queue: nextQueue,
        canonicalOrder: nextCanonical,
      };
    }

    case 'AUTOPLAY_APPEND_TRACK': {
      if (!isValidPlayableTrack(action.track)) {
        return state;
      }

      const currentItem = state.activeIndex >= 0 ? state.queue[state.activeIndex] : undefined;
      const completedSession =
        !action.manual && currentItem && state.playbackSessionId && state.accumulatedPlayedMs > 0
          ? {
              trackId: currentItem.track.id,
              playbackSessionId: state.playbackSessionId,
              listenedMs: Math.round(state.accumulatedPlayedMs),
              durationMs: currentItem.track.durationMs,
            }
          : state.lastCompletedSession;

      const usedIds = new Set<string>([
        ...state.queue.map((item) => item.queueId),
        ...state.canonicalOrder.map((item) => item.queueId),
      ]);
      const queueId = allocateQueueId(action.track.id, usedIds, action.queueId);
      const appendedItem: QueueItem = { queueId, track: action.track };

      const nextQueue = [...state.queue, appendedItem];
      const nextCanonical = [...state.canonicalOrder, appendedItem];
      const nextState = activateIndex(state, nextQueue, nextCanonical, nextQueue.length - 1, {
        isPlaying: true,
        sessionId: action.sessionId,
      });
      return {
        ...nextState,
        lastCompletedSession: completedSession,
      };
    }

    case 'REMOVE_FROM_QUEUE': {
      const removeIdx = state.queue.findIndex((item) => item.queueId === action.queueId);
      if (removeIdx < 0) {
        return state;
      }

      const nextQueue = state.queue.filter((item) => item.queueId !== action.queueId);
      const nextCanonical = state.canonicalOrder.filter((item) => item.queueId !== action.queueId);

      if (nextQueue.length === 0) {
        return {
          ...INITIAL_PLAYER_STATE,
          volume: state.volume,
          repeatMode: state.repeatMode,
          shuffleEnabled: state.shuffleEnabled,
          lastCompletedSession: state.lastCompletedSession,
        };
      }

      // Removing non-active track preserves active playback and updates activeIndex accurately.
      if (action.queueId !== state.activeQueueId) {
        const nextActiveIndex = state.activeQueueId
          ? nextQueue.findIndex((item) => item.queueId === state.activeQueueId)
          : -1;
        return {
          ...state,
          queue: nextQueue,
          canonicalOrder: nextCanonical,
          activeIndex: nextActiveIndex,
        };
      }

      // Removing currently active track advances to next item or stops if last (unless repeat=all).
      if (removeIdx < nextQueue.length) {
        return activateIndex(state, nextQueue, nextCanonical, removeIdx, {
          isPlaying: state.isPlaying,
          sessionId: action.sessionId,
        });
      }

      if (state.repeatMode === 'all') {
        return activateIndex(state, nextQueue, nextCanonical, 0, {
          isPlaying: state.isPlaying,
          sessionId: action.sessionId,
        });
      }

      return activateIndex(state, nextQueue, nextCanonical, nextQueue.length - 1, {
        isPlaying: false,
        sessionId: action.sessionId,
      });
    }

    case 'MOVE_QUEUE_ITEM': {
      if (state.queue.length < 2) {
        return state;
      }

      let fromIdx = -1;
      let toIdx = -1;

      if (action.queueId && action.direction) {
        fromIdx = state.queue.findIndex((item) => item.queueId === action.queueId);
        if (fromIdx >= 0) {
          toIdx = action.direction === 'up' ? fromIdx - 1 : fromIdx + 1;
        }
      } else if (action.fromIndex !== undefined && action.toIndex !== undefined) {
        fromIdx = action.fromIndex;
        toIdx = action.toIndex;
      }

      if (
        !Number.isInteger(fromIdx) ||
        !Number.isInteger(toIdx) ||
        fromIdx < 0 ||
        toIdx < 0 ||
        fromIdx >= state.queue.length ||
        toIdx >= state.queue.length ||
        fromIdx === toIdx
      ) {
        return state;
      }

      const nextQueue = [...state.queue];
      const [moved] = nextQueue.splice(fromIdx, 1);
      if (!moved) {
        return state;
      }
      nextQueue.splice(toIdx, 0, moved);

      const nextActiveIndex = state.activeQueueId
        ? nextQueue.findIndex((item) => item.queueId === state.activeQueueId)
        : state.activeIndex;

      return {
        ...state,
        queue: nextQueue,
        canonicalOrder: state.shuffleEnabled ? state.canonicalOrder : nextQueue,
        activeIndex: nextActiveIndex,
      };
    }

    case 'SELECT_QUEUE_ITEM': {
      const targetIndex = state.queue.findIndex((item) => item.queueId === action.queueId);
      if (targetIndex < 0) {
        return state;
      }
      return activateIndex(state, state.queue, state.canonicalOrder, targetIndex, {
        isPlaying: action.autoplay ?? true,
        sessionId: action.sessionId,
      });
    }

    case 'CLEAR_UPCOMING': {
      if (state.queue.length === 0) {
        return state;
      }
      if (state.activeIndex < 0) {
        return {
          ...INITIAL_PLAYER_STATE,
          volume: state.volume,
          repeatMode: state.repeatMode,
          shuffleEnabled: state.shuffleEnabled,
          lastCompletedSession: state.lastCompletedSession,
        };
      }
      if (state.activeIndex >= state.queue.length - 1) {
        return state;
      }

      const keptQueue = state.queue.slice(0, state.activeIndex + 1);
      const keptIds = new Set(keptQueue.map((item) => item.queueId));
      const nextCanonical = state.canonicalOrder.filter((item) => keptIds.has(item.queueId));

      return {
        ...state,
        queue: keptQueue,
        canonicalOrder: nextCanonical,
      };
    }

    case 'CLEAR_QUEUE': {
      return {
        ...INITIAL_PLAYER_STATE,
        volume: state.volume,
        repeatMode: state.repeatMode,
        shuffleEnabled: state.shuffleEnabled,
        lastCompletedSession: state.lastCompletedSession,
      };
    }

    case 'TOGGLE_SHUFFLE': {
      const nextEnabled = action.enabled ?? !state.shuffleEnabled;
      if (nextEnabled === state.shuffleEnabled) {
        return state;
      }

      if (state.queue.length <= 1) {
        return {
          ...state,
          shuffleEnabled: nextEnabled,
        };
      }

      if (nextEnabled) {
        const canonicalBase =
          state.canonicalOrder.length === state.queue.length ? state.canonicalOrder : state.queue;
        const { queue: shuffledQueue, activeIndex } = buildShuffledQueue(
          canonicalBase,
          state.activeQueueId,
          { random: action.random, shuffledOrder: action.shuffledOrder },
        );
        return {
          ...state,
          shuffleEnabled: true,
          canonicalOrder: canonicalBase,
          queue: shuffledQueue,
          activeIndex,
        };
      }

      const restoredQueue = [...state.canonicalOrder];
      const restoredActiveIndex = state.activeQueueId
        ? restoredQueue.findIndex((item) => item.queueId === state.activeQueueId)
        : -1;

      return {
        ...state,
        shuffleEnabled: false,
        queue: restoredQueue,
        activeIndex: restoredActiveIndex,
      };
    }

    case 'HYDRATE_STATE': {
      return {
        ...INITIAL_PLAYER_STATE,
        ...action.state,
        isPlaying: false,
        playbackSessionId: null,
        accumulatedPlayedMs: 0,
        lastCompletedSession: null,
      };
    }

    case 'RESET': {
      return {
        ...INITIAL_PLAYER_STATE,
        volume: state.volume,
      };
    }
  }
}
