import { Prisma } from '../generated/prisma/client.js';
import { AppError } from '../lib/app-error.js';

// P1000 auth failed, P1001 unreachable, P1002 timeout, P1003 db missing, P1008 op timeout,
// P1017 connection closed, P2024 pool timeout.
const UNAVAILABLE_CODES = new Set(['P1000', 'P1001', 'P1002', 'P1003', 'P1008', 'P1017', 'P2024']);
const UNAVAILABLE_KINDS = new Set([
  'DatabaseNotReachable',
  'DatabaseDoesNotExist',
  'AuthenticationFailed',
  'ConnectionClosed',
  'SocketTimeout',
  'TooManyConnections',
]);

function adapterErrorKind(error: Prisma.PrismaClientKnownRequestError): string | undefined {
  const cause = (error.meta?.driverAdapterError as { cause?: { kind?: unknown } } | undefined)
    ?.cause;
  return typeof cause?.kind === 'string' ? cause.kind : undefined;
}

export function isPrismaError(error: unknown, code: string): boolean {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === code;
}

/** Unique violation (P2002); `constraint` narrows it to one index name when given. */
export function isUniqueViolation(error: unknown, constraint?: string): boolean {
  if (!(error instanceof Prisma.PrismaClientKnownRequestError) || error.code !== 'P2002') {
    return false;
  }
  if (!constraint) return true;
  const cause = (
    error.meta?.driverAdapterError as { cause?: { constraint?: { index?: unknown } } } | undefined
  )?.cause;
  return cause?.constraint?.index === constraint;
}

/**
 * Maps infrastructure-level database failures to client-safe errors.
 * Returns null for anything a service should have handled itself (constraint violations),
 * which the error handler then reports as a generic 500. Prisma messages are never exposed:
 * they can contain file paths, SQL and row data.
 */
export function mapDatabaseError(error: unknown): AppError | null {
  if (error instanceof Prisma.PrismaClientInitializationError) {
    return new AppError(503, 'SERVICE_UNAVAILABLE', 'Database is unavailable');
  }
  if (!(error instanceof Prisma.PrismaClientKnownRequestError)) return null;
  const kind = adapterErrorKind(error);
  if (UNAVAILABLE_CODES.has(error.code) || (kind && UNAVAILABLE_KINDS.has(kind))) {
    return new AppError(503, 'SERVICE_UNAVAILABLE', 'Database is unavailable');
  }
  if (error.code === 'P2025') {
    return new AppError(404, 'RESOURCE_NOT_FOUND', 'Resource not found');
  }
  return null;
}
