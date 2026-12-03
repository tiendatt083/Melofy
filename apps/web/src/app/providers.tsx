import type { ReactNode } from 'react';
import { MelofyToaster } from '../shared/components/Toast.js';
import {
  AuthSessionProvider,
  type AuthSessionContextValue,
} from '../shared/navigation/AuthGuard.js';

interface AppProvidersProps {
  children: ReactNode;
  authState?: AuthSessionContextValue;
}

export function AppProviders({ children, authState }: AppProvidersProps) {
  return (
    <AuthSessionProvider value={authState}>
      {children}
      <MelofyToaster />
    </AuthSessionProvider>
  );
}
