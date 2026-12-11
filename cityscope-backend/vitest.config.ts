import { configDefaults, defineConfig } from 'vitest/config';

// dotenv/config reads these two variables. The file never exists, so .env (the
// production database) is never loaded. test.env only reaches the workers, not the
// main process that runs globalSetup, so they are set on process.env here too:
// this config runs in the main process before globalSetup loads.
process.env.DOTENV_CONFIG_PATH = '.env.tests-never-read';
process.env.DOTENV_CONFIG_QUIET = 'true';

export default defineConfig({
  test: {
    // Database tests run only through `npm run test:db`.
    exclude: [...configDefaults.exclude, '**/*.db.test.ts'],
    // Workers get the same values (also set on process.env above).
    env: { DOTENV_CONFIG_PATH: '.env.tests-never-read', DOTENV_CONFIG_QUIET: 'true' },
  },
});
