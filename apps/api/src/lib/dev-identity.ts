import type { UserRole } from '@melofy/shared';

interface DevIdentity {
  readonly id: string;
  readonly displayName: string;
  readonly role: UserRole;
}

/**
 * Fixed local identities used by `POST /auth/dev-demo`.
 * Only reachable when NODE_ENV !== 'production' and DEV_DEMO_AUTH=true.
 */
const DEV_DEMO_USER: DevIdentity = {
  id: 'a0000000-0000-4000-8000-000000000001',
  displayName: 'Demo Listener',
  role: 'USER',
};

const DEV_DEMO_SECONDARY_USER: DevIdentity = {
  id: 'a0000000-0000-4000-8000-000000000002',
  displayName: 'Demo Listener 2',
  role: 'USER',
};

const DEV_DEMO_CREATOR: DevIdentity = {
  id: 'a0000000-0000-4000-8000-000000000003',
  displayName: 'Demo Creator',
  role: 'CREATOR',
};

const DEV_DEMO_ADMIN: DevIdentity = {
  id: 'a0000000-0000-4000-8000-000000000004',
  displayName: 'Demo Admin',
  role: 'ADMIN',
};

export const DEV_DEMO_USERS = {
  primary: DEV_DEMO_USER,
  user: DEV_DEMO_USER,
  secondary: DEV_DEMO_SECONDARY_USER,
  creator: DEV_DEMO_CREATOR,
  admin: DEV_DEMO_ADMIN,
} as const;
