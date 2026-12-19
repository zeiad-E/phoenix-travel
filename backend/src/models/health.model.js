import { prisma } from '../db/prisma.js';

// Throws if the database cannot answer a trivial query.
export async function pingDatabase() {
  await prisma.$queryRaw`SELECT 1`;
}
