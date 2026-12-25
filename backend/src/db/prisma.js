import pg from 'pg';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../generated/prisma/client.ts';
import { config } from '../config/env.js';

// One shared pg pool per process. Prisma runs every query through it, so the
// number of open connections stays at DB_POOL_MAX however many requests arrive.
// Settings come from config/env.js, so under NODE_ENV=test this is the test database.
export function createPrismaClient({ connectionString = config.databaseUrl, max = config.dbPoolMax } = {}) {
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
