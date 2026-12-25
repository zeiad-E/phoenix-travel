// Runs once before the whole test run: brings the test database up to the latest migration.
// `migrate deploy` only applies pending migrations; it never drops data or asks questions.
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

export default async function setup() {
  process.env.NODE_ENV = 'test';
  const { config } = await import('../../src/config/env.js');
  const prismaCli = createRequire(import.meta.url).resolve('prisma/build/index.js');
  execFileSync(process.execPath, [prismaCli, 'migrate', 'deploy'], {
    cwd: new URL('../../', import.meta.url),
    env: { ...process.env, DATABASE_URL: config.databaseUrl },
    stdio: 'pipe',
  });
}
