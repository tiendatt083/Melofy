import type { ThemeMode } from '@melofy/shared';
import { Monitor, Moon, Sun } from 'lucide-react';
import { useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '../../../shared/utils/cn.js';
import { useTheme } from '../theme/ThemeContext.js';

export function ThemeSegmentedControl() {
  const { t } = useTranslation();
  const { theme, isSyncing, syncError, setTheme } = useTheme();
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const options = [
    { value: 'DARK' as ThemeMode, label: t('settings.themeDark'), Icon: Moon },
    { value: 'LIGHT' as ThemeMode, label: t('settings.themeLight'), Icon: Sun },
    { value: 'SYSTEM' as ThemeMode, label: t('settings.themeSystem'), Icon: Monitor },
  ];

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % options.length;
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + options.length) % options.length;
    else if (event.key === 'Home') nextIndex = 0;
    else if (event.key === 'End') nextIndex = options.length - 1;
    if (nextIndex === null) return;

    event.preventDefault();
    const target = options[nextIndex];
    if (target) {
      void setTheme(target.value);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div className="space-y-2">
      <div
        role="tablist"
        aria-label={t('settings.themeAria')}
        className="inline-flex items-center gap-2.5"
      >
        {options.map(({ value, label, Icon }, index) => {
          const isSelected = theme === value;
          return (
            <button
              key={value}
              ref={(el) => {
                tabRefs.current[index] = el;
              }}
              type="button"
              role="tab"
              aria-selected={isSelected}
              aria-label={label}
              tabIndex={isSelected ? 0 : -1}
              onClick={() => {
                void setTheme(value);
              }}
              onKeyDown={(e) => handleKeyDown(e, index)}
              className={cn(
                'group relative inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]',
                isSelected
                  ? 'border-[var(--melofy-primary)] bg-[var(--melofy-primary)] text-white shadow-sm'
                  : 'border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] text-[var(--melofy-muted)] hover:border-[var(--melofy-accent)]/70 hover:bg-[var(--melofy-accent-soft)] hover:text-[var(--melofy-accent)]',
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute bottom-full left-1/2 z-20 mb-2 -translate-x-1/2 scale-95 whitespace-nowrap rounded-[var(--melofy-radius-sm)] border border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] px-2.5 py-1 text-xs font-medium text-[var(--melofy-text)] opacity-0 shadow-md transition-all duration-150 group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100"
              >
                {label}
              </span>
            </button>
          );
        })}
      </div>

      {isSyncing && (
        <p className="text-xs text-[var(--melofy-muted)]" role="status">
          {t('settings.themeSaving')}
        </p>
      )}
      {syncError && (
        <p className="text-xs text-[var(--melofy-danger)]" role="alert">
          {syncError}
        </p>
      )}
    </div>
  );
}
