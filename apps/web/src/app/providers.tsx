import type { ThemeMode } from '@melofy/shared';
import type { ReactNode } from 'react';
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
  onSyncTheme,
}: AppProvidersProps) {
  return (
    <AuthSessionProvider value={authState}>
      <ThemeProvider initialTheme={initialTheme} onSyncTheme={onSyncTheme}>
        {children}
        <ThemedToaster />
      </ThemeProvider>
    </AuthSessionProvider>
  );
}
