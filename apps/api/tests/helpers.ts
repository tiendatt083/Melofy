import type { LogFields, Logger } from '../src/lib/logger.js';

export interface LogEntry {
  level: 'info' | 'error';
  event: string;
  fields: LogFields;
}

export function createRecordingLogger(): { logger: Logger; entries: LogEntry[] } {
  const entries: LogEntry[] = [];
  const logger: Logger = {
    info: (event, fields = {}) => entries.push({ level: 'info', event, fields }),
    error: (event, fields = {}) => entries.push({ level: 'error', event, fields }),
  };
  return { logger, entries };
}

export const REQUEST_ID_PATTERN =
  /^req_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
