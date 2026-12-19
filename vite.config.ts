import { defineConfig } from 'vitest/config';

// Relative base so the same build works at https://<account>.github.io/GD/
// and on any static host or sub-folder.
export default defineConfig({
  base: './',
  build: {
    target: 'es2022',
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
