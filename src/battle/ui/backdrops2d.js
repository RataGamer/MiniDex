export const SHOWDOWN_FX_BASE = 'https://play.pokemonshowdown.com/fx';

const PUBLIC_BASE = import.meta.env?.BASE_URL ?? './';

export const SCENARIOS_2D = [
  { id: 'random', name: 'Aleatorio', icon: '🎲', desc: 'Cambia de escenario en cada combate', bgUrl: null, fallback: 'linear-gradient(180deg,#1a2744 0%,#1d3124 60%,#121a16 100%)' },
  { id: 'stadium', name: 'Estadio Champions', icon: '🏟️', desc: 'Grada, focos y pista iluminada', bgUrl: `${PUBLIC_BASE}battle/estadio.svg`, fallback: 'linear-gradient(180deg,#171038 0%,#34227a 40%,#1a1440 42%,#07060f 100%)' },
  { id: 'meadow', name: 'Pradera', icon: '🌿', desc: 'Campo verde clásico', bgUrl: `${SHOWDOWN_FX_BASE}/bg-meadow.png`, fallback: 'linear-gradient(180deg,#6cb6f5 0%,#9dd886 58%,#4c8e3d 100%)' },
  { id: 'forest', name: 'Bosque', icon: '🌲', desc: 'Claro entre árboles', bgUrl: `${SHOWDOWN_FX_BASE}/bg-forest.png`, fallback: 'linear-gradient(180deg,#2d5438 0%,#3c7040 58%,#1f3e24 100%)' },
  { id: 'route', name: 'Ruta', icon: '🛣️', desc: 'Camino de entrenadores', bgUrl: `${SHOWDOWN_FX_BASE}/bg-route.png`, fallback: 'linear-gradient(180deg,#64acee 0%,#b8cf8c 58%,#6b8848 100%)' },
  { id: 'city', name: 'Ciudad', icon: '🏙️', desc: 'Plaza urbana', bgUrl: `${SHOWDOWN_FX_BASE}/bg-city.png`, fallback: 'linear-gradient(180deg,#3d5278 0%,#637596 58%,#333c4f 100%)' },
  { id: 'beach', name: 'Playa', icon: '🏖️', desc: 'Arena junto al mar', bgUrl: `${SHOWDOWN_FX_BASE}/bg-beach.png`, fallback: 'linear-gradient(180deg,#56b4f5 0%,#4998d6 50%,#dcc68d 100%)' },
  { id: 'beachshore', name: 'Costa', icon: '🌊', desc: 'Orilla con oleaje', bgUrl: `${SHOWDOWN_FX_BASE}/bg-beachshore.png`, fallback: 'linear-gradient(180deg,#5eaee8 0%,#3a8bc4 54%,#ceb883 100%)' },
  { id: 'river', name: 'Río', icon: '🏞️', desc: 'Ribera de agua clara', bgUrl: `${SHOWDOWN_FX_BASE}/bg-river.png`, fallback: 'linear-gradient(180deg,#5ba4e0 0%,#4e96b8 56%,#3d7548 100%)' },
  { id: 'desert', name: 'Desierto', icon: '🏜️', desc: 'Dunas y cielo seco', bgUrl: `${SHOWDOWN_FX_BASE}/bg-desert.png`, fallback: 'linear-gradient(180deg,#d8a468 0%,#c79156 58%,#8f6134 100%)' },
  { id: 'mountain', name: 'Montaña', icon: '⛰️', desc: 'Terreno rocoso de altura', bgUrl: `${SHOWDOWN_FX_BASE}/bg-mountain.png`, fallback: 'linear-gradient(180deg,#5f7c9e 0%,#7a6b5c 58%,#4c4138 100%)' },
  { id: 'thunderplains', name: 'Llanura Eléctrica', icon: '⚡', desc: 'Cielo tormentoso', bgUrl: `${SHOWDOWN_FX_BASE}/bg-thunderplains.png`, fallback: 'linear-gradient(180deg,#252d48 0%,#494c66 56%,#2b2d3c 100%)' },
  { id: 'icecave', name: 'Cueva Helada', icon: '❄️', desc: 'Gruta de hielo', bgUrl: `${SHOWDOWN_FX_BASE}/bg-icecave.png`, fallback: 'linear-gradient(180deg,#1a3352 0%,#4a87b3 58%,#2b5a7d 100%)' },
  { id: 'volcanocave', name: 'Cueva Volcánica', icon: '🌋', desc: 'Caverna de lava', bgUrl: `${SHOWDOWN_FX_BASE}/bg-volcanocave.png`, fallback: 'linear-gradient(180deg,#2c0f0c 0%,#752414 58%,#2f1916 100%)' },
  { id: 'earthycave', name: 'Cueva Terrestre', icon: '🪨', desc: 'Cueva rocosa subterránea', bgUrl: `${SHOWDOWN_FX_BASE}/bg-earthycave.png`, fallback: 'linear-gradient(180deg,#2d221b 0%,#5c4636 58%,#362920 100%)' },
  { id: 'dampcave', name: 'Cueva Húmeda', icon: '💧', desc: 'Gruta subterránea con agua', bgUrl: `${SHOWDOWN_FX_BASE}/bg-dampcave.png`, fallback: 'linear-gradient(180deg,#142536 0%,#294a63 58%,#192d3d 100%)' },
  { id: 'deepsea', name: 'Fondo Marino', icon: '🐙', desc: 'Profundidades oceánicas', bgUrl: `${SHOWDOWN_FX_BASE}/bg-deepsea.png`, fallback: 'linear-gradient(180deg,#091c38 0%,#133b6e 58%,#0b2242 100%)' },
  { id: 'space', name: 'Espacio', icon: '🌌', desc: 'Escenario cósmico estrellado', bgUrl: `${SHOWDOWN_FX_BASE}/bg-space.jpg`, fallback: 'linear-gradient(180deg,#070516 0%,#1a1140 58%,#0e0924 100%)' },
];

export const CONCRETE_SCENARIO_2D_IDS = SCENARIOS_2D.filter((s) => s.id !== 'random').map((s) => s.id);

const LEGACY_SCENARIO_MAP = {
  champions: 'stadium',
  volcano: 'volcanocave',
  glacier: 'icecave',
  astral: 'space',
};

export function normalizeScenarioId(id) {
  const raw = String(id || '').trim().toLowerCase();
  if (raw === 'random') return 'random';
  const mapped = LEGACY_SCENARIO_MAP[raw] || raw;
  return CONCRETE_SCENARIO_2D_IDS.includes(mapped) ? mapped : 'meadow';
}

export function getScenario2DMeta(id) {
  const norm = normalizeScenarioId(id);
  if (norm === 'random') return SCENARIOS_2D[0];
  return SCENARIOS_2D.find((s) => s.id === norm) || SCENARIOS_2D[1];
}

export function pickRandomScenario(excludeId = null) {
  const pool = excludeId && CONCRETE_SCENARIO_2D_IDS.length > 1
    ? CONCRETE_SCENARIO_2D_IDS.filter((id) => id !== excludeId)
    : CONCRETE_SCENARIO_2D_IDS;
  return pool[Math.floor(Math.random() * pool.length)] || 'meadow';
}

export function buildBackdropHtml(scenarioId) {
  const meta = getScenario2DMeta(scenarioId === 'random' ? 'meadow' : scenarioId);
  return `<div class="bt-bg-wrap" style="background:${meta.fallback}">
    <img class="bt-bg-img" src="${meta.bgUrl}" alt="" draggable="false" data-bg-hide="1">
  </div>`;
}
