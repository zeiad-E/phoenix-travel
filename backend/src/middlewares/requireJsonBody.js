import { HttpError } from '../utils/httpError.js';

const WRITE_METHODS = new Set(['POST', 'PUT', 'PATCH', 'DELETE']);

// Dashboard writes must send JSON (or multipart for file uploads), or no body at all
// (whatever Content-Type a body-less request names: there is nothing in it to read).
// A plain HTML form on another site can only send form-urlencoded, multipart or text/plain,
// so with SameSite=Lax cookies this closes the usual CSRF routes (defence in depth).
export function requireJsonBody() {
  return (req, _res, next) => {
    if (!WRITE_METHODS.has(req.method)) return next();

    const hasBody = Number(req.get('content-length') ?? 0) > 0 || req.get('transfer-encoding') !== undefined;
    if (!hasBody) return next();
    if (req.is(['application/json', 'multipart/form-data'])) return next();

    return next(new HttpError(415, 'UNSUPPORTED_MEDIA_TYPE', 'Send the request body as application/json.'));
  };
}
