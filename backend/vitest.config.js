import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    env: { NODE_ENV: 'test' },
    // Migrates the test database (DATABASE_URL_TEST) once per run.
    globalSetup: ['tests/setup/global.js'],
    // Integration files share one test database, so they run one after another.
    fileParallelism: false,
    // Sign-in tests hash passwords with bcrypt (cost 12, ~250 ms each, on purpose), so a test
    // with several logins can pass vitest's 5 s default on a busy machine.
    testTimeout: 20_000,
  },
});
