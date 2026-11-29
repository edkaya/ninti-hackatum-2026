import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    root: './',
    include: ['**/*.e2e-spec.ts'],
    // Empty wins over .env: tests never touch a real database; the repositories keep everything in memory.
    env: { DATABASE_URL: '' },
  },
});
