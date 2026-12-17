export {
  AuthProvider,
  useAuth,
  useOptionalAuth,
  type AuthContextValue,
  type AuthProviderProps,
} from './context/AuthContext.js';
export { LoginPage } from './pages/LoginPage.js';
export { OAuthResultPage } from './pages/OAuthResultPage.js';
export {
  buildOAuthStartUrl,
  getAuthMe,
  getAuthProviders,
  loginWithDevDemo,
  logoutSession,
} from './services/authApi.js';
export {
  getGuestDemoTarget,
  getSanitizedOAuthError,
  isProtectedAppPath,
  stripSensitiveQueryParams,
  type OAuthIntent,
  type OAuthProviderSlug,
  type SanitizedOAuthErrorInfo,
} from './types/auth.types.js';
