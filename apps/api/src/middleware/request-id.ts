import { randomUUID } from 'node:crypto';
import type { RequestHandler } from 'express';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace -- Express type augmentation
  namespace Express {
    interface Locals {
      requestId: string;
    }
  }
}

export const REQUEST_ID_HEADER = 'X-Request-Id';

// ponytail: always server-generated; trust an inbound id only once a proxy that sets it exists.
export const requestId: RequestHandler = (_req, res, next) => {
  const id = `req_${randomUUID()}`;
  res.locals.requestId = id;
  res.setHeader(REQUEST_ID_HEADER, id);
  next();
};
