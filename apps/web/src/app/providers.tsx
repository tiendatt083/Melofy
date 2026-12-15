import type { ThemeMode } from '@melofy/shared';
import { useCallback, useEffect, useRef, type ReactNode } from 'react';
import '../shared/i18n/i18n.js';
import { AuthProvider } from '../features/auth/context/AuthContext.js';
import { FollowedArtistsProvider } from '../features/library/context/FollowedArtistsContext.js';
import { LikedSongsProvider } from '../features/library/context/LikedSongsContext.js';
import {
  PlaybackPreferencesProvider,
  PlayerProvider,
  PlayerRuntime,
  type PlayerState,
} from '../features/player/index.js';
import { AddToPlaylistProvider } from '../features/playlist/context/AddToPlaylistContext.js';
import { MusicStreakProvider } from '../features/streak/index.js';
import {
  fetchThemePreference,
  updateThemePreference,
} from '../features/settings/services/settingsApi.js';
import {
  ThemeProvider,
  useTheme,
  type ThemeSyncHandler,
} from '../features/settings/theme/ThemeContext.js';
import { MelofyToaster } from '../shared/components/Toast.js';
import {
  AuthSessionProvider,
  useAuthSession,
  type AuthSessionContextValue,
} from '../shared/navigation/AuthGuard.js';
import { isAbortError, normalizeAxiosError } from '../shared/services/index.js';

interface AppProvidersProps {
  children: ReactNode;
  authState?: AuthSessionContextValue;
  initialTheme?: ThemeMode;
  initialPlayerState?: Partial<PlayerState>;
  onSyncTheme?: ThemeSyncHandler;
}

function ThemedToaster() {
  const { resolvedTheme } = useTheme();
  return <MelofyToaster theme={resolvedTheme} />;
}

function ThemePreferencesSync({ enabled }: { enabled: boolean }) {
  const { status, user } = useAuthSession();
  const { applySyncedTheme } = useTheme();
  const syncedUserIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      return;
    }

    if (status !== 'authenticated' || !user) {
      syncedUserIdRef.current = null;
      return;
    }

    if (syncedUserIdRef.current === user.id) {
      return;
    }

    const controller = new AbortController();

    const syncFromServer = async () => {
      try {
        const prefs = await fetchThemePreference(controller.signal);
        if (controller.signal.aborted) {
          return;
        }
        syncedUserIdRef.current = user.id;
        applySyncedTheme(prefs.theme);
      } catch (err) {
        if (isAbortError(err) || controller.signal.aborted) {
          return;
        }
        // Preserve local fallback theme if offline or unavailable, but hydrate from /auth/me if present
        if (user.preferences?.theme) {
          applySyncedTheme(user.preferences.theme);
        }
      }
    };

    void syncFromServer();

    return () => {
      controller.abort();
    };
  }, [applySyncedTheme, enabled, status, user]);

  return null;
}

function AuthAwareThemeProvider({
  children,
  initialTheme,
  onSyncTheme,
  enableAutoPreferencesSync,
}: {
  children: ReactNode;
  initialTheme?: ThemeMode;
  onSyncTheme?: ThemeSyncHandler;
  enableAutoPreferencesSync: boolean;
}) {
  const { status } = useAuthSession();

  const handleSyncTheme = useCallback<ThemeSyncHandler>(
    async (nextTheme) => {
      if (onSyncTheme) {
        await onSyncTheme(nextTheme);
        return;
      }
      if (status !== 'authenticated') {
        return;
      }
      try {
        await updateThemePreference(nextTheme);
      } catch (err) {
        throw new Error(normalizeAxiosError(err).message, { cause: err });
      }
    },
    [onSyncTheme, status],
  );

  return (
    <ThemeProvider initialTheme={initialTheme} onSyncTheme={handleSyncTheme}>
      <ThemePreferencesSync enabled={enableAutoPreferencesSync} />
      {children}
    </ThemeProvider>
  );
}

export function AppProviders({
  children,
  authState,
  initialTheme,
  initialPlayerState,
  onSyncTheme,
}: AppProvidersProps) {
  const inner = (
    <AuthAwareThemeProvider
      initialTheme={initialTheme}
      onSyncTheme={onSyncTheme}
      enableAutoPreferencesSync={authState === undefined && initialTheme === undefined}
    >
      <MusicStreakProvider>
        <PlaybackPreferencesProvider>
          <PlayerProvider initialState={initialPlayerState}>
            <FollowedArtistsProvider>
              <LikedSongsProvider>
                <AddToPlaylistProvider>
                  <PlayerRuntime />
                  {children}
                  <ThemedToaster />
                </AddToPlaylistProvider>
              </LikedSongsProvider>
            </FollowedArtistsProvider>
          </PlayerProvider>
        </PlaybackPreferencesProvider>
      </MusicStreakProvider>
    </AuthAwareThemeProvider>
  );

  if (authState !== undefined) {
    return <AuthSessionProvider value={authState}>{inner}</AuthSessionProvider>;
  }

  return <AuthProvider>{inner}</AuthProvider>;
}
