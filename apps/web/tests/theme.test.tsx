import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  THEME_STORAGE_KEY,
  ThemeProvider,
  ThemeSegmentedControl,
  ThemeToggle,
  parseThemeMode,
  readStoredTheme,
  useTheme,
} from '../src/features/settings/index.js';

function createMockMatchMedia(initialMatches: boolean) {
  let matches = initialMatches;
  const listeners = new Set<(event: MediaQueryListEvent) => void>();

  const mql = {
    get matches() {
      return matches;
    },
    media: '(prefers-color-scheme: dark)',
    onchange: null,
    addEventListener: vi.fn((type: string, cb: (event: MediaQueryListEvent) => void) => {
      if (type === 'change') listeners.add(cb);
    }),
    removeEventListener: vi.fn((type: string, cb: (event: MediaQueryListEvent) => void) => {
      if (type === 'change') listeners.delete(cb);
    }),
    addListener: vi.fn(),
    removeListener: vi.fn(),
    dispatchEvent: vi.fn(),
  };

  return {
    mql,
    listeners,
    emitChange(nextMatches: boolean) {
      matches = nextMatches;
      const event = { matches: nextMatches, media: mql.media } as MediaQueryListEvent;
      listeners.forEach((cb) => cb(event));
    },
  };
}

function ThemeStatusProbe() {
  const { theme, resolvedTheme } = useTheme();
  return (
    <div data-testid="theme-probe">
      {theme}:{resolvedTheme}
    </div>
  );
}

describe('A04 Theme & preferences UI', () => {
  beforeEach(() => {
    window.localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.classList.remove('dark');
  });

  it('validates stored theme mode and falls back safely on invalid/corrupt localStorage', () => {
    expect(parseThemeMode('DARK')).toBe('DARK');
    expect(parseThemeMode('LIGHT')).toBe('LIGHT');
    expect(parseThemeMode('SYSTEM')).toBe('SYSTEM');
    expect(parseThemeMode('dark')).toBe('SYSTEM');
    expect(parseThemeMode('neon')).toBe('SYSTEM');
    expect(parseThemeMode(null)).toBe('SYSTEM');

    window.localStorage.setItem(THEME_STORAGE_KEY, 'invalid-value');
    expect(readStoredTheme()).toBe('SYSTEM');

    const spy = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('SecurityError');
    });
    expect(readStoredTheme()).toBe('SYSTEM');
    spy.mockRestore();
  });

  it('updates DOM only in SYSTEM mode and cleans up matchMedia listeners without leaks', async () => {
    const user = userEvent.setup();
    const mock = createMockMatchMedia(false);
    const originalMatchMedia = window.matchMedia;
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: vi.fn(() => mock.mql),
    });

    try {
      const { unmount } = render(
        <ThemeProvider>
          <ThemeStatusProbe />
          <ThemeSegmentedControl />
        </ThemeProvider>,
      );

      expect(screen.getByTestId('theme-probe')).toHaveTextContent('SYSTEM:light');
      expect(document.documentElement).toHaveAttribute('data-theme', 'light');
      expect(mock.listeners.size).toBe(1);

      act(() => {
        mock.emitChange(true);
      });
      expect(screen.getByTestId('theme-probe')).toHaveTextContent('SYSTEM:dark');
      expect(document.documentElement).toHaveAttribute('data-theme', 'dark');

      // Switch to LIGHT -> system listener must detach and system changes must be ignored
      await user.click(screen.getByRole('tab', { name: 'Light' }));
      expect(screen.getByTestId('theme-probe')).toHaveTextContent('LIGHT:light');
      expect(window.localStorage.getItem(THEME_STORAGE_KEY)).toBe('LIGHT');
      expect(mock.mql.removeEventListener).toHaveBeenCalledTimes(1);
      expect(mock.listeners.size).toBe(0);

      act(() => {
        mock.emitChange(false);
        mock.emitChange(true);
      });
      expect(screen.getByTestId('theme-probe')).toHaveTextContent('LIGHT:light');

      // Switch back to SYSTEM, then unmount -> listener cleanly removed
      await user.click(screen.getByRole('tab', { name: 'System' }));
      expect(mock.listeners.size).toBe(1);
      unmount();
      expect(mock.listeners.size).toBe(0);
    } finally {
      Object.defineProperty(window, 'matchMedia', {
        writable: true,
        value: originalMatchMedia,
      });
    }
  });

  it('supports keyboard theme switching via ThemeToggle and ThemeSegmentedControl', async () => {
    const user = userEvent.setup();

    render(
      <ThemeProvider initialTheme="DARK">
        <ThemeStatusProbe />
        <ThemeToggle />
        <ThemeSegmentedControl />
      </ThemeProvider>,
    );

    const toggleTrigger = screen.getByRole('button', { name: 'Theme preference: Dark' });
    toggleTrigger.focus();
    await user.keyboard('{Enter}');
    await user.keyboard('{ArrowDown}');
    await user.keyboard('{Enter}');

    expect(screen.getByTestId('theme-probe')).toHaveTextContent('LIGHT:light');
    expect(document.documentElement).toHaveAttribute('data-theme', 'light');

    const lightTab = screen.getByRole('tab', { name: 'Light' });
    lightTab.focus();
    await user.keyboard('{ArrowRight}');
    expect(screen.getByTestId('theme-probe')).toHaveTextContent('SYSTEM:light');
  });

  it('invokes optional server sync hook and surfaces sync error without crashing guest UI', async () => {
    const user = userEvent.setup();
    const onSyncTheme = vi.fn().mockRejectedValueOnce(new Error('Network unavailable'));

    render(
      <ThemeProvider initialTheme="DARK" onSyncTheme={onSyncTheme}>
        <ThemeStatusProbe />
        <ThemeSegmentedControl />
      </ThemeProvider>,
    );

    await user.click(screen.getByRole('tab', { name: 'Light' }));
    expect(onSyncTheme).toHaveBeenCalledWith('LIGHT');
    expect(screen.getByTestId('theme-probe')).toHaveTextContent('LIGHT:light');
    expect(screen.getByRole('alert')).toHaveTextContent('Network unavailable');
  });
});
