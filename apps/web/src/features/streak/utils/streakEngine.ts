import {
  DAILY_STREAK_TARGET_SECONDS,
  STREAK_BADGES,
  type MusicStreakData,
  type NextBadgeProgress,
  type StreakBadgeDefinition,
  type StreakBadgeId,
  type StreakWeekDay,
} from '../types/streak.types.js';

const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const VALID_BADGE_IDS = new Set<string>(STREAK_BADGES.map((badge) => badge.id));

function parseDateParts(dateKey: string): { year: number; month: number; day: number } | null {
  const match = DATE_KEY_PATTERN.exec(dateKey);
  if (!match) {
    return null;
  }

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const probe = new Date(year, month - 1, day);
  if (probe.getFullYear() !== year || probe.getMonth() !== month - 1 || probe.getDate() !== day) {
    return null;
  }
  return { year, month, day };
}

export function isValidDateKey(value: unknown): value is string {
  return typeof value === 'string' && parseDateParts(value) !== null;
}

/**
 * Formats a `Date` using the user's local calendar timezone (`YYYY-MM-DD`).
 */
export function getLocalDateKey(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Adds a signed calendar-day offset to a local `YYYY-MM-DD` date key cleanly.
 */
export function addDaysToDateKey(dateKey: string, deltaDays: number): string {
  const parts = parseDateParts(dateKey);
  if (!parts) {
    return getLocalDateKey();
  }
  const shifted = new Date(parts.year, parts.month - 1, parts.day + deltaDays);
  return getLocalDateKey(shifted);
}

/**
 * Exact calendar day difference (`laterKey - earlierKey`) independent of DST hour shifts.
 */
export function diffCalendarDays(earlierKey: string, laterKey: string): number {
  const a = parseDateParts(earlierKey);
  const b = parseDateParts(laterKey);
  if (!a || !b) {
    return 0;
  }
  const utcA = Date.UTC(a.year, a.month - 1, a.day);
  const utcB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((utcB - utcA) / 86_400_000);
}

export function msUntilNextLocalMidnight(now: Date = new Date()): number {
  const nextMidnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 0, 250);
  return Math.max(500, nextMidnight.getTime() - now.getTime());
}

export function createEmptyStreakData(todayKey: string = getLocalDateKey()): MusicStreakData {
  return {
    currentStreak: 0,
    longestStreak: 0,
    lastListenedDate: null,
    listeningDates: [],
    dailyListeningSeconds: 0,
    trackingDate: todayKey,
    unlockedBadges: [],
  };
}

function normalizeNonNegativeInt(value: unknown): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return 0;
  }
  return Math.floor(value);
}

/**
 * Validates and reconciles raw/parsed localStorage JSON into safe `MusicStreakData`
 * for the given local `todayKey`. Handles missing, malformed, or partial records gracefully.
 */
export function parseStoredStreakData(
  raw: string | null,
  todayKey: string = getLocalDateKey(),
): { data: MusicStreakData; hadStoredRecord: boolean; didMutate: boolean } {
  if (!raw) {
    return {
      data: createEmptyStreakData(todayKey),
      hadStoredRecord: false,
      didMutate: false,
    };
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return {
      data: createEmptyStreakData(todayKey),
      hadStoredRecord: true,
      didMutate: true,
    };
  }

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    return {
      data: createEmptyStreakData(todayKey),
      hadStoredRecord: true,
      didMutate: true,
    };
  }

  const record = parsed as Record<string, unknown>;
  const rawLastDate = isValidDateKey(record.lastListenedDate) ? record.lastListenedDate : null;
  const rawTrackingDate = isValidDateKey(record.trackingDate) ? record.trackingDate : todayKey;

  const uniqueDates = new Set<string>();
  if (Array.isArray(record.listeningDates)) {
    for (const item of record.listeningDates) {
      if (isValidDateKey(item)) {
        uniqueDates.add(item);
      }
    }
  }
  if (rawLastDate) {
    uniqueDates.add(rawLastDate);
  }

  const unlockedSet = new Set<StreakBadgeId>();
  if (Array.isArray(record.unlockedBadges)) {
    for (const item of record.unlockedBadges) {
      if (typeof item === 'string' && VALID_BADGE_IDS.has(item)) {
        unlockedSet.add(item as StreakBadgeId);
      }
    }
  }

  const currentStreak = normalizeNonNegativeInt(record.currentStreak);
  const longestStreak = Math.max(normalizeNonNegativeInt(record.longestStreak), currentStreak);
  const dailyListeningSeconds = normalizeNonNegativeInt(record.dailyListeningSeconds);

  const sanitized: MusicStreakData = {
    currentStreak,
    longestStreak,
    lastListenedDate: rawLastDate,
    listeningDates: Array.from(uniqueDates).sort(),
    dailyListeningSeconds,
    trackingDate: rawTrackingDate,
    unlockedBadges: STREAK_BADGES.map((b) => b.id).filter((id) => unlockedSet.has(id)),
  };

  const { data: reconciled, changed } = reconcileStreakForDate(sanitized, todayKey);
  return {
    data: reconciled,
    hadStoredRecord: true,
    didMutate:
      changed ||
      rawTrackingDate !== sanitized.trackingDate ||
      longestStreak !== record.longestStreak ||
      currentStreak !== record.currentStreak,
  };
}

/**
 * Checks whether the calendar day rolled over or if the user missed one or more days.
 * Missed day(s) reset `currentStreak` to `0` while keeping `longestStreak` and `unlockedBadges`.
 */
export function reconcileStreakForDate(
  state: MusicStreakData,
  todayKey: string = getLocalDateKey(),
): { data: MusicStreakData; changed: boolean } {
  let nextCurrentStreak = state.currentStreak;
  let nextDailySeconds = state.dailyListeningSeconds;
  let changed = false;

  if (state.trackingDate !== todayKey) {
    nextDailySeconds = 0;
    changed = true;
  }

  if (nextCurrentStreak > 0) {
    if (!state.lastListenedDate) {
      nextCurrentStreak = 0;
      changed = true;
    } else {
      const gap = diffCalendarDays(state.lastListenedDate, todayKey);
      // Completed today (0) or yesterday (1) keeps the streak alive; missing >= 1 full day resets it.
      if (gap >= 2 || gap < 0) {
        nextCurrentStreak = 0;
        changed = true;
      }
    }
  }

  if (!changed) {
    return { data: state, changed: false };
  }

  return {
    data: {
      ...state,
      currentStreak: nextCurrentStreak,
      dailyListeningSeconds: nextDailySeconds,
      trackingDate: todayKey,
    },
    changed: true,
  };
}

export interface ApplyListeningResult {
  data: MusicStreakData;
  completedTodayNow: boolean;
  newlyUnlockedBadges: StreakBadgeDefinition[];
}

/**
 * Credits whole seconds of real playback and updates daily completion, streak count,
 * `longestStreak`, `listeningDates`, and `unlockedBadges`.
 */
export function applyListeningSeconds(
  currentState: MusicStreakData,
  addedSeconds: number,
  todayKey: string = getLocalDateKey(),
): ApplyListeningResult {
  const safeAdded = Math.max(0, Math.floor(addedSeconds));
  const { data: baseState } = reconcileStreakForDate(currentState, todayKey);

  if (safeAdded === 0) {
    return {
      data: baseState,
      completedTodayNow: false,
      newlyUnlockedBadges: [],
    };
  }

  const nextDailySeconds = baseState.dailyListeningSeconds + safeAdded;
  const alreadyCompletedToday = baseState.lastListenedDate === todayKey;

  if (alreadyCompletedToday || nextDailySeconds < DAILY_STREAK_TARGET_SECONDS) {
    return {
      data: {
        ...baseState,
        dailyListeningSeconds: nextDailySeconds,
        trackingDate: todayKey,
      },
      completedTodayNow: false,
      newlyUnlockedBadges: [],
    };
  }

  // Transitioned to >= 60s for the first time today!
  const yesterdayKey = addDaysToDateKey(todayKey, -1);
  const continuedFromYesterday =
    baseState.lastListenedDate === yesterdayKey && baseState.currentStreak > 0;
  const nextCurrentStreak = continuedFromYesterday ? baseState.currentStreak + 1 : 1;
  const nextLongestStreak = Math.max(baseState.longestStreak, nextCurrentStreak);

  const nextDates = baseState.listeningDates.includes(todayKey)
    ? baseState.listeningDates
    : [...baseState.listeningDates, todayKey].sort();

  const existingBadges = new Set<StreakBadgeId>(baseState.unlockedBadges);
  const newlyUnlockedBadges: StreakBadgeDefinition[] = [];
  for (const badge of STREAK_BADGES) {
    if (nextCurrentStreak >= badge.requiredDays && !existingBadges.has(badge.id)) {
      existingBadges.add(badge.id);
      newlyUnlockedBadges.push(badge);
    }
  }

  return {
    data: {
      currentStreak: nextCurrentStreak,
      longestStreak: nextLongestStreak,
      lastListenedDate: todayKey,
      listeningDates: nextDates,
      dailyListeningSeconds: nextDailySeconds,
      trackingDate: todayKey,
      unlockedBadges: STREAK_BADGES.map((b) => b.id).filter((id) => existingBadges.has(id)),
    },
    completedTodayNow: true,
    newlyUnlockedBadges,
  };
}

/**
 * Returns the Monday..Sunday calendar strip for the week containing `todayKey`.
 */
export function getCurrentWeekDays(
  listeningDates: readonly string[],
  todayKey: string = getLocalDateKey(),
): StreakWeekDay[] {
  const parts = parseDateParts(todayKey);
  const reference = parts ? new Date(parts.year, parts.month - 1, parts.day) : new Date();
  const mondayOffset = (reference.getDay() + 6) % 7;
  const mondayKey = addDaysToDateKey(todayKey, -mondayOffset);
  const completedSet = new Set(listeningDates);

  const days: StreakWeekDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const dateKey = addDaysToDateKey(mondayKey, i);
    const dayParts = parseDateParts(dateKey);
    days.push({
      dateKey,
      dayOfWeekIndex: i,
      dayNumber: dayParts ? dayParts.day : 1,
      completed: completedSet.has(dateKey),
      isToday: dateKey === todayKey,
      isPast: dateKey < todayKey,
      isFuture: dateKey > todayKey,
    });
  }
  return days;
}

export function getNextBadgeProgress(
  currentStreak: number,
  unlockedBadges: readonly StreakBadgeId[],
): NextBadgeProgress {
  const unlockedSet = new Set(unlockedBadges);
  const nextBadge = STREAK_BADGES.find((badge) => !unlockedSet.has(badge.id)) ?? null;

  if (!nextBadge) {
    const maxBadge = STREAK_BADGES[STREAK_BADGES.length - 1];
    return {
      nextBadge: null,
      currentDays: currentStreak,
      targetDays: maxBadge?.requiredDays ?? 100,
      remainingDays: 0,
      percent: 100,
    };
  }

  const clampedDays = Math.min(currentStreak, nextBadge.requiredDays);
  const percent = Math.min(100, Math.round((clampedDays / nextBadge.requiredDays) * 100));

  return {
    nextBadge,
    currentDays: currentStreak,
    targetDays: nextBadge.requiredDays,
    remainingDays: Math.max(0, nextBadge.requiredDays - currentStreak),
    percent,
  };
}
