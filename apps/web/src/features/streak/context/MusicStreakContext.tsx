import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useTranslation } from 'react-i18next';
import { notify } from '../../../shared/components/Toast.js';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';
import {
  getPlaybackLeaseStorageKey,
  getStreakStorageKey,
  readUserStreakFromStorage,
  releasePlaybackLease,
  tryAcquirePlaybackLease,
  writeUserStreakToStorage,
} from '../services/streakStorage.js';
import type { MusicStreakData } from '../types/streak.types.js';
import {
  applyListeningSeconds,
  createEmptyStreakData,
  getLocalDateKey,
  msUntilNextLocalMidnight,
} from '../utils/streakEngine.js';

export interface MusicStreakContextValue {
  streak: MusicStreakData;
  todayKey: string;
  isEnabled: boolean;
  activeAccountKey: string | null;
  recordPlaybackDeltaMs: (deltaMs: number) => void;
  releaseActivePlaybackLease: () => void;
  refreshStreak: () => void;
}

const MusicStreakContext = createContext<MusicStreakContextValue | null>(null);

function createRuntimeTabId(): string {
  if (typeof globalThis.crypto?.randomUUID === 'function') {
    return globalThis.crypto.randomUUID();
  }
  return `tab-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

/**
 * Manages per-account Music Streak state (`music_streak_${userId}`), midnight rollover,
 * multi-tab synchronization (`storage` event + playback lease), and deduplicated toast alerts.
 */
export function MusicStreakProvider({ children }: { children: ReactNode }) {
  const { t } = useTranslation();
  const { status: authStatus, user } = useAuthSession();
  const isAdmin = authStatus === 'authenticated' && user?.role === 'ADMIN';
  const isEnabled = !isAdmin;

  const activeUserId =
    authStatus === 'unknown' || isAdmin
      ? null
      : authStatus === 'authenticated' && user?.id
        ? user.id
        : 'guest';

  const [todayKey, setTodayKey] = useState<string>(() => getLocalDateKey());
  const [streak, setStreak] = useState<MusicStreakData>(() => createEmptyStreakData(todayKey));

  const tabIdRef = useRef<string>(createRuntimeTabId());
  const pendingMsRef = useRef<number>(0);
  const activeUserIdRef = useRef<string | null>(activeUserId);
  const todayKeyRef = useRef<string>(todayKey);
  const notifiedKeysRef = useRef<Set<string>>(new Set());
  const translateRef = useRef(t);
  translateRef.current = t;

  // Hydrate and reconcile streak whenever active account changes (login / logout / switch user)
  useEffect(() => {
    const prevUserId = activeUserIdRef.current;
    if (prevUserId && prevUserId !== activeUserId) {
      releasePlaybackLease(prevUserId, tabIdRef.current);
    }

    activeUserIdRef.current = activeUserId;
    pendingMsRef.current = 0;

    const currentDay = getLocalDateKey();
    todayKeyRef.current = currentDay;
    setTodayKey(currentDay);

    if (!activeUserId) {
      setStreak(createEmptyStreakData(currentDay));
      return;
    }

    const { data } = readUserStreakFromStorage(activeUserId, currentDay);
    setStreak(data);

    return () => {
      if (activeUserId) {
        releasePlaybackLease(activeUserId, tabIdRef.current);
      }
    };
  }, [activeUserId]);

  const refreshStreak = useCallback(() => {
    const userId = activeUserIdRef.current;
    const currentDay = getLocalDateKey();
    todayKeyRef.current = currentDay;
    setTodayKey(currentDay);

    if (!userId) {
      setStreak(createEmptyStreakData(currentDay));
      return;
    }

    const { data } = readUserStreakFromStorage(userId, currentDay);
    setStreak(data);
  }, []);

  // Reconcile at local midnight and on tab focus / visibility restoration
  useEffect(() => {
    let midnightTimer: number | null = null;

    const scheduleMidnightCheck = () => {
      if (midnightTimer !== null) {
        window.clearTimeout(midnightTimer);
      }
      midnightTimer = window.setTimeout(() => {
        refreshStreak();
        scheduleMidnightCheck();
      }, msUntilNextLocalMidnight());
    };

    const handleVisibilityOrFocus = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') {
        return;
      }
      const nextDay = getLocalDateKey();
      if (nextDay !== todayKeyRef.current) {
        refreshStreak();
        scheduleMidnightCheck();
      }
    };

    scheduleMidnightCheck();
    window.addEventListener('focus', handleVisibilityOrFocus);
    document.addEventListener('visibilitychange', handleVisibilityOrFocus);

    return () => {
      if (midnightTimer !== null) {
        window.clearTimeout(midnightTimer);
      }
      window.removeEventListener('focus', handleVisibilityOrFocus);
      document.removeEventListener('visibilitychange', handleVisibilityOrFocus);
    };
  }, [refreshStreak]);

  // Synchronize changes made by other tabs for the active user without triggering duplicate toasts
  useEffect(() => {
    if (!activeUserId) {
      return;
    }

    const targetKey = getStreakStorageKey(activeUserId);
    const leaseKey = getPlaybackLeaseStorageKey(activeUserId);

    const handleStorage = (event: StorageEvent) => {
      if (event.key === leaseKey) {
        return;
      }
      if (event.key === null || event.key === targetKey) {
        const currentDay = getLocalDateKey();
        todayKeyRef.current = currentDay;
        setTodayKey(currentDay);
        const { data } = readUserStreakFromStorage(activeUserId, currentDay);
        setStreak(data);
      }
    };

    const handlePageHide = () => {
      releasePlaybackLease(activeUserId, tabIdRef.current);
    };

    window.addEventListener('storage', handleStorage);
    window.addEventListener('pagehide', handlePageHide);
    return () => {
      window.removeEventListener('storage', handleStorage);
      window.removeEventListener('pagehide', handlePageHide);
    };
  }, [activeUserId]);

  const releaseActivePlaybackLease = useCallback(() => {
    const userId = activeUserIdRef.current;
    if (userId) {
      releasePlaybackLease(userId, tabIdRef.current);
    }
  }, []);

  const recordPlaybackDeltaMs = useCallback((deltaMs: number) => {
    const userId = activeUserIdRef.current;
    if (!userId || !Number.isFinite(deltaMs) || deltaMs <= 0) {
      return;
    }

    // Bound a single tick delta cleanly to prevent suspended browser timers from inflating progress.
    const clampedDeltaMs = Math.min(deltaMs, 2_000);
    pendingMsRef.current += clampedDeltaMs;

    if (pendingMsRef.current < 1_000) {
      return;
    }

    const wholeSeconds = Math.floor(pendingMsRef.current / 1_000);
    pendingMsRef.current -= wholeSeconds * 1_000;

    if (!tryAcquirePlaybackLease(userId, tabIdRef.current)) {
      return;
    }

    const currentDay = getLocalDateKey();
    todayKeyRef.current = currentDay;
    setTodayKey(currentDay);

    const { data: latestStored } = readUserStreakFromStorage(userId, currentDay);
    const result = applyListeningSeconds(latestStored, wholeSeconds, currentDay);

    writeUserStreakToStorage(userId, result.data);
    setStreak(result.data);

    const tr = translateRef.current;
    if (result.completedTodayNow) {
      const completionKey = `completed:${userId}:${currentDay}`;
      if (!notifiedKeysRef.current.has(completionKey)) {
        notifiedKeysRef.current.add(completionKey);
        notify.success(tr('streak.toasts.completedToday', { count: result.data.currentStreak }));
      }
    }

    for (const badge of result.newlyUnlockedBadges) {
      const badgeKey = `badge:${userId}:${badge.id}`;
      if (!notifiedKeysRef.current.has(badgeKey)) {
        notifiedKeysRef.current.add(badgeKey);
        notify.success(
          tr('streak.toasts.badgeUnlocked', {
            badge: tr(badge.titleKey),
            days: badge.requiredDays,
          }),
        );
      }
    }
  }, []);

  const value = useMemo<MusicStreakContextValue>(
    () => ({
      streak,
      todayKey,
      isEnabled,
      activeAccountKey: activeUserId ? getStreakStorageKey(activeUserId) : null,
      recordPlaybackDeltaMs,
      releaseActivePlaybackLease,
      refreshStreak,
    }),
    [
      activeUserId,
      isEnabled,
      recordPlaybackDeltaMs,
      refreshStreak,
      releaseActivePlaybackLease,
      streak,
      todayKey,
    ],
  );

  return <MusicStreakContext.Provider value={value}>{children}</MusicStreakContext.Provider>;
}

export function useMusicStreak(): MusicStreakContextValue {
  const ctx = useContext(MusicStreakContext);
  if (!ctx) {
    throw new Error('useMusicStreak must be used within a MusicStreakProvider');
  }
  return ctx;
}

export function useOptionalMusicStreak(): MusicStreakContextValue | null {
  return useContext(MusicStreakContext);
}
