import type { AuthMeDto, UserRole } from '@melofy/shared';
import { sanitizeReturnTo } from '@melofy/shared';
import { ShieldAlert } from 'lucide-react';
import { createContext, useContext, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Link, Navigate, Outlet, useLocation } from 'react-router-dom';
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

export interface RoleGuardProps {
  allowedRoles: readonly UserRole[];
  children?: ReactNode;
}

export function RoleGuard({ allowedRoles, children }: RoleGuardProps) {
  const { t, i18n } = useTranslation();
  const { status, user } = useAuthSession();
  const location = useLocation();

  if (status === 'unknown') {
    return (
      <div
        className="space-y-4 p-6"
        role="status"
        aria-busy="true"
        aria-label="Checking permissions"
      >
        <Skeleton className="h-8 w-48" label="Loading permissions" />
        <Skeleton className="h-32 w-full" label="Loading protected content" />
      </div>
    );
  }

  if (status === 'unauthenticated' || !user) {
    const safeReturnTo = sanitizeReturnTo(`${location.pathname}${location.search}`);
    const target = `/login?returnTo=${encodeURIComponent(safeReturnTo)}`;
    return <Navigate to={target} replace />;
  }

  if (!allowedRoles.includes(user.role)) {
    return (
      <section
        role="alert"
        aria-label="Access denied"
        className="mx-auto max-w-lg space-y-4 rounded-[var(--melofy-radius-lg)] border border-[var(--melofy-danger)]/40 bg-[var(--melofy-surface)] p-6 text-center"
      >
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--melofy-danger)]/10 text-[var(--melofy-danger)]">
          <ShieldAlert className="h-6 w-6" aria-hidden="true" />
        </div>
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase tracking-wider text-[var(--melofy-muted)]">
            {t('auth.forbiddenCode')}
          </p>
          <h1 className="text-xl font-bold text-[var(--melofy-text)]">
            {t('auth.accessDeniedTitle')}
          </h1>
          <p className="text-sm text-[var(--melofy-muted)]">
            {i18n.resolvedLanguage === 'vi'
              ? `Vai trò tài khoản (${user.role}) ${t('auth.accessDeniedDesc')}`
              : `Your account role (${user.role}) ${t('auth.accessDeniedDesc')}`}
          </p>
        </div>
        <Link
          to="/"
          className="inline-flex min-h-10 items-center justify-center rounded-[var(--melofy-radius-sm)] bg-[var(--melofy-primary)] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[var(--melofy-primary-hover)]"
        >
          {t('common.backHome')}
        </Link>
      </section>
    );
  }

  return children ? <>{children}</> : <Outlet />;
}
