export type LogFields = Record<string, string | number | boolean | undefined>;

export interface Logger {
  info(event: string, fields?: LogFields): void;
  error(event: string, fields?: LogFields): void;
}

function write(stream: NodeJS.WriteStream, level: string, event: string, fields: LogFields): void {
  stream.write(`${JSON.stringify({ time: new Date().toISOString(), level, event, ...fields })}\n`);
}

// ponytail: structured JSON lines to stdout/stderr; swap for pino if log volume or transports matter.
export const consoleLogger: Logger = {
  info: (event, fields = {}) => write(process.stdout, 'info', event, fields),
  error: (event, fields = {}) => write(process.stderr, 'error', event, fields),
};
