import { configDefaults, defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Database tests run only through `npm run test:db`.
    exclude: [...configDefaults.exclude, '**/*.db.test.ts'],
    // dotenv/config reads this path. The file never exists, so .env (the
    // production database) is never loaded in any test run.
    env: { DOTENV_CONFIG_PATH: '.env.tests-never-read', DOTENV_CONFIG_QUIET: 'true' },
  },
});
