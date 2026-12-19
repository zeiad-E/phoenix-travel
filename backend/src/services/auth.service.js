import * as adminUsers from '../models/adminUser.model.js';
import * as refreshTokens from '../models/refreshToken.model.js';
import { transaction } from '../models/transaction.js';
import { unauthorized } from '../utils/httpError.js';
import { dummyPasswordHash, verifyPassword } from '../utils/password.js';
import { hashRefreshToken, newRefreshToken, refreshTokenSeconds, signAccess, verifyAccess } from '../utils/tokens.js';

// Dashboard sign-in: login, token refresh, logout, and checking an access token.
// A "session" here is { admin, accessToken, refreshToken }; the controller puts the tokens in cookies.

const invalidCredentials = () => unauthorized('INVALID_CREDENTIALS', 'Wrong username or password.');
const invalidRefreshToken = () => unauthorized('INVALID_REFRESH_TOKEN', 'Your session has ended. Please sign in again.');

// Issues a new access token and stores a new refresh token for `admin`.
export async function createSession(admin, db) {
  const { token, tokenHash } = newRefreshToken();
  const expiresAt = new Date(Date.now() + refreshTokenSeconds * 1000);
  await refreshTokens.create({ adminId: admin.id, tokenHash, expiresAt }, db);
  return { admin, accessToken: signAccess(admin), refreshToken: token };
}

// Wrong password and unknown username get the same answer after the same amount of work.
export async function login(username, password) {
  const admin = await adminUsers.findByUsername(username);
  const passwordOk = await verifyPassword(password, admin?.passwordHash ?? (await dummyPasswordHash()));
  if (!admin || !passwordOk) throw invalidCredentials();

  const signedIn = await adminUsers.touchLastLogin(admin.id);
  return createSession(signedIn);
}

// Swaps a valid refresh token for a new pair (rotation): the old token stops working at once.
export async function refresh(refreshToken) {
  if (typeof refreshToken !== 'string' || refreshToken === '') throw invalidRefreshToken();

  return transaction(async (tx) => {
    const row = await refreshTokens.consume(hashRefreshToken(refreshToken), tx);
    if (!row) throw invalidRefreshToken();
    const admin = await adminUsers.findById(row.adminId, tx);
    if (!admin) throw invalidRefreshToken();
    return createSession(admin, tx);
  });
}

// Ends this browser's session. Unknown or missing tokens are fine: the result is the same.
export async function logout(refreshToken) {
  if (typeof refreshToken === 'string' && refreshToken !== '') {
    await refreshTokens.deleteByHash(hashRefreshToken(refreshToken));
  }
}

// The admin behind a genuine, unexpired access token, or null. The account is loaded every
// time, so a deleted admin is locked out at once rather than when the token expires.
export async function authenticate(accessToken) {
  const claims = verifyAccess(accessToken);
  if (!claims?.sub) return null;
  return adminUsers.findById(claims.sub);
}

// Signs an admin out on every device (after a password change).
export const signOutEverywhere = (adminId, db) => refreshTokens.deleteForAdmin(adminId, db);
