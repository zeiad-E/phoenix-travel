import { API_PREFIX } from '../config/constants.js';
import { config } from '../config/env.js';
import { accessTokenSeconds, refreshTokenSeconds } from './tokens.js';

// The dashboard's two sign-in cookies. httpOnly: page scripts cannot read them, so an XSS bug
// cannot steal them. SameSite=Lax: other sites cannot make the browser send them with a POST.
export const ACCESS_COOKIE = 'px_at';
export const REFRESH_COOKIE = 'px_rt';

// The refresh token is only ever sent to the auth routes, never to the rest of the API.
const REFRESH_PATH = `${API_PREFIX}/admin/auth`;

const base = { httpOnly: true, sameSite: 'lax', secure: config.isProduction };

export function setAuthCookies(res, { accessToken, refreshToken }) {
  res.cookie(ACCESS_COOKIE, accessToken, { ...base, path: '/', maxAge: accessTokenSeconds * 1000 });
  res.cookie(REFRESH_COOKIE, refreshToken, { ...base, path: REFRESH_PATH, maxAge: refreshTokenSeconds * 1000 });
}

export function clearAuthCookies(res) {
  res.clearCookie(ACCESS_COOKIE, { ...base, path: '/' });
  res.clearCookie(REFRESH_COOKIE, { ...base, path: REFRESH_PATH });
}

// The access token from `Authorization: Bearer ...` (API clients), else from the cookie (browser).
export function readAccessToken(req) {
  const header = req.get('authorization');
  if (header?.startsWith('Bearer ')) return header.slice(7).trim();
  return req.cookies?.[ACCESS_COOKIE];
}

export const readRefreshToken = (req) => req.cookies?.[REFRESH_COOKIE];
