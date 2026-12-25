import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['tests/**/*.test.js'],
    env: { NODE_ENV: 'test' },
    // Migrates the test database (DATABASE_URL_TEST) once per run.
    globalSetup: ['tests/setup/global.js'],
    // Integration files share one test database, so they run one after another.
    fileParallelism: false,
  },
});
