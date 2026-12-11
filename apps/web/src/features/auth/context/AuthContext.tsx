import type { AuthMeDto, AuthProvidersDto } from '@melofy/shared';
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
import { AuthSessionProvider, type AuthStatus } from '../../../shared/navigation/AuthGuard.js';
import {
  clearCsrfToken,
  isAbortError,
  normalizeAxiosError,
  setCsrfToken,
  setUnauthorizedHandler,
  type ApiClientError,
} from '../../../shared/services/index.js';
import {
  getAuthMe,
  getAuthProviders,
  loginWithDevDemo,
  logoutSession,
  type DevDemoUserSlot,
} from '../services/authApi.js';

export interface AuthContextValue {
  status: AuthStatus;
  user: AuthMeDto | null;
  providers: AuthProvidersDto | null;
  providersLoading: boolean;
  isMutating: boolean;
  sessionVersion: number;
  authError: ApiClientError | null;
  refreshSession: () => Promise<AuthMeDto | null>;
  refreshProviders: () => Promise<AuthProvidersDto | null>;
  signInDevDemo: (userSlot?: DevDemoUserSlot) => Promise<AuthMeDto>;
  logout: () => Promise<void>;
  clearLocalSession: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export interface AuthProviderProps {
  children: ReactNode;
  onSessionCleared?: () => void;
}

/**
 * Manages authenticated session bootstrap (`GET /auth/me`), provider flags,
 * in-memory CSRF token lifecycle, 401 expiry handling, and clean logout resets.
 */
export function AuthProvider({ children, onSessionCleared }: AuthProviderProps) {
  const [status, setStatus] = useState<AuthStatus>('unknown');
  const [user, setUser] = useState<AuthMeDto | null>(null);
  const [providers, setProviders] = useState<AuthProvidersDto | null>(null);
  const [providersLoading, setProvidersLoading] = useState(true);
  const [isMutating, setIsMutating] = useState(false);
  const [sessionVersion, setSessionVersion] = useState(0);
  const [authError, setAuthError] = useState<ApiClientError | null>(null);

  const onSessionClearedRef = useRef(onSessionCleared);
  onSessionClearedRef.current = onSessionCleared;
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
    };
  }, []);

  const clearLocalSession = useCallback(() => {
    clearCsrfToken();
    setUser(null);
    setStatus('unauthenticated');
    setSessionVersion((v) => v + 1);
    onSessionClearedRef.current?.();
  }, []);

  const applyAuthenticatedUser = useCallback((nextUser: AuthMeDto) => {
    setCsrfToken(nextUser.csrfToken);
    setUser(nextUser);
    setStatus('authenticated');
    setAuthError(null);
  }, []);

  const refreshProviders = useCallback(async (signal?: AbortSignal) => {
    setProvidersLoading(true);
    try {
      const data = await getAuthProviders(signal);
      if (isMountedRef.current) {
        setProviders(data);
      }
      return data;
    } catch (err) {
      if (!isAbortError(err) && isMountedRef.current) {
        setProviders({
          googleEnabled: false,
          devDemoAuthEnabled: false,
        });
      }
      return null;
    } finally {
      if (isMountedRef.current) {
        setProvidersLoading(false);
      }
    }
  }, []);

  const refreshSession = useCallback(
    async (signal?: AbortSignal): Promise<AuthMeDto | null> => {
      try {
        const me = await getAuthMe(signal);
        if (!isMountedRef.current) {
          return me;
        }
        applyAuthenticatedUser(me);
        return me;
      } catch (err) {
        if (isAbortError(err)) {
          return null;
        }
        const normalized = normalizeAxiosError(err);
        if (isMountedRef.current) {
          clearCsrfToken();
          setUser(null);
          setStatus('unauthenticated');
          if (normalized.status !== 401) {
            setAuthError(normalized);
          } else {
            setAuthError(null);
          }
        }
        return null;
      }
    },
    [applyAuthenticatedUser],
  );

  // Bootstrap session and provider availability on app mount
  useEffect(() => {
    const controller = new AbortController();
    void refreshSession(controller.signal);
    void refreshProviders(controller.signal);
    return () => {
      controller.abort();
    };
  }, [refreshSession, refreshProviders]);

  // Global 401 handler for expired/revoked sessions on protected API requests
  useEffect(() => {
    setUnauthorizedHandler(() => {
      if (isMountedRef.current) {
        clearLocalSession();
      }
    });
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [clearLocalSession]);

  const signInDevDemo = useCallback(
    async (userSlot: DevDemoUserSlot = 'primary'): Promise<AuthMeDto> => {
      setIsMutating(true);
      setAuthError(null);
      try {
        const me = await loginWithDevDemo(userSlot);
        if (isMountedRef.current) {
          applyAuthenticatedUser(me);
          setSessionVersion((v) => v + 1);
        }
        return me;
      } catch (err) {
        const normalized = normalizeAxiosError(err);
        if (isMountedRef.current) {
          setAuthError(normalized);
        }
        throw normalized;
      } finally {
        if (isMountedRef.current) {
          setIsMutating(false);
        }
      }
    },
    [applyAuthenticatedUser],
  );

  const logout = useCallback(async (): Promise<void> => {
    setIsMutating(true);
    try {
      await logoutSession();
    } catch (err) {
      const normalized = normalizeAxiosError(err);
      if (normalized.status !== 401 && isMountedRef.current) {
        setAuthError(normalized);
      }
    } finally {
      if (isMountedRef.current) {
        clearLocalSession();
        setIsMutating(false);
      } else {
        clearCsrfToken();
      }
    }
  }, [clearLocalSession]);

  const contextValue = useMemo<AuthContextValue>(
    () => ({
      status,
      user,
      providers,
      providersLoading,
      isMutating,
      sessionVersion,
      authError,
      refreshSession: () => refreshSession(),
      refreshProviders: () => refreshProviders(),
      signInDevDemo,
      logout,
      clearLocalSession,
    }),
    [
      status,
      user,
      providers,
      providersLoading,
      isMutating,
      sessionVersion,
      authError,
      refreshSession,
      refreshProviders,
      signInDevDemo,
      logout,
      clearLocalSession,
    ],
  );

  const sessionValue = useMemo(() => ({ status, user }), [status, user]);

  return (
    <AuthContext.Provider value={contextValue}>
      <AuthSessionProvider value={sessionValue}>{children}</AuthSessionProvider>
    </AuthContext.Provider>
  );
}

/**
 * Returns full auth actions & provider state when mounted under `<AuthProvider>`.
 */
export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}

/**
 * Optional read hook safe even in tests that inject a lightweight `<AuthSessionProvider>`.
 */
export function useOptionalAuth(): AuthContextValue | null {
  return useContext(AuthContext);
}
