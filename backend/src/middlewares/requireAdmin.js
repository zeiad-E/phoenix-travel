import * as authService from '../services/auth.service.js';
import { readAccessToken } from '../utils/authCookies.js';
import { unauthorized } from '../utils/httpError.js';

// Guards the dashboard API (/api/v1/admin/...): routes/index.js mounts every admin module
// behind it, so a new admin route cannot be left unprotected by mistake.
// Accepts the access token as `Authorization: Bearer ...` or the px_at cookie, and sets req.admin.
export function requireAdmin() {
  return async (req, _res, next) => {
    const admin = await authService.authenticate(readAccessToken(req));
    if (!admin) return next(unauthorized());
    req.admin = admin;
    return next();
  };
}
