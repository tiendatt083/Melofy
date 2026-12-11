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
  const switchLabelId = useId();

  if (!prefsCtx) {
    return null;
  }

  const { preferences, setAutomixEnabled, setCrossfadeSeconds } = prefsCtx;
  const { automixEnabled, crossfadeSeconds } = preferences;
  const effectiveSeconds = automixEnabled ? crossfadeSeconds : 0;

  return (
    <section
      aria-labelledby="settings-playback-heading"
      className="space-y-5 rounded-[var(--melofy-radius-md)] border border-[var(--melofy-border)] bg-[var(--melofy-surface)] p-5 sm:p-6"
    >
      <div className="space-y-1">
        <div className="flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />
          <h2 id="settings-playback-heading" className="text-base font-semibold">
            {t('playback.sectionTitle')}
          </h2>
        </div>
        <p className="text-sm text-[var(--melofy-muted)]">{t('playback.sectionDesc')}</p>
      </div>

      {/* Automix Toggle Switch */}
      <div className="flex items-center justify-between gap-4 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)]/45 p-4">
        <div className="min-w-0 flex-1 space-y-0.5">
          <p id={switchLabelId} className="text-sm font-semibold text-[var(--melofy-text)]">
            {t('playback.automixTitle')}
          </p>
          <p className="text-xs text-[var(--melofy-muted)]">{t('playback.automixDesc')}</p>
        </div>

        <button
          type="button"
          role="switch"
          aria-checked={automixEnabled}
          aria-labelledby={switchLabelId}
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

      {/* Crossfade Duration Slider (0s - 12s) */}
      <div className="space-y-3 rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg)]/45 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <label htmlFor={sliderId} className="text-sm font-semibold text-[var(--melofy-text)]">
            {t('playback.crossfadeTitle')}
          </label>
          <span
            data-testid="crossfade-value-label"
            className={cn(
              'rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums',
              automixEnabled && crossfadeSeconds > 0
                ? 'bg-[var(--melofy-accent-soft)] text-[var(--melofy-accent)]'
                : 'bg-[var(--melofy-surface-hover)] text-[var(--melofy-muted)]',
            )}
          >
            {!automixEnabled || crossfadeSeconds === 0
              ? t('playback.crossfadeOff')
              : t('playback.secondsValue', { count: crossfadeSeconds })}
          </span>
        </div>

        <p className="text-xs text-[var(--melofy-muted)]">{t('playback.crossfadeDesc')}</p>

        <div className="space-y-1.5 pt-1">
          <input
            id={sliderId}
            type="range"
            min={MIN_CROSSFADE_SECONDS}
            max={MAX_CROSSFADE_SECONDS}
            step={1}
            value={effectiveSeconds}
            aria-label={t('playback.crossfadeTitle')}
            onChange={(event) => setCrossfadeSeconds(Number(event.target.value))}
            className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-[var(--melofy-border)] accent-[var(--melofy-primary)]"
          />
          <div className="flex items-center justify-between text-[11px] font-medium tabular-nums text-[var(--melofy-muted)]">
            <span>{t('playback.crossfadeOff')}</span>
            <span>6s</span>
            <span>{MAX_CROSSFADE_SECONDS}s</span>
          </div>
        </div>
      </div>
    </section>
  );
}
