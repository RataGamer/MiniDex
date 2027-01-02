import { Dex, Teams, TeamValidator, toID } from '@pkmn/sim';
import {
  CHAMPIONS_VGC_ID,
  CHAMPIONS_REG_MD_ID,
  DEFAULT_CHAMPIONS_SAMPLE_TEAM_TEXT,
  DEFAULT_CHAMPIONS_VGC_TEAM_TEXT,
  RANDOM_DOUBLES_ID,
  buildChampionsTeam,
  buildChaosTeam,
  ensureChampionsFormats,
  isChampionsFormat,
  isChaosFormat,
  isDoublesFormat,
  isMegaSpecies,
} from '../engine/ChampionsFormat.js';

ensureChampionsFormats();

const TEAMS_STORAGE_KEY = 'minidex_battle_teams_v1';
const CHAMPIONS_SEEDED_KEY = 'minidex_champions_seeded_v1';
const CHAMPIONS_VGC_SEEDED_KEY = 'minidex_champions_vgc_seeded_v1';

export const CUSTOM_FORMATS = [
  { id: CHAMPIONS_VGC_ID, name: 'Champions VGC · Reg M-D (Dobles 4v4)', desc: 'Oficial torneos Nv.50 · Megas · Llevas 6, eliges 4', defaultLevel: 50, isChampions: true, isDoubles: true, pickCount: 4 },
  { id: CHAMPIONS_REG_MD_ID, name: 'Champions · Reg M-D (3v3)', desc: 'Ranked Individual Nv.50 · Megas · Llevas 6, eliges 3', defaultLevel: 50, isChampions: true, pickCount: 3 },
  { id: 'gen9doublesou', name: 'Gen 9 Doubles OU', desc: 'Dobles competitivo 6v6', isDoubles: true },
  { id: 'gen9ou', name: 'Gen 9 OU', desc: 'Estándar competitivo 6v6' },
  { id: 'gen9ubers', name: 'Gen 9 Ubers', desc: 'Legendarios permitidos' },
  { id: 'gen9anythinggoes', name: 'Gen 9 Sin límites (AG)', desc: 'Cualquier Pokémon y estrategia' },
  { id: 'gen9nationaldex', name: 'Dex Nacional (Gen 9)', desc: 'Todas las generaciones' },
];

export const NATURE_ES = {
  Hardy: 'Fuerte',
  Lonely: 'Huraña',
  Brave: 'Audaz',
  Adamant: 'Firme',
  Naughty: 'Pícara',
  Bold: 'Osada',
  Docile: 'Dócil',
  Relaxed: 'Plácida',
  Impish: 'Agitada',
  Lax: 'Floja',
  Timid: 'Miedosa',
  Hasty: 'Activa',
  Serious: 'Seria',
  Jolly: 'Alegre',
  Naive: 'Ingenua',
  Modest: 'Modesta',
  Mild: 'Afable',
  Quiet: 'Mansa',
  Bashful: 'Tímida',
  Rash: 'Alocada',
  Calm: 'Serena',
  Gentle: 'Amable',
  Sassy: 'Grosera',
  Careful: 'Cauta',
  Quirky: 'Rara',
};

export const STAT_KEYS = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];

const DEFAULT_SAMPLE_TEAM_TEXT = `Garchomp @ Rocky Helmet
Ability: Rough Skin
Tera Type: Steel
EVs: 252 Atk / 4 Def / 252 Spe
Jolly Nature
- Earthquake
- Dragon Claw
- Stealth Rock
- Spikes

Rotom-Wash @ Leftovers
Ability: Levitate
Tera Type: Steel
EVs: 252 HP / 252 Def / 4 SpD
Bold Nature
- Hydro Pump
- Volt Switch
- Will-O-Wisp
- Pain Split

Kingambit @ Black Glasses
Ability: Supreme Overlord
Tera Type: Dark
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Kowtow Cleave
- Sucker Punch
- Iron Head
- Swords Dance

Dragapult @ Choice Specs
Ability: Infiltrator
Tera Type: Ghost
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Draco Meteor
- Shadow Ball
- U-turn
- Flamethrower

Corviknight @ Rocky Helmet
Ability: Pressure
Tera Type: Water
EVs: 248 HP / 252 Def / 8 SpD
Impish Nature
- Brave Bird
- U-turn
- Roost
- Defog

Skeledirge @ Heavy-Duty Boots
Ability: Unaware
Tera Type: Fairy
EVs: 248 HP / 8 Def / 252 SpD
Calm Nature
- Torch Song
- Shadow Ball
- Slack Off
- Will-O-Wisp`;

const _learnsetCache = new Map();
const _speciesCache = new Map();
const _itemsCache = new Map();

export function getFormatMeta(formatId) {
  return CUSTOM_FORMATS.find((f) => f.id === formatId) || CUSTOM_FORMATS[0];
}

export function getNatureLabelEs(natureName, dex = null) {
  const n = Dex.natures.get(natureName || 'Hardy');
  const es = NATURE_ES[n.name] || n.name;
  if (!n.plus || !n.minus) return `${es} (neutra)`;
  const short = { atk: 'Atq', def: 'Def', spa: 'AtE', spd: 'DfE', spe: 'Vel' };
  void dex;
  return `${es} (+${short[n.plus] || n.plus} / −${short[n.minus] || n.minus})`;
}

export function getAllNatures() {
  return Dex.natures.all().filter((n) => n.exists);
}

export function makeId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID();
  return `t_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function normalizeSet(raw = {}) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const sp = Dex.species.get(src.species || src.name || 'Pikachu');
  const speciesName = sp.exists ? sp.name : (src.species || 'Pikachu');
  const evs = {};
  const ivs = {};
  for (const k of STAT_KEYS) {
    evs[k] = Math.max(0, Math.min(252, Math.round(Number(src.evs?.[k]) || 0)));
    const rawIv = src.ivs?.[k];
    const ivNum = Number(rawIv);
    ivs[k] = rawIv === undefined || rawIv === null || rawIv === '' || !Number.isFinite(ivNum)
      ? 31
      : Math.max(0, Math.min(31, Math.round(ivNum)));
  }
  const abilities = sp.exists ? Object.values(sp.abilities || {}).filter(Boolean) : [];
  let ability = src.ability || '';
  if (abilities.length && !abilities.some((a) => toID(a) === toID(ability))) {
    ability = abilities[0];
  }
  const moves = Array.isArray(src.moves)
    ? src.moves.slice(0, 4).map((m) => String(m || '').trim())
    : ['', '', '', ''];
  while (moves.length < 4) moves.push('');

  const rawLvl = Number(src.level);
  const level = src.level === undefined || src.level === null || src.level === '' || !Number.isFinite(rawLvl)
    ? 100
    : Math.max(1, Math.min(100, Math.round(rawLvl)));
  const natureObj = Dex.natures.get(src.nature || 'Hardy');
  const nature = natureObj.exists ? natureObj.name : 'Hardy';
  const rawTera = String(src.teraType || '').trim();
  const teraObj = rawTera ? Dex.types.get(rawTera) : null;
  const teraType = teraObj?.exists ? teraObj.name : (sp.types?.[0] || 'Normal');

  return {
    name: String(src.name || '').trim().slice(0, 18),
    species: speciesName,
    item: String(src.item || '').trim(),
    ability,
    moves,
    nature,
    evs,
    ivs,
    level,
    gender: src.gender === 'M' || src.gender === 'F' ? src.gender : (sp.gender || ''),
    shiny: Boolean(src.shiny),
    teraType,
  };
}

export function createChampionsVgcSampleTeam() {
  const sets = importShowdownText(DEFAULT_CHAMPIONS_VGC_TEAM_TEXT).map((s) => ({ ...s, level: 50 }));
  return {
    id: makeId(),
    name: 'Champions VGC (4v4)',
    formatId: CHAMPIONS_VGC_ID,
    sets,
    updatedAt: Date.now(),
  };
}

export function createChampionsSampleTeam() {
  const sets = importShowdownText(DEFAULT_CHAMPIONS_SAMPLE_TEAM_TEXT).map((s) => ({ ...s, level: 50 }));
  return {
    id: makeId(),
    name: 'Champions M-D (Megas)',
    formatId: CHAMPIONS_REG_MD_ID,
    sets,
    updatedAt: Date.now(),
  };
}

export function createSampleTeam() {
  const sets = importShowdownText(DEFAULT_SAMPLE_TEAM_TEXT);
  return {
    id: makeId(),
    name: 'Equipo OU ejemplo',
    formatId: 'gen9ou',
    sets,
    updatedAt: Date.now(),
  };
}

export function createEmptyTeam(formatId = 'gen9ou', name = 'Nuevo equipo') {
  return {
    id: makeId(),
    name,
    formatId,
    sets: [],
    updatedAt: Date.now(),
  };
}

export function loadTeams() {
  let raw = null;
  try {
    raw = localStorage.getItem(TEAMS_STORAGE_KEY);
    if (!raw) {
      const starter = [createChampionsVgcSampleTeam(), createChampionsSampleTeam(), createSampleTeam()];
      saveTeams(starter);
      try {
        localStorage.setItem(CHAMPIONS_SEEDED_KEY, '1');
        localStorage.setItem(CHAMPIONS_VGC_SEEDED_KEY, '1');
      } catch {  }
      return starter;
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      try { localStorage.setItem(TEAMS_STORAGE_KEY + '_backup', raw); } catch {  }
      return [];
    }
    const teams = parsed
      .filter((t) => t && typeof t === 'object')
      .map((t) => ({
        id: typeof t.id === 'string' && /^[a-zA-Z0-9_-]{1,64}$/.test(t.id) ? t.id : makeId(),
        name: String(t.name || 'Equipo').slice(0, 32),
        formatId: CUSTOM_FORMATS.some((f) => f.id === t.formatId) ? t.formatId : 'gen9ou',
        sets: Array.isArray(t.sets)
          ? t.sets.filter((s) => s && typeof s === 'object').slice(0, 6).map(normalizeSet)
          : [],
        updatedAt: Number(t.updatedAt) || Date.now(),
      }));

    let seeded = false;
    try { seeded = Boolean(localStorage.getItem(CHAMPIONS_SEEDED_KEY)); } catch {  }
    if (!seeded && !teams.some((t) => isChampionsFormat(t.formatId))) {
      teams.unshift(createChampionsSampleTeam());
      saveTeams(teams);
      try { localStorage.setItem(CHAMPIONS_SEEDED_KEY, '1'); } catch {  }
    }
    let vgcSeeded = false;
    try { vgcSeeded = Boolean(localStorage.getItem(CHAMPIONS_VGC_SEEDED_KEY)); } catch {  }
    if (!vgcSeeded && !teams.some((t) => t.formatId === CHAMPIONS_VGC_ID)) {
      teams.unshift(createChampionsVgcSampleTeam());
      saveTeams(teams);
      try { localStorage.setItem(CHAMPIONS_VGC_SEEDED_KEY, '1'); } catch {  }
    }
    return teams;
  } catch {
    if (raw) {
      try { localStorage.setItem(TEAMS_STORAGE_KEY + '_backup', raw); } catch {  }
      return [];
    }
    return [createChampionsVgcSampleTeam(), createChampionsSampleTeam(), createSampleTeam()];
  }
}

export function saveTeams(teams) {
  try {
    localStorage.setItem(TEAMS_STORAGE_KEY, JSON.stringify(teams));
    return { ok: true };
  } catch {
    return { ok: false, error: 'No se pudo guardar el equipo (almacenamiento lleno o bloqueado).' };
  }
}

export function subscribeTeamsStorage(onChange) {
  if (typeof window === 'undefined' || typeof onChange !== 'function') return () => {};
  const handler = (e) => {
    if (e.key === TEAMS_STORAGE_KEY) onChange(loadTeams());
  };
  window.addEventListener('storage', handler);
  return () => window.removeEventListener('storage', handler);
}

export function createDefaultSet(speciesName, formatId = 'gen9ou') {
  const sp = Dex.species.get(speciesName || 'Pikachu');
  return normalizeSet({
    species: sp.exists ? sp.name : speciesName,
    ability: sp.exists ? (sp.abilities?.[0] || '') : '',
    teraType: sp.exists ? (sp.types?.[0] || 'Normal') : 'Normal',
    nature: 'Serious',
    level: isChampionsFormat(formatId) ? 50 : 100,
    moves: ['', '', '', ''],
  });
}

export async function importTeamText(text) {
  const pasteId = String(text || '').match(/pokepast\.es\/([0-9a-z]+)/i)?.[1];
  if (!pasteId) return importShowdownText(text);
  const response = await fetch(`https://pokepast.es/${pasteId}/raw`, { signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error(`pokepast.es ${response.status}`);
  return importShowdownText(await response.text());
}

export function importShowdownText(text) {
  const trimmed = String(text || '').trim().slice(0, 32000);
  if (!trimmed) return [];
  const imported = Teams.import(trimmed);
  if (!Array.isArray(imported)) return [];
  return imported
    .filter((s) => s && typeof s === 'object' && Dex.species.get(s.species || s.name).exists)
    .slice(0, 6)
    .map((s) => normalizeSet(s));
}

export function exportShowdownText(sets) {
  if (!Array.isArray(sets) || !sets.length) return '';
  const cleaned = sets.map((s) => ({
    ...s,
    moves: (s.moves || []).filter(Boolean),
    name: s.name && toID(s.name) !== toID(s.species) ? s.name : '',
  }));
  return Teams.export(cleaned).trim();
}

export function packSets(sets, formatId = '') {
  if (!Array.isArray(sets) || !sets.length) return '';
  const clamp50 = isChampionsFormat(formatId);
  const cleaned = sets.map((s) => ({
    ...s,
    level: clamp50 ? 50 : s.level,
    moves: (s.moves || []).filter(Boolean),
    name: s.name && toID(s.name) !== toID(s.species) ? s.name.replace(/\|/g, '') : '',
  }));
  return Teams.pack(cleaned);
}

export function translateValidationError(err) {
  let msg = String(err || '').trim();
  if (!msg) return '';
  msg = msg
    .replace(/can't learn ([^.]+)\.?/gi, 'no puede aprender $1.')
    .replace(/cannot learn ([^.]+)\.?/gi, 'no puede aprender $1.')
    .replace(/doesn't exist\.?/gi, 'no existe.')
    .replace(/is banned\.?/gi, 'está prohibido en este formato.')
    .replace(/is banned by ([^.]+)\.?/gi, 'está prohibido por $1.')
    .replace(/is not allowed\.?/gi, 'no está permitido en este formato.')
    .replace(/has no moves\.?/gi, 'no tiene movimientos asignados.')
    .replace(/must have at least one move\.?/gi, 'debe tener al menos un movimiento.')
    .replace(/cannot have more than 508 EVs\.?/gi, 'supera el máximo de 508 EVs.')
    .replace(/has (\d+) total EVs, which is more than this format's limit of (\d+)\.?/gi, 'tiene $1 EVs en total, superando el límite de $2 de este formato.')
    .replace(/EVs cannot be higher than 252\.?/gi, 'ningún EV puede superar 252.')
    .replace(/has an invalid ability \(([^)]+)\)\.?/gi, 'tiene una habilidad no válida ($1).')
    .replace(/You must bring at least (\d+) Pokemon\.?/gi, 'Debes llevar al menos $1 Pokémon.')
    .replace(/You are limited to (\d+) of each Pokemon by Species Clause\.?/gi, 'No puedes repetir la misma especie (Species Clause: máx. $1).')
    .replace(/You are limited to (\d+) of each item by Item Clause\.?/gi, 'No puedes repetir el mismo objeto (Item Clause: máx. $1).')
    .replace(/\(You have more than (\d+) ([^)]+)\)/gi, '(Tienes más de $1 $2)')
    .replace(/is tagged Restricted Legendary, which is banned\.?/gi, 'es un legendario restringido y está prohibido en este formato.')
    .replace(/is tagged Mythical, which is banned\.?/gi, 'es un Pokémon singular y está prohibido en este formato.')
    .replace(/Restricted Legendary/gi, 'Legendario restringido')
    .replace(/Mythical/gi, 'Pokémon singular')
    .replace(/must be at least level (\d+)\.?/gi, 'debe ser al menos nivel $1.');
  return msg;
}

export function validateTeamForFormat(sets, formatId = 'gen9ou') {
  ensureChampionsFormats();
  if (!Array.isArray(sets) || !sets.length) {
    return { valid: false, errors: ['Añade al menos 1 Pokémon al equipo.'] };
  }
  const hasEmptyMoves = sets.filter((s) => !(s.moves || []).some(Boolean));
  if (hasEmptyMoves.length) {
    const names = hasEmptyMoves.map((s) => s.species).join(', ');
    return {
      valid: false,
      errors: [`Falta asignar al menos un movimiento a: ${names}.`],
    };
  }
  try {
    const clamp50 = isChampionsFormat(formatId);
    const cleaned = sets.map((s) => ({
      ...s,
      level: clamp50 ? 50 : s.level,
      moves: (s.moves || []).filter(Boolean),
    }));
    const validator = new TeamValidator(formatId);
    const problems = validator.validateTeam(cleaned);
    if (!problems || !problems.length) {
      return { valid: true, errors: [] };
    }
    return {
      valid: false,
      errors: problems.map(translateValidationError),
    };
  } catch (err) {
    return {
      valid: false,
      errors: [err?.message || 'Error al validar el equipo.'],
    };
  }
}

export function calculateStat(statKey, base, iv = 31, ev = 0, level = 100, natureName = 'Hardy', speciesId = '') {
  const b = Number(base) || 1;
  const i = Math.max(0, Math.min(31, Number(iv) || 0));
  const e = Math.max(0, Math.min(252, Number(ev) || 0));
  const l = Math.max(1, Math.min(100, Number(level) || 100));
  if (statKey === 'hp') {
    if (speciesId === 'shedinja' || b === 1) return 1;
    return Math.floor(((2 * b + i + Math.floor(e / 4)) * l) / 100) + l + 10;
  }
  let val = Math.floor(((2 * b + i + Math.floor(e / 4)) * l) / 100) + 5;
  const nature = Dex.natures.get(natureName || 'Hardy');
  if (nature.plus === statKey) val = Math.floor(val * 1.1);
  else if (nature.minus === statKey) val = Math.floor(val * 0.9);
  return val;
}

export function totalEvs(evs = {}) {
  return STAT_KEYS.reduce((acc, k) => acc + (Math.max(0, Math.min(252, Number(evs[k]) || 0))), 0);
}

export function getAllSpeciesForFormat(formatId = 'gen9ou') {
  const isChamp = isChampionsFormat(formatId);
  const isNatDex = formatId === 'gen9nationaldex';
  const cacheKey = isChamp ? 'champions' : isNatDex ? 'natdex' : 'sv';
  if (_speciesCache.has(cacheKey)) return _speciesCache.get(cacheKey);

  const list = Dex.species.all()
    .filter((sp) => {
      if (!sp.exists || sp.num <= 0) return false;
      if (sp.isNonstandard === 'CAP' || sp.isNonstandard === 'Custom' || sp.isNonstandard === 'Future' || sp.isNonstandard === 'LGPE') return false;
      if (!isNatDex && !isChamp && sp.isNonstandard === 'Past') return false;
      if (sp.isNonstandard === 'Gigantamax') return false;
      if (sp.name.includes('-Totem') || sp.name.includes('-Gmax')) return false;
      if (isChamp) {
        if (sp.battleOnly || isMegaSpecies(sp)) return false;
        const tags = sp.tags || [];
        if (tags.includes('Restricted Legendary') || tags.includes('Mythical')) return false;
      } else if (sp.battleOnly && !sp.name.includes('Mega')) {
        return false;
      }
      return true;
    })
    .map((sp) => {
      const bst = STAT_KEYS.reduce((sum, k) => sum + (sp.baseStats?.[k] || 0), 0);
      return {
        id: sp.id,
        name: sp.name,
        num: sp.num,
        types: sp.types || [],
        bst,
        tier: sp.tier || '',
        isNonstandard: sp.isNonstandard || null,
      };
    });

  list.sort((a, b) => b.bst - a.bst || a.num - b.num);
  _speciesCache.set(cacheKey, list);
  return list;
}

export function getAllItemsForFormat(formatId = 'gen9ou') {
  const isChamp = isChampionsFormat(formatId);
  const isNatDex = formatId === 'gen9nationaldex';
  const cacheKey = isChamp ? 'champions' : isNatDex ? 'natdex' : 'sv';
  if (_itemsCache.has(cacheKey)) return _itemsCache.get(cacheKey);

  const list = Dex.items.all()
    .filter((it) => {
      if (!it.exists) return false;
      if (it.isNonstandard === 'CAP' || it.isNonstandard === 'Custom' || it.isNonstandard === 'LGPE') return false;
      if (isChamp) {
        if (it.zMove) return false;
        return true;
      }
      if (it.isNonstandard === 'Future') return false;
      if (!isNatDex && it.isNonstandard === 'Past') return false;
      return true;
    })
    .map((it) => ({
      id: it.id,
      name: it.name,
      isMegaStone: Boolean(it.megaStone),
      shortDesc: it.shortDesc || it.desc || '',
    }));

  list.sort((a, b) => a.name.localeCompare(b.name));
  _itemsCache.set(cacheKey, list);
  return list;
}

export async function getLearnsetMoves(speciesName, formatId = 'gen9ou') {
  const sp = Dex.species.get(speciesName);
  if (!sp.exists) return [];
  const isChamp = isChampionsFormat(formatId);
  const isNatDex = formatId === 'gen9nationaldex' || isChamp;
  const cacheKey = `${sp.id}|${isNatDex ? 'nat' : 'sv'}`;
  if (_learnsetCache.has(cacheKey)) return _learnsetCache.get(cacheKey);

  const moveIds = new Set();
  const visited = new Set();
  const queue = [sp.id];

  while (queue.length) {
    const curId = queue.shift();
    if (!curId || visited.has(curId)) continue;
    visited.add(curId);

    const curSp = Dex.species.get(curId);
    if (!curSp.exists) continue;

    let hasOwnLearnset = false;
    try {
      const ls = await Dex.learnsets?.get?.(curId);
      const entries = ls?.learnset ? Object.entries(ls.learnset) : [];
      hasOwnLearnset = entries.length > 0;
      for (const [mId, sources] of entries) {
        if (isNatDex || (Array.isArray(sources) && sources.some((src) => typeof src === 'string' && src.startsWith('9')))) {
          moveIds.add(mId);
        }
      }
    } catch {

    }

    if (curSp.changesFrom) queue.push(toID(curSp.changesFrom));
    if (!hasOwnLearnset && curSp.baseSpecies && toID(curSp.baseSpecies) !== curId) queue.push(toID(curSp.baseSpecies));
    if (curSp.prevo) queue.push(toID(curSp.prevo));
  }

  let moves = [...moveIds]
    .map((mId) => Dex.moves.get(mId))
    .filter((mv) => {
      if (!mv.exists || mv.isZ || mv.isMax) return false;
      if (mv.isNonstandard === 'CAP' || mv.isNonstandard === 'Custom') return false;
      if (!isNatDex && mv.isNonstandard === 'Past') return false;
      return true;
    })
    .map((mv) => ({
      id: mv.id,
      name: mv.name,
      type: (mv.type || 'Normal').toLowerCase(),
      category: mv.category || 'Status',
      basePower: mv.basePower || 0,
      accuracy: mv.accuracy,
      pp: mv.pp || 0,
    }));

  if (!moves.length) {
    moves = Dex.moves.all()
      .filter((mv) => mv.exists && !mv.isZ && !mv.isMax && !mv.isNonstandard)
      .map((mv) => ({
        id: mv.id,
        name: mv.name,
        type: (mv.type || 'Normal').toLowerCase(),
        category: mv.category || 'Status',
        basePower: mv.basePower || 0,
        accuracy: mv.accuracy,
        pp: mv.pp || 0,
      }));
  }

  moves.sort((a, b) => b.basePower - a.basePower || a.name.localeCompare(b.name));
  _learnsetCache.set(cacheKey, moves);
  return moves;
}

export function buildBotOpponentTeam(formatId = 'gen9ou') {
  if (isChampionsFormat(formatId)) {
    return buildChampionsTeam(formatId);
  }
  if (isChaosFormat(formatId)) {
    return buildChaosTeam();
  }
  const genFormat = isDoublesFormat(formatId) ? RANDOM_DOUBLES_ID : 'gen9randombattle';
  const shouldValidate = formatId === 'gen9ou' || formatId === 'gen9doublesou' || formatId === 'gen9ubers';
  if (shouldValidate) {
    try {
      const validator = new TeamValidator(formatId);
      const picked = [];
      const seenSpecies = new Set();
      let lastGenerated = null;
      for (let round = 0; round < 10 && picked.length < 6; round++) {
        const generated = Teams.generate(genFormat);
        lastGenerated = generated;
        for (const s of generated) {
          if (picked.length >= 6) break;
          const sp = Dex.species.get(s.species || s.name);
          const baseKey = toID(sp.baseSpecies || s.species || s.name);
          if (!baseKey || seenSpecies.has(baseKey)) continue;
          const candidate = { ...s, level: 100 };
          const errs = validator.validateSet(candidate);
          if (!errs || !errs.length) {
            seenSpecies.add(baseKey);
            picked.push(candidate);
          }
        }
      }
      if (picked.length < 6 && Array.isArray(lastGenerated)) {
        for (const s of lastGenerated) {
          if (picked.length >= 6) break;
          const sp = Dex.species.get(s.species || s.name);
          const baseKey = toID(sp.baseSpecies || s.species || s.name);
          if (baseKey && seenSpecies.has(baseKey)) continue;
          seenSpecies.add(baseKey);
          picked.push({ ...s, level: 100 });
        }
      }
      if (picked.length) return Teams.pack(picked.slice(0, 6));
    } catch {
    }
  }
  const generated = Teams.generate(genFormat);
  const leveled = generated.slice(0, 6).map((s) => ({
    ...s,
    level: 100,
  }));
  return Teams.pack(leveled);
}
