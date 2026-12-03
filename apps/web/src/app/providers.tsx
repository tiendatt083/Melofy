import type { ReactNode } from 'react';
import { MelofyToaster } from '../shared/components/Toast.js';

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <>
      {children}
      <MelofyToaster />
    </>
  );
}
