export const SHOWDOWN_FX_BASE = 'https://play.pokemonshowdown.com/fx';

const PUBLIC_BASE = import.meta.env?.BASE_URL ?? './';

export const SCENARIOS_2D = [
  { id: 'champions', file: 'estadio.webp', fallback: 'linear-gradient(180deg,#46375c 0%,#806878 31%,#8162c0 32%,#444960 100%)' },
  { id: 'gen1', file: 'kanto.webp', fallback: 'linear-gradient(180deg,#72b2f1 0%,#8eb2ae 31%,#97d172 32%,#54815d 100%)' },
  { id: 'gen2', file: 'johto.webp', fallback: 'linear-gradient(180deg,#9f8ac0 0%,#c9886e 31%,#e4c199 32%,#b69894 100%)' },
  { id: 'gen3', file: 'hoenn.webp', fallback: 'linear-gradient(180deg,#9fafb4 0%,#a6aaa5 31%,#aacbba 32%,#7d6f7e 100%)' },
  { id: 'gen4', file: 'sinnoh.webp', fallback: 'linear-gradient(180deg,#343587 0%,#b5b8ed 31%,#d2daf7 32%,#a8a4d5 100%)' },
  { id: 'gen5', file: 'teselia.webp', fallback: 'linear-gradient(180deg,#8d9bb8 0%,#a7a0b5 31%,#a0a8c1 32%,#5f678d 100%)' },
  { id: 'gen6', file: 'kalos.webp', fallback: 'linear-gradient(180deg,#636dd5 0%,#dfd4d5 31%,#d3c3d9 32%,#a781b3 100%)' },
  { id: 'gen7', file: 'alola.webp', fallback: 'linear-gradient(180deg,#815990 0%,#b8928b 31%,#e8af6e 32%,#9f6d58 100%)' },
  { id: 'gen8', file: 'galar.webp', fallback: 'linear-gradient(180deg,#b26ba2 0%,#875b8a 31%,#7cdb7b 32%,#559680 100%)' },
  { id: 'gen9', file: 'paldea.webp', fallback: 'linear-gradient(180deg,#82b5ee 0%,#9cb5ae 31%,#dcc5b8 32%,#c49478 100%)' },
];

export function scenarioForTrack(trackId) {
  const id = String(trackId || '').replace(/gym$/, '');
  return SCENARIOS_2D.find((s) => s.id === id) || SCENARIOS_2D[0];
}

export function buildBackdropHtml({ file, fallback }) {
  return `<div class="bt-bg-wrap" style="background:${fallback}">
    <img class="bt-bg-img" src="${PUBLIC_BASE}battle/${file}" alt="" draggable="false" data-bg-hide="1">
  </div>`;
}
