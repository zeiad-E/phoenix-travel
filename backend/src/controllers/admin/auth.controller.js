import * as authService from '../../services/auth.service.js';
import { clearAuthCookies, readRefreshToken, setAuthCookies } from '../../utils/authCookies.js';
import { adminView, sessionView } from '../../views/admin.view.js';

// POST /admin/auth/login
export async function login(req, res) {
  const { username, password } = req.valid.body;
  const session = await authService.login(username, password);
  setAuthCookies(res, session);
  res.json(sessionView(session));
}

// POST /admin/auth/refresh. A failed refresh also clears the cookies: the browser should
// stop sending tokens that no longer work.
export async function refresh(req, res) {
  try {
    const session = await authService.refresh(readRefreshToken(req));
    setAuthCookies(res, session);
    res.json(sessionView(session));
  } catch (err) {
    clearAuthCookies(res);
    throw err;
  }
}

// POST /admin/auth/logout
export async function logout(req, res) {
  await authService.logout(readRefreshToken(req));
  clearAuthCookies(res);
  res.status(204).end();
}

// GET /admin/auth/me (behind requireAdmin)
export function me(req, res) {
  res.json({ admin: adminView(req.admin) });
}
