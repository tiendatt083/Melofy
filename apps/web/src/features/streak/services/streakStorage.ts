import type { MusicStreakData } from '../types/streak.types.js';
import { getLocalDateKey, parseStoredStreakData } from '../utils/streakEngine.js';

const STORAGE_KEY_PREFIX = 'music_streak_';
const PLAYBACK_LEASE_KEY_PREFIX = 'music_streak_lock_';
const PLAYBACK_LEASE_TTL_MS = 3_500;

interface PlaybackLeasePayload {
  tabId: string;
  updatedAt: number;
}

export function getStreakStorageKey(userId: string): string {
  return `${STORAGE_KEY_PREFIX}${userId}`;
}

export function getPlaybackLeaseStorageKey(userId: string): string {
  return `${PLAYBACK_LEASE_KEY_PREFIX}${userId}`;
}

function safeGetItem(key: string): string | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage.getItem(key) : null;
  } catch {
    return null;
  }
}

function safeSetItem(key: string, value: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Ignore storage quota or private-browsing access errors
  }
}

function safeRemoveItem(key: string): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.removeItem(key);
    }
  } catch {
    // Ignore storage access errors
  }
}

export function readUserStreakFromStorage(
  userId: string,
  todayKey: string = getLocalDateKey(),
): { data: MusicStreakData; hadStoredRecord: boolean; didMutate: boolean } {
  const key = getStreakStorageKey(userId);
  const raw = safeGetItem(key);
  const parsed = parseStoredStreakData(raw, todayKey);
  if (parsed.hadStoredRecord && parsed.didMutate) {
    writeUserStreakToStorage(userId, parsed.data);
  }
  return parsed;
}

export function writeUserStreakToStorage(userId: string, data: MusicStreakData): void {
  const payload: MusicStreakData = {
    currentStreak: data.currentStreak,
    longestStreak: data.longestStreak,
    lastListenedDate: data.lastListenedDate,
    listeningDates: data.listeningDates,
    dailyListeningSeconds: data.dailyListeningSeconds,
    trackingDate: data.trackingDate,
    unlockedBadges: data.unlockedBadges,
  };
  safeSetItem(getStreakStorageKey(userId), JSON.stringify(payload));
}

/**
 * Coordinates active playback counting across multiple open browser tabs for the same account.
 * Returns `true` if this tab holds (or reclaimed an expired) active playback lease.
 */
export function tryAcquirePlaybackLease(
  userId: string,
  tabId: string,
  nowMs: number = Date.now(),
): boolean {
  const leaseKey = getPlaybackLeaseStorageKey(userId);
  const raw = safeGetItem(leaseKey);

  if (raw) {
    try {
      const parsed = JSON.parse(raw) as Partial<PlaybackLeasePayload>;
      const isOwnedByOther =
        typeof parsed.tabId === 'string' &&
        parsed.tabId !== tabId &&
        typeof parsed.updatedAt === 'number' &&
        nowMs - parsed.updatedAt >= 0 &&
        nowMs - parsed.updatedAt <= PLAYBACK_LEASE_TTL_MS;

      if (isOwnedByOther) {
        return false;
      }
    } catch {
      // Malformed lease record can be safely reclaimed by current tab
    }
  }

  const nextLease: PlaybackLeasePayload = { tabId, updatedAt: nowMs };
  safeSetItem(leaseKey, JSON.stringify(nextLease));
  return true;
}

export function releasePlaybackLease(userId: string, tabId: string): void {
  const leaseKey = getPlaybackLeaseStorageKey(userId);
  const raw = safeGetItem(leaseKey);
  if (!raw) {
    return;
  }

  try {
    const parsed = JSON.parse(raw) as Partial<PlaybackLeasePayload>;
    if (parsed.tabId === tabId) {
      safeRemoveItem(leaseKey);
    }
  } catch {
    safeRemoveItem(leaseKey);
  }
}
