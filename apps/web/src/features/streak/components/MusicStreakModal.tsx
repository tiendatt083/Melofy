import { Award, Calendar, Check, Flame, Lock, Sparkles, Trophy } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Badge } from '../../../shared/components/Badge.js';
import { Modal } from '../../../shared/components/Modal.js';
import { cn } from '../../../shared/utils/cn.js';
import { useOptionalMusicStreak } from '../context/MusicStreakContext.js';
import { DAILY_STREAK_TARGET_SECONDS, STREAK_BADGES } from '../types/streak.types.js';
import { getCurrentWeekDays, getNextBadgeProgress } from '../utils/streakEngine.js';

export interface MusicStreakModalProps {
  open: boolean;
  onClose: () => void;
}

const WEEKDAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

export function MusicStreakModal({ open, onClose }: MusicStreakModalProps) {
  const { t } = useTranslation();
  const streakContext = useOptionalMusicStreak();

  if (!streakContext || !streakContext.isEnabled) {
    return null;
  }

  const { streak, todayKey } = streakContext;
  const hasStreak = streak.currentStreak > 0;
  const completedToday = streak.lastListenedDate === todayKey;
  const clampedDailySeconds = Math.min(streak.dailyListeningSeconds, DAILY_STREAK_TARGET_SECONDS);
  const dailyPercent = Math.min(
    100,
    Math.round((clampedDailySeconds / DAILY_STREAK_TARGET_SECONDS) * 100),
  );

  const weekDays = getCurrentWeekDays(streak.listeningDates, todayKey);
  const nextBadgeProgress = getNextBadgeProgress(streak.currentStreak, streak.unlockedBadges);
  const unlockedSet = new Set(streak.unlockedBadges);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={t('streak.modalTitle')}
      description={t('streak.modalDesc')}
      size="md"
    >
      <div className="space-y-3.5 pr-1">
        {/* Compact Hero: Current streak + Longest streak + Today status */}
        <div
          className={cn(
            'flex flex-col gap-3 rounded-[var(--melofy-radius-md)] border p-3.5 sm:flex-row sm:items-center sm:justify-between',
            hasStreak
              ? 'border-orange-500/35 bg-gradient-to-br from-orange-500/15 via-red-500/10 to-transparent'
              : 'border-[var(--melofy-border)] bg-[var(--melofy-surface-hover)]/50',
          )}
        >
          <div className="flex items-center gap-3.5">
            <div
              className={cn(
                'flex h-12 w-12 shrink-0 items-center justify-center rounded-xl shadow-sm',
                hasStreak
                  ? 'bg-gradient-to-br from-amber-400 via-orange-500 to-red-600 text-white shadow-orange-500/25'
                  : 'border border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-muted)]',
              )}
            >
              <Flame
                aria-hidden="true"
                className={cn(
                  'h-7 w-7 melofy-flame-animate',
                  hasStreak ? 'fill-white/25 text-white' : 'text-[var(--melofy-muted)]',
                )}
              />
            </div>

            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-xl font-bold tracking-tight text-[var(--melofy-text)] sm:text-2xl">
                  {t('streak.daysCount', { count: streak.currentStreak })}
                </p>
                <Badge tone={completedToday ? 'accent' : 'neutral'} className="shrink-0">
                  <Sparkles className="h-3 w-3" aria-hidden="true" />
                  <span>
                    {completedToday ? t('streak.todayDoneBadge') : t('streak.todayPendingBadge')}
                  </span>
                </Badge>
              </div>
              <p className="mt-0.5 text-xs text-[var(--melofy-muted)]">
                {completedToday
                  ? t('streak.statusCompleted')
                  : t('streak.statusInProgress', {
                      remaining: Math.max(0, DAILY_STREAK_TARGET_SECONDS - clampedDailySeconds),
                    })}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)]/60 px-3 py-2">
            <Trophy className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <div>
              <p className="text-[11px] font-medium text-[var(--melofy-muted)]">
                {t('streak.longestLabel')}
              </p>
              <p className="text-sm font-bold tabular-nums text-[var(--melofy-text)]">
                {t('streak.daysCount', { count: streak.longestStreak })}
              </p>
            </div>
          </div>
        </div>

        {/* Weekly Calendar: Monday -> Sunday */}
        <section
          aria-labelledby="streak-week-heading"
          className="space-y-2.5 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)]/40 p-3.5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3
              id="streak-week-heading"
              className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--melofy-text)]"
            >
              <Calendar className="h-3.5 w-3.5 text-orange-500" aria-hidden="true" />
              <span>{t('streak.weekTitle')}</span>
            </h3>
            <span className="text-xs font-medium text-[var(--melofy-muted)]">
              {t('streak.weekCompletedCount', {
                completed: weekDays.filter((day) => day.completed).length,
              })}
            </span>
          </div>

          <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
            {weekDays.map((day) => {
              const weekdayKey = WEEKDAY_KEYS[day.dayOfWeekIndex] ?? 'mon';
              return (
                <div
                  key={day.dateKey}
                  data-date={day.dateKey}
                  data-completed={day.completed ? 'true' : 'false'}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-[var(--melofy-radius-sm)] border px-1 py-1.5 text-center transition-colors',
                    day.isToday
                      ? 'border-orange-500/60 bg-orange-500/10'
                      : 'border-transparent bg-[var(--melofy-surface)]/70',
                  )}
                >
                  <span className="text-[10px] font-semibold uppercase text-[var(--melofy-muted)]">
                    {t(`streak.weekdays.${weekdayKey}`)}
                  </span>

                  <span
                    aria-label={`${day.dateKey}: ${
                      day.completed ? t('streak.dayCompletedAria') : t('streak.dayIncompleteAria')
                    }`}
                    className={cn(
                      'flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold transition-transform',
                      day.completed
                        ? 'bg-gradient-to-br from-amber-400 via-orange-500 to-red-500 text-white shadow-sm shadow-orange-500/25'
                        : day.isToday
                          ? 'border border-dashed border-orange-500/70 text-[var(--melofy-text)]'
                          : 'border border-[var(--melofy-border)] text-[var(--melofy-muted)]',
                    )}
                  >
                    {day.completed ? (
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                    ) : (
                      day.dayNumber
                    )}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        {/* Progress bars: Today (0-60s) & Next Badge */}
        <div className="space-y-3 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)]/40 p-3.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[var(--melofy-text)]">
                {t('streak.todayProgressTitle')}
              </span>
              <span className="font-medium tabular-nums text-[var(--melofy-muted)]">
                {clampedDailySeconds} / {DAILY_STREAK_TARGET_SECONDS} {t('streak.secondsUnit')}
                {streak.dailyListeningSeconds > DAILY_STREAK_TARGET_SECONDS && (
                  <span className="ml-1 text-[var(--melofy-success)]">
                    ({t('streak.totalTodayHint', { seconds: streak.dailyListeningSeconds })})
                  </span>
                )}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={t('streak.todayProgressTitle')}
              aria-valuemin={0}
              aria-valuemax={DAILY_STREAK_TARGET_SECONDS}
              aria-valuenow={clampedDailySeconds}
              className="h-2 w-full overflow-hidden rounded-full bg-[var(--melofy-border)]/80"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 transition-all duration-300"
                style={{ width: `${dailyPercent}%` }}
              />
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[var(--melofy-text)]">
                {t('streak.nextBadgeTitle')}
              </span>
              <span className="font-medium tabular-nums text-[var(--melofy-muted)]">
                {nextBadgeProgress.nextBadge
                  ? `${t(nextBadgeProgress.nextBadge.titleKey)} (${nextBadgeProgress.currentDays}/${nextBadgeProgress.targetDays})`
                  : t('streak.allBadgesUnlocked')}
              </span>
            </div>
            <div
              role="progressbar"
              aria-label={t('streak.nextBadgeTitle')}
              aria-valuemin={0}
              aria-valuemax={nextBadgeProgress.targetDays}
              aria-valuenow={Math.min(nextBadgeProgress.currentDays, nextBadgeProgress.targetDays)}
              className="h-2 w-full overflow-hidden rounded-full bg-[var(--melofy-border)]/80"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[var(--melofy-primary)] to-orange-500 transition-all duration-300"
                style={{ width: `${nextBadgeProgress.percent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Badges List (Unlocked & Locked) */}
        <section aria-labelledby="streak-badges-heading" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3
              id="streak-badges-heading"
              className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[var(--melofy-text)]"
            >
              <Award className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
              <span>{t('streak.badgesTitle')}</span>
            </h3>
            <span className="text-xs font-medium tabular-nums text-[var(--melofy-muted)]">
              {streak.unlockedBadges.length} / {STREAK_BADGES.length}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {STREAK_BADGES.map((badge) => {
              const unlocked = unlockedSet.has(badge.id);
              return (
                <div
                  key={badge.id}
                  data-badge-id={badge.id}
                  data-unlocked={unlocked ? 'true' : 'false'}
                  className={cn(
                    'flex items-center gap-2.5 rounded-[var(--melofy-radius-sm)] border px-3 py-2 transition-colors',
                    unlocked
                      ? 'border-orange-500/40 bg-gradient-to-r from-orange-500/12 to-amber-500/5'
                      : 'border-[var(--melofy-border)] bg-[var(--melofy-surface)]/50 opacity-75',
                  )}
                >
                  <div
                    className={cn(
                      'flex h-8 w-8 shrink-0 items-center justify-center rounded-lg',
                      unlocked
                        ? 'bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-sm'
                        : 'border border-[var(--melofy-border)] bg-[var(--melofy-bg)] text-[var(--melofy-muted)]',
                    )}
                  >
                    {unlocked ? (
                      <Award className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <p className="truncate text-xs font-semibold text-[var(--melofy-text)]">
                        {t(badge.titleKey)}
                      </p>
                      <span
                        className={cn(
                          'shrink-0 rounded-full px-1.5 py-0.5 text-[10px] font-semibold',
                          unlocked
                            ? 'bg-orange-500/15 text-orange-600 dark:text-orange-400'
                            : 'bg-[var(--melofy-surface-hover)] text-[var(--melofy-muted)]',
                        )}
                      >
                        {t('streak.daysCount', { count: badge.requiredDays })}
                      </span>
                    </div>
                    <p className="truncate text-[11px] text-[var(--melofy-muted)]">
                      {unlocked ? t('streak.badgeUnlockedLabel') : t('streak.badgeLockedLabel')}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>
    </Modal>
  );
}
