import type { ThemeMode } from '@melofy/shared';
import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { Dropdown, type DropdownItem } from '../../../shared/components/Dropdown.js';
import { useTheme } from '../theme/ThemeContext.js';

const THEME_LABELS: Record<ThemeMode, string> = {
  DARK: 'Dark',
  LIGHT: 'Light',
  SYSTEM: 'System',
};

export function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme();

  const triggerIcon =
    theme === 'SYSTEM' ? (
      <Monitor className="h-4 w-4" aria-hidden="true" />
    ) : resolvedTheme === 'dark' ? (
      <Moon className="h-4 w-4" aria-hidden="true" />
    ) : (
      <Sun className="h-4 w-4" aria-hidden="true" />
    );

  const items: DropdownItem[] = [
    {
      id: 'theme-dark',
      label: theme === 'DARK' ? 'Dark (Active)' : 'Dark',
      icon:
        theme === 'DARK' ? (
          <Check className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />
        ) : (
          <Moon className="h-4 w-4" aria-hidden="true" />
        ),
      onSelect: () => {
        void setTheme('DARK');
      },
    },
    {
      id: 'theme-light',
      label: theme === 'LIGHT' ? 'Light (Active)' : 'Light',
      icon:
        theme === 'LIGHT' ? (
          <Check className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />
        ) : (
          <Sun className="h-4 w-4" aria-hidden="true" />
        ),
      onSelect: () => {
        void setTheme('LIGHT');
      },
    },
    {
      id: 'theme-system',
      label: theme === 'SYSTEM' ? 'System (Active)' : 'System',
      icon:
        theme === 'SYSTEM' ? (
          <Check className="h-4 w-4 text-[var(--melofy-accent)]" aria-hidden="true" />
        ) : (
          <Monitor className="h-4 w-4" aria-hidden="true" />
        ),
      onSelect: () => {
        void setTheme('SYSTEM');
      },
    },
  ];

  return (
    <Dropdown
      triggerLabel={`Theme preference: ${THEME_LABELS[theme]}`}
      triggerIcon={triggerIcon}
      items={items}
      triggerClassName="border border-[var(--melofy-border)] bg-[var(--melofy-bg)] text-[var(--melofy-text)]"
    />
  );
}
