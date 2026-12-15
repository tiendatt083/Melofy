import type { HealthDto } from '@melofy/shared';

export type DatabaseProbe = () => Promise<boolean>;

async function isDatabaseReady(probe: DatabaseProbe): Promise<boolean> {
  try {
    return await probe();
  } catch {
    return false;
  }
}

/** Liveness is implied by answering at all; readiness reports database connectivity. */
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
