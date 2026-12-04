/**
 * Fixed local identity used by the seed script and `POST /auth/dev-demo` (B08).
 * Only reachable when NODE_ENV !== 'production' and DEV_DEMO_AUTH=true.
 */
export const DEV_DEMO_USER = {
  id: 'a0000000-0000-4000-8000-000000000001',
  displayName: 'Demo Listener',
} as const;
