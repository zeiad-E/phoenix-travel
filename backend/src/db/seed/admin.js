import { hashPassword } from '../../utils/password.js';
import { normalizeUsername, passwordSchema, usernameSchema, USERNAME_PATTERN } from '../../validators/admin.validators.js';

export { USERNAME_PATTERN };

// The same rules as the dashboard API. Returns a message, or null when both are valid.
export function checkAdminCredentials(username, password) {
  const user = usernameSchema.safeParse(username ?? '');
  if (!user.success) return `Username ${user.error.issues[0].message}.`;
  const pass = passwordSchema.safeParse(password ?? '');
  if (!pass.success) return `Password ${pass.error.issues[0].message}.`;
  return null;
}

// Creates the admin, or (with resetPassword) sets a new password on an existing one.
// Returns 'created' | 'updated' | 'exists'.
export async function ensureAdmin(prisma, rawUsername, password, { resetPassword = false } = {}) {
  const problem = checkAdminCredentials(rawUsername, password);
  if (problem) throw new Error(problem);
  const username = normalizeUsername(rawUsername);

  const existing = await prisma.adminUser.findUnique({ where: { username } });
  if (existing && !resetPassword) return 'exists';

  const passwordHash = await hashPassword(password);
  if (existing) {
    await prisma.$transaction([
      // A new password signs the account out everywhere (see AdminUser.sessionVersion).
      prisma.adminUser.update({ where: { id: existing.id }, data: { passwordHash, sessionVersion: { increment: 1 } } }),
      prisma.refreshToken.deleteMany({ where: { adminId: existing.id } }),
    ]);
    return 'updated';
  }
  await prisma.adminUser.create({ data: { username, passwordHash } });
  return 'created';
}
