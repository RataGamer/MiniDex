import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  define: {
    global: 'globalThis',
  },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 7000,
    rollupOptions: {
      output: {
        manualChunks(id) {
          const normId = id.replace(/\\/g, '/');
          if (normId.includes('node_modules/@pkmn/sim') || normId.includes('node_modules/@pkmn/sets') || normId.includes('node_modules/@pkmn/streams') || normId.includes('node_modules/ts-chacha20')) {
            return 'pkmn-sim';
          }
          if (normId.includes('node_modules/@pkmn/randoms')) {
            return 'pkmn-randoms';
          }
          if (normId.includes('node_modules/peerjs')) {
            return 'peerjs';
          }
        },
      },
    },
  },
});
