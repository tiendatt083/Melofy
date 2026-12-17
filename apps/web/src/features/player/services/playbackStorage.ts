import type { TrackDto } from '@melofy/shared';
import { clampPosition, clampVolume, isValidPlayableTrack } from '../reducer/playerReducer.js';
import {
  DEFAULT_PLAYER_VOLUME,
  INITIAL_PLAYER_STATE,
  type PlayerState,
  type QueueItem,
  type RepeatMode,
} from '../types/player.types.js';

export const PLAYBACK_STORAGE_KEY_PREFIX = 'melofy_player_state_v1_';
export const MAX_PERSISTED_QUEUE_ITEMS = 200;

interface PersistedPlayerPayload {
  queue: QueueItem[];
  canonicalOrder: QueueItem[];
  activeQueueId: string | null;
  activeIndex: number;
  positionMs: number;
  durationMs: number;
  volume: number;
  repeatMode: RepeatMode;
  shuffleEnabled: boolean;
}

export function getPlaybackStorageKey(userId: string): string {
  return `${PLAYBACK_STORAGE_KEY_PREFIX}${userId}`;
}

function isValidQueueItem(raw: unknown): raw is QueueItem {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const candidate = raw as Partial<QueueItem>;
  if (typeof candidate.queueId !== 'string' || candidate.queueId.trim().length === 0) {
    return false;
  }
  return isValidPlayableTrack(candidate.track as TrackDto);
}

function normalizeQueueList(raw: unknown): QueueItem[] {
  if (!Array.isArray(raw)) {
    return [];
  }
  const seen = new Set<string>();
  const items: QueueItem[] = [];
  for (const entry of raw) {
    if (!isValidQueueItem(entry)) {
      continue;
    }
    if (seen.has(entry.queueId)) {
      continue;
    }
    seen.add(entry.queueId);
    items.push({
      queueId: entry.queueId,
      track: entry.track,
    });
    if (items.length >= MAX_PERSISTED_QUEUE_ITEMS) {
      break;
    }
  }
  return items;
}

function isRepeatMode(value: unknown): value is RepeatMode {
  return value === 'off' || value === 'one' || value === 'all';
}

export function parsePersistedPlayerState(raw: string | null): Partial<PlayerState> | null {
  if (!raw) {
    return null;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<PersistedPlayerPayload>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return null;
    }

    const queue = normalizeQueueList(parsed.queue);
    const rawCanonical = normalizeQueueList(parsed.canonicalOrder);
    const canonicalOrder = rawCanonical.length === queue.length ? rawCanonical : [...queue];

    let activeQueueId: string | null = null;
    let activeIndex = -1;
    let durationMs = 0;
    let positionMs = 0;

    if (queue.length > 0) {
      const byQueueId =
        typeof parsed.activeQueueId === 'string'
          ? queue.findIndex((item) => item.queueId === parsed.activeQueueId)
          : -1;
      if (byQueueId >= 0) {
        activeIndex = byQueueId;
      } else if (typeof parsed.activeIndex === 'number' && Number.isInteger(parsed.activeIndex)) {
        activeIndex = Math.min(queue.length - 1, Math.max(0, parsed.activeIndex));
      } else {
        activeIndex = 0;
      }

      const activeItem = queue[activeIndex]!;
      activeQueueId = activeItem.queueId;
      durationMs =
        typeof parsed.durationMs === 'number' &&
        Number.isFinite(parsed.durationMs) &&
        parsed.durationMs > 0
          ? Math.round(parsed.durationMs)
          : activeItem.track.durationMs;
      positionMs =
        typeof parsed.positionMs === 'number' && Number.isFinite(parsed.positionMs)
          ? clampPosition(parsed.positionMs, durationMs, 0)
          : 0;
    }

    return {
      ...INITIAL_PLAYER_STATE,
      queue,
      canonicalOrder,
      activeQueueId,
      activeIndex,
      isPlaying: false,
      positionMs,
      durationMs,
      volume:
        typeof parsed.volume === 'number'
          ? clampVolume(parsed.volume, DEFAULT_PLAYER_VOLUME)
          : DEFAULT_PLAYER_VOLUME,
      repeatMode: isRepeatMode(parsed.repeatMode) ? parsed.repeatMode : 'off',
      shuffleEnabled: typeof parsed.shuffleEnabled === 'boolean' ? parsed.shuffleEnabled : false,
      playbackSessionId: null,
      accumulatedPlayedMs: 0,
      lastCompletedSession: null,
    };
  } catch {
    return null;
  }
}

export function loadPersistedPlayerState(userId: string): Partial<PlayerState> | null {
  if (typeof window === 'undefined') {
    return null;
  }
  try {
    return parsePersistedPlayerState(window.localStorage.getItem(getPlaybackStorageKey(userId)));
  } catch {
    return null;
  }
}

export function savePersistedPlayerState(userId: string, state: PlayerState): void {
  if (typeof window === 'undefined') {
    return;
  }
  try {
    const key = getPlaybackStorageKey(userId);
    const hasDefaultsOnly =
      state.queue.length === 0 &&
      state.volume === DEFAULT_PLAYER_VOLUME &&
      state.repeatMode === 'off' &&
      !state.shuffleEnabled;

    if (hasDefaultsOnly) {
      window.localStorage.removeItem(key);
      return;
    }

    const cappedQueue = state.queue.slice(0, MAX_PERSISTED_QUEUE_ITEMS);
    const activeItem = state.activeIndex >= 0 ? state.queue[state.activeIndex] : undefined;
    let persistedQueue = cappedQueue;
    let persistedIndex = activeItem
      ? cappedQueue.findIndex((item) => item.queueId === activeItem.queueId)
      : -1;

    if (activeItem && persistedIndex < 0) {
      // Keep the active track even if the queue exceeded the cap.
      persistedQueue = [activeItem, ...cappedQueue.slice(0, MAX_PERSISTED_QUEUE_ITEMS - 1)];
      persistedIndex = 0;
    }

    const persistedQueueIds = new Set(persistedQueue.map((item) => item.queueId));
    const persistedCanonical = state.canonicalOrder.filter((item) =>
      persistedQueueIds.has(item.queueId),
    );

    const payload: PersistedPlayerPayload = {
      queue: persistedQueue,
      canonicalOrder:
        persistedCanonical.length === persistedQueue.length ? persistedCanonical : persistedQueue,
      activeQueueId: persistedIndex >= 0 ? persistedQueue[persistedIndex]!.queueId : null,
      activeIndex: persistedIndex,
      positionMs: Math.max(0, Math.round(state.positionMs)),
      durationMs: Math.max(0, Math.round(state.durationMs)),
      volume: clampVolume(state.volume, DEFAULT_PLAYER_VOLUME),
      repeatMode: state.repeatMode,
      shuffleEnabled: state.shuffleEnabled,
    };

    window.localStorage.setItem(key, JSON.stringify(payload));
  } catch {
    // Ignore storage quota or private-mode restrictions.
  }
}
