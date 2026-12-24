import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  define: {
    global: 'globalThis',
  },
  build: {
    target: 'es2022',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'three';
          }
          if (id.includes('node_modules/@pkmn/sim') || id.includes('node_modules/@pkmn/sets') || id.includes('node_modules/@pkmn/streams') || id.includes('node_modules/ts-chacha20')) {
            return 'pkmn-sim';
          }
          if (id.includes('node_modules/@pkmn/randoms')) {
            return 'pkmn-randoms';
          }
          if (id.includes('node_modules/peerjs')) {
            return 'peerjs';
          }
        },
      },
    },
  },
});
