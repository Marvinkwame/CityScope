import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/integration/**/*.db.test.ts'],
    globalSetup: ['src/integration/globalSetup.ts'],
    // One test database is shared, so files must not run at the same time.
    fileParallelism: false,
    // Same guard as vitest.config.ts: .env is never loaded.
    env: { DOTENV_CONFIG_PATH: '.env.tests-never-read', DOTENV_CONFIG_QUIET: 'true' },
    testTimeout: 30_000,
    hookTimeout: 120_000,
  },
});
