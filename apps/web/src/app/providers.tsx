import type { ThemeMode } from '@melofy/shared';
import type { ReactNode } from 'react';
import { AuthProvider } from '../features/auth/index.js';
import { PlayerProvider, PlayerRuntime, type PlayerState } from '../features/player/index.js';
import { AddToPlaylistProvider } from '../features/playlist/index.js';
import { ThemeProvider, useTheme, type ThemeSyncHandler } from '../features/settings/index.js';
import { MelofyToaster } from '../shared/components/Toast.js';
import {
  AuthSessionProvider,
  type AuthSessionContextValue,
} from '../shared/navigation/AuthGuard.js';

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

export function AppProviders({
  children,
  authState,
  initialTheme,
  initialPlayerState,
  onSyncTheme,
}: AppProvidersProps) {
  const inner = (
    <ThemeProvider initialTheme={initialTheme} onSyncTheme={onSyncTheme}>
      <PlayerProvider initialState={initialPlayerState}>
        <AddToPlaylistProvider>
          <PlayerRuntime />
          {children}
          <ThemedToaster />
        </AddToPlaylistProvider>
      </PlayerProvider>
    </ThemeProvider>
  );

  if (authState !== undefined) {
    return <AuthSessionProvider value={authState}>{inner}</AuthSessionProvider>;
  }

  return <AuthProvider>{inner}</AuthProvider>;
}
