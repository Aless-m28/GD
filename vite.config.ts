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
    rollupOptions: {
      output: {
        // Keep the synth/tracks and the renderer in their own chunks so the
        // shell starts fast and the (now much larger) bundle stays cacheable.
        manualChunks(id: string) {
          if (id.includes('node_modules')) return undefined;
          if (id.includes('/src/audio/')) return 'audio';
          if (id.includes('/src/game/renderer.ts') || id.includes('/src/ui/victory.ts') || id.includes('/src/game/worlds.ts')) return 'render';
          if (id.includes('/src/game/levels') || id.includes('/src/game/bosses.ts') || id.includes('/src/game/builder.ts') || id.includes('/src/game/mirror.ts') || id.includes('/src/game/modes.ts')) return 'content';
          return undefined;
        },
      },
    },
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    // The bot simulations are CPU-heavy (27 levels + 27 mirrors + 3 bosses + modes):
    // keep a generous budget so slower CI runners never hit the default 5 s.
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
