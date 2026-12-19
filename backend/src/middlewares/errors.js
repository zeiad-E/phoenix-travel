import { config } from '../config/env.js';
import { HttpError } from '../utils/httpError.js';
import { logger } from '../utils/logger.js';

// The one place where errors become HTTP responses, always in the shape
// { error: { code, message, details? } }. Express 5 forwards errors thrown in async
// handlers here by itself, so controllers and services just `throw`.

// Errors from express.json() (body-parser) for bodies it cannot read.
const BODY_ERRORS = {
  'entity.parse.failed': [400, 'INVALID_JSON', 'The request body is not valid JSON.'],
  'entity.too.large': [413, 'PAYLOAD_TOO_LARGE', 'The request body is too large.'],
  'encoding.unsupported': [415, 'UNSUPPORTED_ENCODING', 'The request body encoding is not supported.'],
  'charset.unsupported': [415, 'UNSUPPORTED_CHARSET', 'The request body charset is not supported.'],
};

// Prisma errors that normal use can cause (a race on a unique field, a row deleted meanwhile).
// Services should check these cases themselves with a clearer code; this is the safety net.
const PRISMA_ERRORS = {
  P2002: [409, 'ALREADY_EXISTS', 'A record with this value already exists.'],
  P2003: [409, 'REFERENCE_CONFLICT', 'This record is linked to other data.'],
  P2025: [404, 'NOT_FOUND', 'Not found.'],
};

// Known errors → { status, error }; null for anything unexpected (a bug).
export function toErrorResponse(err) {
  if (err instanceof HttpError) {
    const error = { code: err.code, message: err.message };
    if (err.details !== undefined) error.details = err.details;
    return { status: err.status, error };
  }

  const known = BODY_ERRORS[err?.type] ?? (err?.name?.startsWith('PrismaClientKnownRequestError') && PRISMA_ERRORS[err.code]);
  if (known) {
    const [status, code, message] = known;
    return { status, error: { code, message } };
  }

  // Other client errors raised by Express or body-parser: a body that does not match its
  // Content-Encoding, an aborted upload (these carry `expose` and a 4xx status), or a
  // malformed %-encoded URL parameter (the router's URIError with status 400).
  // They are the client's fault, not a bug: no 500, no alarm in the logs.
  const isClientError = err?.status >= 400 && err.status < 500 && (err.expose || err instanceof URIError);
  if (isClientError) {
    return { status: err.status, error: { code: 'BAD_REQUEST', message: 'The request could not be read.' } };
  }

  return null;
}

export function errorHandler({ exposeStack = !config.isProduction && !config.isTest } = {}) {
  // Express recognises an error handler by its four parameters, so `_next` must stay.
  return (err, req, res, _next) => {
    // The response already started (e.g. a stream failed): all we can do is cut it off.
    if (res.headersSent) return req.socket.destroy();

    const log = req.log ?? logger;
    const known = toErrorResponse(err);
    if (known) {
      if (known.status >= 500) log.error({ err }, err.message);
      return res.status(known.status).json({ error: known.error });
    }

    // Unknown error = a bug. Log all of it; tell the client nothing internal.
    log.error({ err }, 'Unhandled error');
    const error = { code: 'INTERNAL_ERROR', message: 'Something went wrong on our side.', requestId: req.id };
    if (exposeStack) error.stack = err?.stack;
    return res.status(500).json({ error });
  };
}
