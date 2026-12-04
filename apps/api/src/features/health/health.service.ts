import type { HealthDto } from '@melofy/shared';

/** Resolves true when the database answers. Wired in B03; `null` means no database configured. */
export type DatabaseProbe = () => Promise<boolean>;

async function isDatabaseReady(probe: DatabaseProbe): Promise<boolean> {
  try {
    return await probe();
  } catch {
    // ponytail: no probe timeout yet; B03 adds one when the Prisma client exists.
    return false;
  }
}

/**
 * Liveness is implied by answering at all; readiness reports each dependency.
 * The demo catalog is bundled in-process, so it is always ready and the API stays
 * useful (`degraded`) even when the database is down.
 */
export async function getHealth(
  databaseProbe: DatabaseProbe | null,
  now: Date = new Date(),
): Promise<HealthDto> {
  let database: HealthDto['readiness']['database'] = 'unconfigured';
  if (databaseProbe) {
    database = (await isDatabaseReady(databaseProbe)) ? 'ready' : 'unavailable';
  }
  return {
    status: database === 'unavailable' ? 'degraded' : 'ok',
    readiness: { catalog: 'ready', database },
    timestamp: now.toISOString(),
  };
}
