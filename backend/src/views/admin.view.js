import { accessTokenSeconds } from '../utils/tokens.js';

// An admin account as the API shows it. The password hash never leaves the server.
export const adminView = ({ id, username, lastLoginAt, createdAt }) => ({ id, username, lastLoginAt, createdAt });

// Login and refresh responses. The refresh token is not in the body: it lives only in its
// httpOnly cookie. The access token is included for API clients and Swagger.
export const sessionView = ({ admin, accessToken }) => ({
  admin: adminView(admin),
  accessToken,
  expiresIn: accessTokenSeconds,
});
