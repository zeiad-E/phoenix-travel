import { fileURLToPath } from 'node:url';
import { config as loadEnv } from 'dotenv';
import { defineConfig } from 'prisma/config';

// One .env at the repo root serves Docker Compose and every app.
// Variables already set in the environment win (Docker, CI, test runs).
loadEnv({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

export default defineConfig({
  schema: '../database/prisma/schema.prisma',
  migrations: {
    path: '../database/prisma/migrations',
    seed: 'node --env-file-if-exists=../.env src/db/seed/seed.js',
  },
  datasource: {
    // process.env (not env()) so `prisma generate` also works where no database is configured, e.g. a Docker build.
    url: process.env.DATABASE_URL,
  },
});
