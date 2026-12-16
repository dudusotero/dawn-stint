import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    // Unit tests cover pure modules only; Three.js needs a browser and is never loaded here.
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
