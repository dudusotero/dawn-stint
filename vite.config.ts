import { defineConfig } from 'vite';

export default defineConfig({
  // Relative asset paths, so the same build works at a domain root and under a sub-path.
  base: './',
  build: {
    target: 'es2022',
    // Three.js alone is larger than Vite's default 500 kB warning threshold.
    chunkSizeWarningLimit: 1200,
  },
});
