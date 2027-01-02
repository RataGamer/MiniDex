import { defineConfig } from 'vite';
import { pathToFileURL } from 'node:url';

const SIM_DATA = '/@pkmn/sim/build/esm/data/';
const OLD_LEARNSETS = /\/mods\/(?:gen2|gen6|gen8|gen8bdsp|gen8legends)\/(learnsets|legality)\.mjs$/;
const UNUSED_MODS = /\/mods\/(?:gen8bdsp|gen8legends)\/index\.mjs$/;
const OLD_GENERATORS = /^ {2}gen[1-8]: RandomGen[1-8]Teams,\n/gm;

function slimSimulator() {
  return {
    name: 'slim-simulator',
    apply: 'build',
    enforce: 'pre',
    async load(rawId) {
      const id = rawId.replace(/\\/g, '/').split('?')[0];
      if (!id.includes(SIM_DATA)) return null;
      const old = id.match(OLD_LEARNSETS);
      if (old) return `export const ${old[1] === 'learnsets' ? 'Learnsets' : 'Legality'} = {};`;
      if (UNUSED_MODS.test(id)) return "export { Scripts } from './scripts.mjs';";
      if (id.endsWith(`${SIM_DATA}learnsets.mjs`)) {
        const { Learnsets } = await import(pathToFileURL(id).href);
        return `export const Learnsets = JSON.parse(${JSON.stringify(JSON.stringify(Learnsets))});`;
      }
      return null;
    },
    transform(code, rawId) {
      const id = rawId.replace(/\\/g, '/');
      if (!id.includes('/@pkmn/randoms/build/index.mjs')) return null;
      const slim = code.replace(OLD_GENERATORS, '');
      if (slim === code) this.warn('No se han podido quitar los generadores antiguos');
      return { code: slim, map: null };
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [slimSimulator()],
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
