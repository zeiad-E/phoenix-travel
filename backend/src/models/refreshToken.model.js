import { prisma } from '../db/prisma.js';

// Data access for refresh tokens (only their SHA-256 hashes are stored).

export const create = ({ adminId, tokenHash, sessionVersion, expiresAt }, db = prisma) =>
  db.refreshToken.create({ data: { adminId, tokenHash, sessionVersion, expiresAt } });

// Deletes the token if it exists and has not expired, in one statement. Returns the row, or
// null. Because the delete itself is the check, a token used twice at the same moment is
// accepted once.
export async function consume(tokenHash, db = prisma) {
  const rows = await db.$queryRaw`
    DELETE FROM "RefreshToken"
    WHERE "tokenHash" = ${tokenHash} AND "expiresAt" > now()
    RETURNING "id", "adminId", "sessionVersion", "expiresAt"`;
  return rows[0] ?? null;
}

export const deleteByHash = (tokenHash, db = prisma) => db.refreshToken.deleteMany({ where: { tokenHash } });

export const deleteForAdmin = (adminId, db = prisma) => db.refreshToken.deleteMany({ where: { adminId } });

export const deleteExpired = (db = prisma) => db.refreshToken.deleteMany({ where: { expiresAt: { lte: new Date() } } });
