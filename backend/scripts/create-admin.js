// Creates an admin account, or sets a new password if the username already exists.
// Usage: npm run admin:create -- <username>
// The password is typed at the prompt (hidden) so it never lands in shell history.
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { prisma } from '../src/db/prisma.js';
import { checkAdminCredentials, ensureAdmin, USERNAME_PATTERN } from '../src/db/seed/admin.js';
import { normalizeUsername } from '../src/validators/admin.validators.js';

// Usernames are stored in lower case (see validators/admin.validators.js).
const username = normalizeUsername(process.argv[2] ?? '');
if (!username) {
  console.error('Usage: npm run admin:create -- <username>');
  process.exit(1);
}
if (!USERNAME_PATTERN.test(username)) {
  console.error('Username must be 3-32 characters: letters, digits, dot, dash or underscore.');
  process.exit(1);
}

// Typed characters go to a silent stream, so the password is never echoed.
const silent = new Writable({ write: (_chunk, _encoding, done) => done() });
const rl = createInterface({ input: process.stdin, output: silent, terminal: Boolean(process.stdin.isTTY) });
const lines = rl[Symbol.asyncIterator]();

async function askHidden(question) {
  process.stdout.write(question);
  const { value = '' } = await lines.next();
  process.stdout.write('\n');
  return value;
}

try {
  const password = await askHidden(`Password for "${username}": `);
  const problem = checkAdminCredentials(username, password);
  if (problem) throw new Error(problem);
  if ((await askHidden('Repeat password: ')) !== password) throw new Error('Passwords do not match.');

  const result = await ensureAdmin(prisma, username, password, { resetPassword: true });
  console.log(result === 'created' ? `Admin "${username}" created.` : `Password for "${username}" updated; their sessions were signed out.`);
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  rl.close();
  await prisma.$disconnect();
}
