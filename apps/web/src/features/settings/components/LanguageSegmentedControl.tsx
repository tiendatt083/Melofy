import { useRef, type KeyboardEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { parseLanguage, setAppLanguage, type AppLanguage } from '../../../shared/i18n/i18n.js';
import { cn } from '../../../shared/utils/cn.js';

function EnglishFlagIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 rounded-full" aria-hidden="true">
      <clipPath id="melofy-en-circle">
        <circle cx="12" cy="12" r="12" />
      </clipPath>
      <g clipPath="url(#melofy-en-circle)">
        <rect width="24" height="24" fill="#012169" />
        <path d="M0 0L24 24M24 0L0 24" stroke="#ffffff" strokeWidth="4.2" />
        <path d="M0 0L24 24M24 0L0 24" stroke="#C8102E" strokeWidth="2.2" />
        <path d="M12 0V24M0 12H24" stroke="#ffffff" strokeWidth="6.5" />
        <path d="M12 0V24M0 12H24" stroke="#C8102E" strokeWidth="3.8" />
      </g>
    </svg>
  );
}

function VietnamFlagIcon() {
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 rounded-full" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#DA251D" />
      <polygon
        points="12,5.6 13.7,10.5 18.9,10.5 14.7,13.6 16.3,18.5 12,15.5 7.7,18.5 9.3,13.6 5.1,10.5 10.3,10.5"
        fill="#FFFF00"
      />
    </svg>
  );
}

export function LanguageSegmentedControl() {
  const { t, i18n } = useTranslation();
  const currentLang: AppLanguage = parseLanguage(i18n.resolvedLanguage ?? i18n.language) ?? 'en';
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const options = [
    { value: 'en' as AppLanguage, label: t('settings.languageEnglish'), Icon: EnglishFlagIcon },
    { value: 'vi' as AppLanguage, label: t('settings.languageVietnamese'), Icon: VietnamFlagIcon },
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
      void setAppLanguage(target.value);
      tabRefs.current[nextIndex]?.focus();
    }
  };

  return (
    <div
      role="tablist"
      aria-label={t('settings.languageAria')}
      className="inline-flex items-center gap-2.5"
    >
      {options.map(({ value, label, Icon }, index) => {
        const isSelected = currentLang === value;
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
              void setAppLanguage(value);
            }}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={cn(
              'group relative inline-flex h-10 w-10 items-center justify-center rounded-full border transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--melofy-accent)]',
              isSelected
                ? 'border-[var(--melofy-primary)] bg-[var(--melofy-primary)]/15 ring-2 ring-[var(--melofy-primary)]/40'
                : 'border-[var(--melofy-border)] bg-[var(--melofy-bg-elevated)] opacity-80 hover:border-[var(--melofy-accent)]/70 hover:opacity-100',
            )}
          >
            <Icon />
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
  );
}
