import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Unit tests cover pure modules only; Three.js needs a browser and is never loaded here.
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // The checks over many seeds take up to 5.3 s on a slow GitHub runner, past Vitest's default of
    // 5 s. The longest ones set a limit of their own.
    testTimeout: 30_000,
  },
});
