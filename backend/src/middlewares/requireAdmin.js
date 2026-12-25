import { unauthorized } from '../utils/httpError.js';

// Guards the whole dashboard API (/api/v1/admin/...): routes/index.js mounts every admin
// module behind it, so a new admin route cannot be left unprotected by mistake.
//
// P3 replaces the body with JWT access-token verification (req.admin). Until then nobody is
// an admin, so the dashboard API fails closed.
export function requireAdmin() {
  return (_req, _res, next) => next(unauthorized());
}
