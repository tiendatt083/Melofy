import { Flame } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../shared/utils/cn.js';
import { useOptionalMusicStreak } from '../context/MusicStreakContext.js';
import { DAILY_STREAK_TARGET_SECONDS } from '../types/streak.types.js';

export interface StreakIndicatorButtonProps {
  onClick: () => void;
  isModalOpen?: boolean;
}

export function StreakIndicatorButton({
  onClick,
  isModalOpen = false,
}: StreakIndicatorButtonProps) {
  const { t } = useTranslation();
  const streakContext = useOptionalMusicStreak();

  if (!streakContext || !streakContext.isEnabled) {
    return null;
  }

  const { streak, todayKey } = streakContext;
  const hasStreak = streak.currentStreak > 0;
  const completedToday = streak.lastListenedDate === todayKey;
  const dailySeconds = Math.min(streak.dailyListeningSeconds, DAILY_STREAK_TARGET_SECONDS);

  return (
    <button
      type="button"
      onClick={onClick}
      aria-haspopup="dialog"
      aria-expanded={isModalOpen}
      data-testid="music-streak-button"
      aria-label={t('streak.buttonAriaLabel', {
        count: streak.currentStreak,
        seconds: dailySeconds,
        target: DAILY_STREAK_TARGET_SECONDS,
      })}
      title={t('streak.buttonTooltip', {
        count: streak.currentStreak,
        seconds: dailySeconds,
        target: DAILY_STREAK_TARGET_SECONDS,
      })}
      className={cn(
        'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-semibold tabular-nums transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]',
        hasStreak
          ? 'border-orange-500/40 bg-gradient-to-r from-orange-500/15 to-red-500/15 text-orange-600 hover:border-orange-500/70 hover:from-orange-500/20 hover:to-red-500/20 dark:text-orange-400'
          : 'border-[var(--melofy-border)] bg-[var(--melofy-surface)] text-[var(--melofy-muted)] hover:border-[var(--melofy-accent)]/60 hover:text-[var(--melofy-text)]',
      )}
    >
      <Flame
        aria-hidden="true"
        className={cn(
          'h-4 w-4 shrink-0 transition-transform duration-200',
          hasStreak
            ? 'fill-orange-500/25 text-orange-500 dark:text-orange-400'
            : 'text-[var(--melofy-muted)]',
          completedToday && 'melofy-flame-animate',
        )}
      />
      <span>{streak.currentStreak}</span>
    </button>
  );
}
