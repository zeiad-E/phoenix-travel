// Creates and applies a migration, then regenerates the Prisma client and database/schema.sql.
// Usage: npm run db:migrate -- --name <what-changed>
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const prismaCli = require.resolve('prisma/build/index.js');
const backendDir = fileURLToPath(new URL('..', import.meta.url));

const run = (args) => execFileSync(process.execPath, args, { stdio: 'inherit', cwd: backendDir });

run([prismaCli, 'migrate', 'dev', ...process.argv.slice(2)]);
run([prismaCli, 'generate']);
run([fileURLToPath(new URL('./db-snapshot.js', import.meta.url))]);
