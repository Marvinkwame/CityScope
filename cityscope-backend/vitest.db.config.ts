import { defineConfig } from 'vitest/config';

// dotenv/config reads these two variables. The file never exists, so .env (the
// production database) is never loaded. test.env only reaches the workers, not the
// main process that runs globalSetup, so they are set on process.env here too:
// this config runs in the main process before globalSetup loads.
process.env.DOTENV_CONFIG_PATH = '.env.tests-never-read';
process.env.DOTENV_CONFIG_QUIET = 'true';

export default defineConfig({
  test: {
    include: ['src/integration/**/*.db.test.ts'],
    globalSetup: ['src/integration/globalSetup.ts'],
    // One test database is shared, so files must not run at the same time.
    fileParallelism: false,
    // Workers get the same values (also set on process.env above).
    env: { DOTENV_CONFIG_PATH: '.env.tests-never-read', DOTENV_CONFIG_QUIET: 'true' },
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
