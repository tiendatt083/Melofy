import { configDefaults, defineConfig } from 'vitest/config';

// Unit + HTTP tests: no database required (CI default `npm test`).
export default defineConfig({
  test: {
    exclude: [...configDefaults.exclude, 'tests/integration/**'],
  },
});
