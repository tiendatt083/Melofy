import type { ThemeMode } from '@melofy/shared';
import { Tabs, type TabOption } from '../../../shared/components/Tabs.js';
import { useTheme } from '../theme/ThemeContext.js';

const THEME_OPTIONS: readonly TabOption<ThemeMode>[] = [
  { value: 'DARK', label: 'Dark' },
  { value: 'LIGHT', label: 'Light' },
  { value: 'SYSTEM', label: 'System' },
];

export function ThemeSegmentedControl() {
  const { theme, isSyncing, syncError, setTheme } = useTheme();

  return (
    <div className="space-y-2">
      <Tabs
        ariaLabel="Choose appearance theme"
        items={THEME_OPTIONS}
        value={theme}
        onChange={(next) => {
          void setTheme(next);
        }}
      />
      {isSyncing && (
        <p className="text-xs text-[var(--melofy-muted)]" role="status">
          Saving theme preference...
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
