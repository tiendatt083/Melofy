import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { useAuthSession } from '../../../shared/navigation/AuthGuard.js';

export const MIN_CROSSFADE_SECONDS = 1;
export const MAX_CROSSFADE_SECONDS = 10;
export const DEFAULT_CROSSFADE_SECONDS = 5;

const STORAGE_KEY_PREFIX = 'melofy_playback_prefs_';

export interface PlaybackPreferences {
  automixEnabled: boolean;
  crossfadeSeconds: number;
}

export const DEFAULT_PLAYBACK_PREFERENCES: PlaybackPreferences = {
  automixEnabled: false,
  crossfadeSeconds: DEFAULT_CROSSFADE_SECONDS,
};

export interface PlaybackPreferencesContextValue {
  preferences: PlaybackPreferences;
  setAutomixEnabled: (enabled: boolean) => void;
  setCrossfadeSeconds: (seconds: number) => void;
}

const PlaybackPreferencesContext = createContext<PlaybackPreferencesContextValue | null>(null);

export function clampCrossfadeSeconds(seconds: number): number {
  if (!Number.isFinite(seconds)) {
    return DEFAULT_CROSSFADE_SECONDS;
  }
  return Math.min(MAX_CROSSFADE_SECONDS, Math.max(MIN_CROSSFADE_SECONDS, Math.round(seconds)));
}

export function computeEqualPowerGains(progress: number): { outGain: number; inGain: number } {
  const t = Math.min(1, Math.max(0, Number.isFinite(progress) ? progress : 0));
  const angle = (t * Math.PI) / 2;
  return {
    outGain: t >= 1 ? 0 : Math.cos(angle),
    inGain: t <= 0 ? 0 : Math.sin(angle),
  };
}

export function getPlaybackPreferencesStorageKey(userId: string): string {
  return `${STORAGE_KEY_PREFIX}${userId}`;
}

export function parsePlaybackPreferences(raw: string | null): PlaybackPreferences {
  if (!raw) {
    return DEFAULT_PLAYBACK_PREFERENCES;
  }
  try {
    const parsed = JSON.parse(raw) as Partial<PlaybackPreferences>;
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return DEFAULT_PLAYBACK_PREFERENCES;
    }
    return {
      automixEnabled:
        typeof parsed.automixEnabled === 'boolean'
          ? parsed.automixEnabled
          : DEFAULT_PLAYBACK_PREFERENCES.automixEnabled,
      crossfadeSeconds:
        typeof parsed.crossfadeSeconds === 'number'
          ? clampCrossfadeSeconds(parsed.crossfadeSeconds)
          : DEFAULT_PLAYBACK_PREFERENCES.crossfadeSeconds,
    };
  } catch {
    return DEFAULT_PLAYBACK_PREFERENCES;
  }
}

function safeReadPreferences(userId: string): PlaybackPreferences {
  try {
    if (typeof window === 'undefined') {
      return DEFAULT_PLAYBACK_PREFERENCES;
    }
    return parsePlaybackPreferences(
      window.localStorage.getItem(getPlaybackPreferencesStorageKey(userId)),
    );
  } catch {
    return DEFAULT_PLAYBACK_PREFERENCES;
  }
}

function safeWritePreferences(userId: string, prefs: PlaybackPreferences): void {
  try {
    if (typeof window !== 'undefined') {
      window.localStorage.setItem(getPlaybackPreferencesStorageKey(userId), JSON.stringify(prefs));
    }
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function PlaybackPreferencesProvider({ children }: { children: ReactNode }) {
  const { status: authStatus, user } = useAuthSession();
  const activeUserId =
    authStatus === 'unknown'
      ? null
      : authStatus === 'authenticated' && user?.id
        ? user.id
        : 'guest';

  const [preferences, setPreferences] = useState<PlaybackPreferences>(DEFAULT_PLAYBACK_PREFERENCES);
  const activeUserIdRef = useRef<string | null>(activeUserId);
  activeUserIdRef.current = activeUserId;

  useEffect(() => {
    if (!activeUserId) {
      setPreferences(DEFAULT_PLAYBACK_PREFERENCES);
      return;
    }
    setPreferences(safeReadPreferences(activeUserId));
  }, [activeUserId]);

  useEffect(() => {
    if (!activeUserId) {
      return;
    }
    const targetKey = getPlaybackPreferencesStorageKey(activeUserId);
    const handleStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === targetKey) {
        setPreferences(safeReadPreferences(activeUserId));
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => {
      window.removeEventListener('storage', handleStorage);
    };
  }, [activeUserId]);

  const setAutomixEnabled = useCallback((enabled: boolean) => {
    setPreferences((prev) => {
      const next: PlaybackPreferences = {
        automixEnabled: enabled,
        crossfadeSeconds:
          prev.crossfadeSeconds < MIN_CROSSFADE_SECONDS
            ? DEFAULT_CROSSFADE_SECONDS
            : clampCrossfadeSeconds(prev.crossfadeSeconds),
      };
      const userId = activeUserIdRef.current;
      if (userId) {
        safeWritePreferences(userId, next);
      }
      return next;
    });
  }, []);

  const setCrossfadeSeconds = useCallback((seconds: number) => {
    const clamped = clampCrossfadeSeconds(seconds);
    setPreferences((prev) => {
      const next: PlaybackPreferences = {
        automixEnabled: clamped > 0 ? true : prev.automixEnabled,
        crossfadeSeconds: clamped,
      };
      const userId = activeUserIdRef.current;
      if (userId) {
        safeWritePreferences(userId, next);
      }
      return next;
    });
  }, []);

  const value = useMemo<PlaybackPreferencesContextValue>(
    () => ({
      preferences,
      setAutomixEnabled,
      setCrossfadeSeconds,
    }),
    [preferences, setAutomixEnabled, setCrossfadeSeconds],
  );

  return (
    <PlaybackPreferencesContext.Provider value={value}>
      {children}
    </PlaybackPreferencesContext.Provider>
  );
}

export function usePlaybackPreferences(): PlaybackPreferencesContextValue {
  const ctx = useContext(PlaybackPreferencesContext);
  if (!ctx) {
    throw new Error('usePlaybackPreferences must be used within a PlaybackPreferencesProvider');
  }
  return ctx;
}

export function useOptionalPlaybackPreferences(): PlaybackPreferencesContextValue | null {
  return useContext(PlaybackPreferencesContext);
}
