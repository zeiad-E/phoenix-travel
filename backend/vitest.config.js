import os from 'node:os';
import path from 'node:path';
import { defineConfig } from 'vitest/config';

// Uploaded files from tests go to a scratch folder, never to the real uploads folder.
const TEST_UPLOAD_DIR = path.join(os.tmpdir(), 'phoenix-test-uploads');

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    env: { NODE_ENV: 'test', UPLOAD_DIR: TEST_UPLOAD_DIR },
    // Migrates the test database (DATABASE_URL_TEST) once per run.
    globalSetup: ['tests/setup/global.js'],
    // Integration files share one test database, so they run one after another.
    fileParallelism: false,
    // Sign-in tests hash passwords with bcrypt (cost 12, ~250 ms each, on purpose), so a test
    // with several logins can pass vitest's 5 s default on a busy machine.
    testTimeout: 20_000,
  },
});
