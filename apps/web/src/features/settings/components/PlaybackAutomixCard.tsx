import { SlidersHorizontal } from 'lucide-react';
import { useId } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../shared/utils/cn.js';
import {
  MAX_CROSSFADE_SECONDS,
  MIN_CROSSFADE_SECONDS,
  useOptionalPlaybackPreferences,
} from '../../player/context/PlaybackPreferencesContext.js';

export function PlaybackAutomixCard() {
  const { t } = useTranslation();
  const prefsCtx = useOptionalPlaybackPreferences();
  const sliderId = useId();

  if (!prefsCtx) {
    return null;
  }

  const { preferences, setAutomixEnabled, setCrossfadeSeconds } = prefsCtx;
  const { automixEnabled, crossfadeSeconds } = preferences;

  return (
    <section
      aria-labelledby="settings-playback-heading"
      className="rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-4 sm:p-5"
    >
      <div className="flex items-center justify-between gap-4">
        <div className="flex min-w-0 items-center gap-2">
          <SlidersHorizontal
            className="h-4 w-4 shrink-0 text-[var(--melofy-accent)]"
            aria-hidden="true"
          />
          <h2 id="settings-playback-heading" className="truncate text-base font-semibold">
            {t('playback.automixTitle')}
          </h2>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={automixEnabled}
          aria-labelledby="settings-playback-heading"
          data-testid="automix-switch"
          onClick={() => setAutomixEnabled(!automixEnabled)}
          className={cn(
            'relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border border-transparent transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)] focus-visible:ring-offset-2 focus-visible:ring-offset-[var(--melofy-surface)]',
            automixEnabled ? 'bg-emerald-500' : 'bg-[var(--melofy-border)]',
          )}
        >
          <span
            aria-hidden="true"
            className={cn(
              'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200',
              automixEnabled ? 'translate-x-6' : 'translate-x-1',
            )}
          />
        </button>
      </div>

      {automixEnabled ? (
        <div className="mt-4 space-y-2 border-t border-[var(--melofy-border)]/70 pt-3.5">
          <div className="flex items-center justify-between gap-2">
            <label htmlFor={sliderId} className="text-sm font-medium text-[var(--melofy-muted)]">
              {t('playback.crossfadeTitle')}
            </label>
            <span
              data-testid="crossfade-value-label"
              className="rounded-full bg-[var(--melofy-accent-soft)] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[var(--melofy-accent)]"
            >
              {t('playback.secondsValue', { count: crossfadeSeconds })}
            </span>
          </div>

          <input
            id={sliderId}
            type="range"
            min={MIN_CROSSFADE_SECONDS}
            max={MAX_CROSSFADE_SECONDS}
            step={1}
            value={crossfadeSeconds}
            aria-label={t('playback.crossfadeTitle')}
            onChange={(event) => setCrossfadeSeconds(Number(event.target.value))}
            className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[var(--melofy-border)] accent-[var(--melofy-primary)]"
          />
          <div className="flex items-center justify-between text-[11px] font-medium tabular-nums text-[var(--melofy-muted)]">
            <span>{MIN_CROSSFADE_SECONDS}s</span>
            <span>5s</span>
            <span>{MAX_CROSSFADE_SECONDS}s</span>
          </div>
        </div>
      ) : null}
    </section>
  );
}
