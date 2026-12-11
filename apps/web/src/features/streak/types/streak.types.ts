export const DAILY_STREAK_TARGET_SECONDS = 60;

export type StreakBadgeId =
  'streak_1' | 'streak_3' | 'streak_7' | 'streak_14' | 'streak_30' | 'streak_100';

export interface StreakBadgeDefinition {
  id: StreakBadgeId;
  requiredDays: number;
  titleKey: string;
  descriptionKey: string;
}

export const STREAK_BADGES: readonly StreakBadgeDefinition[] = [
  {
    id: 'streak_1',
    requiredDays: 1,
    titleKey: 'streak.badges.streak_1.title',
    descriptionKey: 'streak.badges.streak_1.desc',
  },
  {
    id: 'streak_3',
    requiredDays: 3,
    titleKey: 'streak.badges.streak_3.title',
    descriptionKey: 'streak.badges.streak_3.desc',
  },
  {
    id: 'streak_7',
    requiredDays: 7,
    titleKey: 'streak.badges.streak_7.title',
    descriptionKey: 'streak.badges.streak_7.desc',
  },
  {
    id: 'streak_14',
    requiredDays: 14,
    titleKey: 'streak.badges.streak_14.title',
    descriptionKey: 'streak.badges.streak_14.desc',
  },
  {
    id: 'streak_30',
    requiredDays: 30,
    titleKey: 'streak.badges.streak_30.title',
    descriptionKey: 'streak.badges.streak_30.desc',
  },
  {
    id: 'streak_100',
    requiredDays: 100,
    titleKey: 'streak.badges.streak_100.title',
    descriptionKey: 'streak.badges.streak_100.desc',
  },
] as const;

export interface MusicStreakData {
  currentStreak: number;
  longestStreak: number;
  lastListenedDate: string | null;
  listeningDates: string[];
  dailyListeningSeconds: number;
  trackingDate: string;
  unlockedBadges: StreakBadgeId[];
}

export interface StreakWeekDay {
  dateKey: string;
  dayOfWeekIndex: number; // 0 = Monday ... 6 = Sunday
  dayNumber: number;
  completed: boolean;
  isToday: boolean;
  isPast: boolean;
  isFuture: boolean;
}

export interface NextBadgeProgress {
  nextBadge: StreakBadgeDefinition | null;
  currentDays: number;
  targetDays: number;
  remainingDays: number;
  percent: number;
}
