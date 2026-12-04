import type { AuthMeDto } from '@melofy/shared';
import { sanitizeReturnTo } from '@melofy/shared';
import { createContext, useContext, type ReactNode } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { Skeleton } from '../components/Skeleton.js';

export type AuthStatus = 'unknown' | 'authenticated' | 'unauthenticated';

export interface AuthSessionContextValue {
  status: AuthStatus;
  user: AuthMeDto | null;
}

const DEFAULT_AUTH_STATE: AuthSessionContextValue = {
  status: 'unauthenticated',
  user: null,
};

const AuthSessionContext = createContext<AuthSessionContextValue>(DEFAULT_AUTH_STATE);

export interface AuthSessionProviderProps {
  value?: AuthSessionContextValue;
  children: ReactNode;
}

export function AuthSessionProvider({
  value = DEFAULT_AUTH_STATE,
  children,
}: AuthSessionProviderProps) {
  return <AuthSessionContext.Provider value={value}>{children}</AuthSessionContext.Provider>;
}

export function useAuthSession(): AuthSessionContextValue {
  return useContext(AuthSessionContext);
}

export function AuthGuard({ children }: { children?: ReactNode }) {
  const { status } = useAuthSession();
  const location = useLocation();

  if (status === 'unknown') {
    return (
      <div className="space-y-4 p-6" role="status" aria-busy="true" aria-label="Checking session">
        <Skeleton className="h-8 w-48" label="Loading page title" />
        <Skeleton className="h-32 w-full" label="Loading protected content" />
      </div>
    );
  }

  if (status === 'unauthenticated') {
    const safeReturnTo = sanitizeReturnTo(`${location.pathname}${location.search}`);
    const target = `/login?returnTo=${encodeURIComponent(safeReturnTo)}`;
    return <Navigate to={target} replace />;
  }

  return children ? <>{children}</> : <Outlet />;
}
