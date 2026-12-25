// An error the client is meant to see. Services throw these for rule violations; the
// error middleware turns them into { error: { code, message, details } } with this status.
// `code` is a stable SNAKE_CASE string the frontend can switch on; `message` is for humans.
export class HttpError extends Error {
  constructor(status, code, message = code, details = undefined) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export const badRequest = (code = 'BAD_REQUEST', message = 'The request is not valid.', details) =>
  new HttpError(400, code, message, details);
export const unauthorized = (code = 'UNAUTHENTICATED', message = 'Please sign in.') => new HttpError(401, code, message);
export const forbidden = (code = 'FORBIDDEN', message = 'You are not allowed to do this.') => new HttpError(403, code, message);
export const notFound = (code = 'NOT_FOUND', message = 'Not found.') => new HttpError(404, code, message);
export const conflict = (code = 'CONFLICT', message = 'This conflicts with existing data.', details) =>
  new HttpError(409, code, message, details);
export const tooLarge = (code = 'PAYLOAD_TOO_LARGE', message = 'The request is too large.') => new HttpError(413, code, message);
export const unprocessable = (code = 'UNPROCESSABLE', message = 'This action is not allowed.', details) =>
  new HttpError(422, code, message, details);
export const tooManyRequests = (code = 'TOO_MANY_REQUESTS', message = 'Too many requests. Please try again later.') =>
  new HttpError(429, code, message);
