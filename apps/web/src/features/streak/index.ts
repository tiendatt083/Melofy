export { MusicStreakModal, type MusicStreakModalProps } from './components/MusicStreakModal.js';
export {
  StreakIndicatorButton,
  type StreakIndicatorButtonProps,
} from './components/StreakIndicatorButton.js';
export {
  MusicStreakProvider,
  useMusicStreak,
  useOptionalMusicStreak,
  type MusicStreakContextValue,
} from './context/MusicStreakContext.js';
export {
  getPlaybackLeaseStorageKey,
  getStreakStorageKey,
  readUserStreakFromStorage,
  releasePlaybackLease,
  tryAcquirePlaybackLease,
  writeUserStreakToStorage,
} from './services/streakStorage.js';
export {
  DAILY_STREAK_TARGET_SECONDS,
  STREAK_BADGES,
  type MusicStreakData,
  type NextBadgeProgress,
  type StreakBadgeDefinition,
  type StreakBadgeId,
  type StreakWeekDay,
} from './types/streak.types.js';
export {
  addDaysToDateKey,
  applyListeningSeconds,
  createEmptyStreakData,
  diffCalendarDays,
  getCurrentWeekDays,
  getLocalDateKey,
  getNextBadgeProgress,
  isValidDateKey,
  msUntilNextLocalMidnight,
  parseStoredStreakData,
  reconcileStreakForDate,
} from './utils/streakEngine.js';
