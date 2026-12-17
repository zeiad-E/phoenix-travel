import { hashPassword, PASSWORD_MIN_LENGTH } from '../../utils/password.js';

export const USERNAME_PATTERN = /^[a-zA-Z0-9._-]{3,32}$/;

export function checkAdminCredentials(username, password) {
  if (!USERNAME_PATTERN.test(username ?? '')) {
    return 'Username must be 3-32 characters: letters, digits, dot, dash or underscore.';
  }
  if ((password ?? '').length < PASSWORD_MIN_LENGTH) {
    return `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`;
  }
  return null;
}

// Creates the admin, or (with resetPassword) sets a new password on an existing one.
// Returns 'created' | 'updated' | 'exists'.
export async function ensureAdmin(prisma, username, password, { resetPassword = false } = {}) {
  const problem = checkAdminCredentials(username, password);
  if (problem) throw new Error(problem);

  const existing = await prisma.adminUser.findUnique({ where: { username } });
  if (existing && !resetPassword) return 'exists';

  const passwordHash = await hashPassword(password);
  if (existing) {
    await prisma.$transaction([
      prisma.adminUser.update({ where: { id: existing.id }, data: { passwordHash } }),
      // A new password signs the account out everywhere.
      prisma.adminSession.deleteMany({ where: { adminId: existing.id } }),
    ]);
    return 'updated';
  }
  await prisma.adminUser.create({ data: { username, passwordHash } });
  return 'created';
}
