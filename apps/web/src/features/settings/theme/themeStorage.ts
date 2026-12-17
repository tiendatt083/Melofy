import { THEME_MODES, type ThemeMode } from '@melofy/shared';

export const THEME_STORAGE_KEY = 'melofy_theme';
export type ResolvedTheme = 'light' | 'dark';

export function parseThemeMode(raw: unknown): ThemeMode {
  if (typeof raw === 'string' && (THEME_MODES as readonly string[]).includes(raw)) {
    return raw as ThemeMode;
  }
  return 'SYSTEM';
}

export function readStoredTheme(): ThemeMode {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return 'SYSTEM';
    }
    return parseThemeMode(window.localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return 'SYSTEM';
  }
}

export function writeStoredTheme(theme: ThemeMode): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) {
      return;
    }
    window.localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Ignore storage quota or private-mode restrictions safely.
  }
}

export function getSystemResolvedTheme(): ResolvedTheme {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return 'dark';
    }
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  } catch {
    return 'dark';
  }
}

export function resolveThemeMode(theme: ThemeMode, systemTheme: ResolvedTheme): ResolvedTheme {
  if (theme === 'LIGHT') return 'light';
  if (theme === 'DARK') return 'dark';
  return systemTheme;
}

export function applyResolvedTheme(resolved: ResolvedTheme): void {
  if (typeof document === 'undefined') {
    return;
  }
  const root = document.documentElement;
  root.setAttribute('data-theme', resolved);
  root.classList.toggle('dark', resolved === 'dark');
}
