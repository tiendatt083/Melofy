import type { MusicSource, ThemeMode } from '@melofy/shared';
import type { ReactNode } from 'react';
import { PlayerProvider, PlayerRuntime, type PlayerState } from '../features/player/index.js';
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
  playerSource?: MusicSource;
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
  playerSource = 'demo',
  onSyncTheme,
}: AppProvidersProps) {
  return (
    <AuthSessionProvider value={authState}>
      <ThemeProvider initialTheme={initialTheme} onSyncTheme={onSyncTheme}>
        <PlayerProvider initialState={initialPlayerState}>
          <PlayerRuntime source={playerSource} />
          {children}
          <ThemedToaster />
        </PlayerProvider>
      </ThemeProvider>
    </AuthSessionProvider>
  );
}
