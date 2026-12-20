import { existsSync } from 'node:fs';
import { defineConfig } from 'vitest/config';

if (existsSync('.env')) process.loadEnvFile('.env');

export default defineConfig({
  test: {
    globalSetup: './tests/setup.js',
    // The test files share one database, so they must take turns.
    fileParallelism: false,
    testTimeout: 20_000,
    hookTimeout: 30_000,
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL,
      JWT_SECRET: 'test-only-secret-that-is-long-enough-to-pass',
      FRONTEND_ORIGIN: 'https://23codinggod.github.io',
    },
  },
});
