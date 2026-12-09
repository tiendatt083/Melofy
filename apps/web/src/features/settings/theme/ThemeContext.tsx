import type { ThemeMode } from '@melofy/shared';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  applyResolvedTheme,
  getSystemResolvedTheme,
  parseThemeMode,
  readStoredTheme,
  resolveThemeMode,
  writeStoredTheme,
  type ResolvedTheme,
} from './themeStorage.js';

export type ThemeSyncHandler = (theme: ThemeMode) => Promise<void>;

export interface ThemeContextValue {
  theme: ThemeMode;
  resolvedTheme: ResolvedTheme;
  isSyncing: boolean;
  syncError: string | null;
  setTheme: (nextTheme: ThemeMode) => Promise<void>;
  cycleTheme: () => Promise<void>;
  applySyncedTheme: (nextTheme: ThemeMode, options?: { persistLocal?: boolean }) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export interface ThemeProviderProps {
  children: ReactNode;
  initialTheme?: ThemeMode;
  onSyncTheme?: ThemeSyncHandler;
}

const THEME_CYCLE_ORDER: readonly ThemeMode[] = ['DARK', 'LIGHT', 'SYSTEM'];

export function ThemeProvider({ children, initialTheme, onSyncTheme }: ThemeProviderProps) {
  const [theme, setThemeState] = useState<ThemeMode>(() =>
    initialTheme ? parseThemeMode(initialTheme) : readStoredTheme(),
  );
  const [systemTheme, setSystemTheme] = useState<ResolvedTheme>(() => getSystemResolvedTheme());
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);

  const resolvedTheme = resolveThemeMode(theme, systemTheme);

  useEffect(() => {
    applyResolvedTheme(resolvedTheme);
  }, [resolvedTheme]);

  useEffect(() => {
    if (
      theme !== 'SYSTEM' ||
      typeof window === 'undefined' ||
      typeof window.matchMedia !== 'function'
    ) {
      return;
    }

    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    setSystemTheme(mediaQuery.matches ? 'dark' : 'light');

    const handleChange = (event: MediaQueryListEvent) => {
      setSystemTheme(event.matches ? 'dark' : 'light');
    };

    if (typeof mediaQuery.addEventListener === 'function') {
      mediaQuery.addEventListener('change', handleChange);
      return () => {
        mediaQuery.removeEventListener('change', handleChange);
      };
    }

    mediaQuery.addListener(handleChange);
    return () => {
      mediaQuery.removeListener(handleChange);
    };
  }, [theme]);

  const setTheme = useCallback(
    async (nextInput: ThemeMode) => {
      const validated = parseThemeMode(nextInput);
      setThemeState(validated);
      writeStoredTheme(validated);
      setSyncError(null);

      if (onSyncTheme) {
        setIsSyncing(true);
        try {
          await onSyncTheme(validated);
        } catch (err) {
          setSyncError(err instanceof Error ? err.message : 'Failed to save theme preference');
        } finally {
          setIsSyncing(false);
        }
      }
    },
    [onSyncTheme],
  );

  const applySyncedTheme = useCallback(
    (nextInput: ThemeMode, options?: { persistLocal?: boolean }) => {
      const validated = parseThemeMode(nextInput);
      setThemeState(validated);
      if (options?.persistLocal) {
        writeStoredTheme(validated);
      }
      setSyncError(null);
    },
    [],
  );

  const cycleTheme = useCallback(async () => {
    const idx = THEME_CYCLE_ORDER.indexOf(theme);
    const next = THEME_CYCLE_ORDER[(idx + 1) % THEME_CYCLE_ORDER.length] ?? 'DARK';
    await setTheme(next);
  }, [setTheme, theme]);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      resolvedTheme,
      isSyncing,
      syncError,
      setTheme,
      cycleTheme,
      applySyncedTheme,
    }),
    [applySyncedTheme, cycleTheme, isSyncing, resolvedTheme, setTheme, syncError, theme],
  );

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error('useTheme must be used inside ThemeProvider');
  }
  return ctx;
}
