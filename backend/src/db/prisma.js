import pg from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';

// One shared pg pool per process. Prisma runs every query through it, so the
// number of open connections stays at DB_POOL_MAX however many requests arrive.
export function createPrismaClient({
  connectionString = process.env.DATABASE_URL,
  max = Number(process.env.DB_POOL_MAX ?? 10),
} = {}) {
  const pool = new pg.Pool({
    connectionString,
    max,
    idleTimeoutMillis: 30_000,
    connectionTimeoutMillis: 5_000,
    statement_timeout: 15_000,
    // Prisma stores DateTime values as UTC in `timestamp` columns. Pinning the
    // session to UTC keeps raw SQL such as `"holdExpiresAt" > now()` correct,
    // whatever time zone the database server is configured with.
    options: '-c TimeZone=UTC',
  });
  // disposeExternalPool: prisma.$disconnect() also closes the pool, so scripts
  // and the server exit promptly instead of waiting for idle connections.
  return new PrismaClient({ adapter: new PrismaPg(pool, { disposeExternalPool: true }) });
}

export const prisma = createPrismaClient();
