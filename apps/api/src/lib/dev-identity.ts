import type { UserRole } from '@melofy/shared';

export interface DevIdentity {
  readonly id: string;
  readonly displayName: string;
  readonly role: UserRole;
}

/**
 * Fixed local identities used by the seed script and `POST /auth/dev-demo`.
 * Only reachable when NODE_ENV !== 'production' and DEV_DEMO_AUTH=true.
 */
export const DEV_DEMO_USER: DevIdentity = {
  id: 'a0000000-0000-4000-8000-000000000001',
  displayName: 'Demo Listener',
  role: 'USER',
};

/** Second listener for two-user isolation checks (`userSlot: "secondary"`). */
export const DEV_DEMO_SECONDARY_USER: DevIdentity = {
  id: 'a0000000-0000-4000-8000-000000000002',
  displayName: 'Demo Listener 2',
  role: 'USER',
};

export const DEV_DEMO_CREATOR: DevIdentity = {
  id: 'a0000000-0000-4000-8000-000000000003',
  displayName: 'Demo Creator',
  role: 'CREATOR',
};

export const DEV_DEMO_ADMIN: DevIdentity = {
  id: 'a0000000-0000-4000-8000-000000000004',
  displayName: 'Demo Admin',
  role: 'ADMIN',
};

/** `user` is an alias of `primary` (contract v2.0.0 names the slots by role). */
export const DEV_DEMO_USERS = {
  primary: DEV_DEMO_USER,
  user: DEV_DEMO_USER,
  secondary: DEV_DEMO_SECONDARY_USER,
  creator: DEV_DEMO_CREATOR,
  admin: DEV_DEMO_ADMIN,
} as const;
