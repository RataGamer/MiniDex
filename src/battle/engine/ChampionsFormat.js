import { Dex, Teams, toID } from '@pkmn/sim';
import { TeamGenerators } from '@pkmn/randoms';
import { CHAMPIONS_DOUBLES_TEAMS, CHAMPIONS_SINGLES_TEAMS } from './championsTeams.js';

Teams.setGeneratorFactory(TeamGenerators);

export const CHAMPIONS_VGC_ID = 'gen9championsregmdvgc';
export const CHAMPIONS_REG_MD_ID = 'gen9championsregmd';
export const CHAOS_DOUBLES_ID = 'gen9doubleshackmonscup';
export const CHAOS_SINGLES_ID = 'gen9hackmonscup';
export const RANDOM_DOUBLES_ID = 'gen9randomdoublesbattle';
export const RANDOM_SINGLES_ID = 'gen9randombattle';

export const REGULATION_GROUPS = [
  {
    id: 'champions',
    title: 'Champions',
    accent: 'champions',
    items: [
      {
        id: CHAMPIONS_VGC_ID,
        name: 'Champions VGC',
        badge: '4v4',
        icon: '🏆',
        desc: 'Oficial torneos · Elige 4 de 6 · Megas · Nv. 50',
      },
      {
        id: CHAMPIONS_REG_MD_ID,
        name: 'Champions Singles',
        badge: '3v3',
        icon: '✦',
        desc: 'Ranked · Elige 3 de 6 · Megas · Nv. 50',
      },
    ],
  },
  {
    id: 'standard',
    title: 'Clásico',
    accent: 'standard',
    items: [
      {
        id: RANDOM_DOUBLES_ID,
        name: 'Aleatorio Dobles',
        badge: '6v6',
        icon: '🎲',
        desc: 'Random Doubles Battle estándar Gen 9',
      },
      {
        id: RANDOM_SINGLES_ID,
        name: 'Aleatorio Individual',
        badge: '6v6',
        icon: '🎲',
        desc: 'Random Battle estándar Gen 9',
      },
    ],
  },
  {
    id: 'chaos',
    title: 'Caos',
    accent: 'chaos',
    items: [
      {
        id: CHAOS_DOUBLES_ID,
        name: 'Caos Total Dobles',
        badge: '6v6',
        icon: '🌀',
        desc: 'Últimas evoluciones, formas, legendarios y Megas · Sin reglas',
      },
      {
        id: CHAOS_SINGLES_ID,
        name: 'Caos Total Individual',
        badge: '6v6',
        icon: '🌀',
        desc: 'Últimas evoluciones, formas, legendarios y Megas · Sin reglas',
      },
    ],
  },
];

export function getRegulationMeta(formatId) {
  const id = toID(formatId);
  for (const g of REGULATION_GROUPS) {
    const found = g.items.find((it) => it.id === id);
    if (found) return { ...found, accent: g.accent };
  }
  return null;
}

let _registered = false;

const CHAMPIONS_RULES = [
  'Obtainable Moves',
  'Obtainable Abilities',
  'Obtainable Formes',
  'EV Limit = Auto',
  '+Past',
  '+Future',
  'Species Clause',
  'Item Clause = 1',
  'Terastal Clause',
  'Dynamax Clause',
  'Adjust Level = 50',
  'Team Preview',
  'HP Percentage Mod',
  'Cancel Mod',
];

const CHAMPIONS_BANS = [
  'CAP',
  'Custom',
  'LGPE',
  'MissingNo.',
  'Pikachu-Cosplay',
  'Pichu-Spiky-eared',
  'Xerneas-Neutral',
  'Restricted Legendary',
  'Mythical',
  'Z-Move',
];

export const CHAMPIONS_MOVE_OVERRIDES = {
  direclaw: {
    secondaryChance: 30,
    slicing: true,
    desc: 'Ataca al objetivo con garras venenosas. Tiene un 30 % de probabilidad de envenenar, paralizar o dormir al objetivo. Movimiento cortante.',
    pills: [['30 %', 'Envenena, paraliza o duerme al objetivo'], ['Cortante', 'Movimiento cortante (+50 % con Cortante)']],
  },
  rockslide: {
    accuracy: 95,
    secondaryChance: 20,
    desc: 'Lanza grandes rocas a los rivales. Tiene un 20 % de probabilidad de hacer retroceder.',
    pills: [['20 %', 'Amedrenta al objetivo']],
  },
  screech: {
    accuracy: 100,
    desc: 'Emite un chillido insoportable que baja mucho la Defensa del objetivo.',
    pills: [['Siempre', 'Baja mucho la Defensa del objetivo (−2)']],
  },
  metalsound: {
    accuracy: 100,
    desc: 'Emite un sonido metálico horrible que baja mucho la Defensa Especial del objetivo.',
    pills: [['Siempre', 'Baja mucho la Def. Esp. del objetivo (−2)']],
  },
  steelwing: {
    accuracy: 100,
    desc: 'Golpea al objetivo con alas de acero. Puede subir la Defensa del usuario (10 %).',
    pills: [['10 %', 'Sube la Defensa del usuario (+1)']],
  },
  frostbreath: {
    accuracy: 100,
    desc: 'Lanza un aliento gélido que siempre asesta un golpe crítico.',
    pills: [['Crítico', 'Siempre asesta golpe crítico']],
  },
};

export const CHAMPIONS_ABILITY_OVERRIDES = {
  stalwart: {
    desc: 'Ignora los movimientos y habilidades que desvían ataques y también atraviesa Sustituto.',
    pills: [['Ignora', 'Ignora redirección y atraviesa Sustituto']],
  },
  flashfire: {
    desc: 'Inmune a ataques de tipo Fuego; al recibir uno, potencia un 50 % sus ataques de Fuego (persiste tras Megaevolucionar).',
    pills: [['×0', 'Inmune a ataques de tipo Fuego'], ['+50 %', 'Potencia sus ataques de Fuego (persiste tras Megaevolucionar)']],
  },
};

const CHAMPIONS_FORMAT_EVENTS = {
  onUpdate(pokemon) {
    if (pokemon?.volatiles?.flashfire) pokemon.m.championsFlashFire = true;
  },
  onSwitchOut(pokemon) {
    if (pokemon?.m) delete pokemon.m.championsFlashFire;
  },
  onFaint(pokemon) {
    if (pokemon?.m) delete pokemon.m.championsFlashFire;
  },
  onAfterMega(pokemon) {
    if (pokemon?.m?.championsFlashFire && !pokemon.volatiles?.flashfire) {
      pokemon.addVolatile('flashfire');
    }
  },
  onModifyMove(move, pokemon) {
    const ov = CHAMPIONS_MOVE_OVERRIDES[move.id];
    if (ov) {
      if (ov.accuracy != null) move.accuracy = ov.accuracy;
      if (ov.secondaryChance != null) {
        if (move.secondary) move.secondary.chance = ov.secondaryChance;
        if (Array.isArray(move.secondaries)) {
          for (const sec of move.secondaries) sec.chance = ov.secondaryChance;
        }
      }
      if (ov.slicing) move.flags.slicing = 1;
    }
    if (pokemon?.hasAbility?.('stalwart')) {
      move.flags.bypasssub = 1;
    }
  },
};

export function ensureChampionsFormats() {
  if (_registered) return;
  _registered = true;
  try {
    const existing = Dex.formats.get(CHAMPIONS_VGC_ID);
    if (existing?.exists) return;
  } catch {

  }
  Dex.formats.extend([
    {
      name: '[Gen 9 Champions] Reg M-D VGC',
      mod: 'gen9',
      gameType: 'doubles',
      ruleset: [...CHAMPIONS_RULES, 'Picked Team Size = 4', 'Min Team Size = 4', 'Max Team Size = 6'],
      banlist: CHAMPIONS_BANS,
      ...CHAMPIONS_FORMAT_EVENTS,
    },
    {
      name: '[Gen 9 Champions] Reg M-D',
      mod: 'gen9',
      ruleset: [...CHAMPIONS_RULES, 'Picked Team Size = 3', 'Min Team Size = 3', 'Max Team Size = 6'],
      banlist: CHAMPIONS_BANS,
      ...CHAMPIONS_FORMAT_EVENTS,
    },
  ]);
}

export function isChampionsFormat(formatId) {
  const id = toID(formatId);
  return id === CHAMPIONS_VGC_ID || id === CHAMPIONS_REG_MD_ID;
}

export function isChaosFormat(formatId) {
  const id = toID(formatId);
  return id === CHAOS_SINGLES_ID || id === CHAOS_DOUBLES_ID;
}

export function isDoublesFormat(formatId) {
  const id = toID(formatId);
  if (id === CHAMPIONS_VGC_ID || id === CHAOS_DOUBLES_ID || id === RANDOM_DOUBLES_ID) return true;
  try {
    return Dex.formats.get(id)?.gameType === 'doubles';
  } catch {
    return false;
  }
}

export function isMegaSpecies(spOrName) {
  const sp = typeof spOrName === 'string' ? Dex.species.get(spOrName) : spOrName;
  if (!sp || !sp.exists) return false;
  if (sp.isMega) return true;
  const f = toID(sp.forme || '');
  return f === 'mega' || f === 'megax' || f === 'megay' || f === 'megaz' || f.endsWith('mega');
}

export function getMegaTargetForSet(speciesName, itemName) {
  if (!speciesName || !itemName) return null;
  const sp = Dex.species.get(speciesName);
  const it = Dex.items.get(itemName);
  if (!sp.exists || !it.exists || !it.megaStone) return null;

  let targetName = null;
  if (typeof it.megaStone === 'string') {
    if (toID(it.megaEvolves) === sp.id || toID(it.megaEvolves) === toID(sp.baseSpecies)) {
      targetName = it.megaStone;
    }
  } else if (typeof it.megaStone === 'object') {
    targetName = it.megaStone[sp.name]
      || it.megaStone[sp.baseSpecies]
      || null;
    if (!targetName) {
      for (const [baseKey, megaVal] of Object.entries(it.megaStone)) {
        if (toID(baseKey) === sp.id || toID(baseKey) === toID(sp.baseSpecies)) {
          targetName = megaVal;
          break;
        }
      }
    }
  }

  if (!targetName) return null;
  const megaSp = Dex.species.get(targetName);
  return megaSp.exists ? megaSp : null;
}

export function getCompatibleMegaStones(speciesName) {
  if (!speciesName) return [];
  const sp = Dex.species.get(speciesName);
  if (!sp.exists) return [];
  return Dex.items.all()
    .filter((it) => it.exists && it.megaStone && Boolean(getMegaTargetForSet(sp.name, it.name)))
    .map((it) => ({
      id: it.id,
      name: it.name,
      shortDesc: it.shortDesc || it.desc || '',
      target: getMegaTargetForSet(sp.name, it.name),
    }));
}

const FULL_IVS = { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 };

function toTeamSet(entry) {
  return {
    name: '',
    ...entry,
    evs: { ...entry.evs },
    ivs: { ...FULL_IVS },
    moves: [...entry.moves],
    level: 50,
  };
}

export const DEFAULT_CHAMPIONS_VGC_TEAM_TEXT = Teams.export(CHAMPIONS_DOUBLES_TEAMS[0].sets.map(toTeamSet));
export const DEFAULT_CHAMPIONS_SAMPLE_TEAM_TEXT = Teams.export(CHAMPIONS_SINGLES_TEAMS[0].sets.map(toTeamSet));

function pickWeighted(items) {
  const total = items.reduce((s, it) => s + (it.weight || 1), 0);
  let r = Math.random() * total;
  for (const it of items) {
    r -= (it.weight || 1);
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

export function buildChampionsTeam(formatId = CHAMPIONS_VGC_ID) {
  ensureChampionsFormats();
  const teams = isDoublesFormat(formatId) ? CHAMPIONS_DOUBLES_TEAMS : CHAMPIONS_SINGLES_TEAMS;
  return Teams.pack(pickWeighted(teams).sets.map(toTeamSet));
}

let _chaosPools = null;
function getChaosPools() {
  if (_chaosPools) return _chaosPools;
  const byBase = new Map();
  for (const sp of Dex.species.all()) {
    if (!sp.exists || sp.num <= 0) continue;
    if (['CAP', 'Custom', 'LGPE', 'Gigantamax'].includes(sp.isNonstandard)) continue;
    if (sp.name.includes('-Totem') || sp.name.includes('-Gmax') || sp.name.includes('-Starter') || sp.name.endsWith('-Tera')) continue;
    if (sp.id === 'xerneasneutral' || sp.id === 'greninjabond' || sp.id === 'rockruffdusk') continue;

    if (sp.evos && sp.evos.length > 0) continue;
    const base = Dex.species.get(sp.baseSpecies);
    if (base.evos && base.evos.length > 0 && !isMegaSpecies(sp)) continue;
    if (!byBase.has(sp.baseSpecies)) byBase.set(sp.baseSpecies, []);
    byBase.get(sp.baseSpecies).push(sp);
  }
  const speciesGroups = [...byBase.values()];
  const abilities = Dex.abilities.all().filter((a) => (
    a.exists && a.id !== 'noability' && !['CAP', 'Custom'].includes(a.isNonstandard)
  ));
  const items = Dex.items.all().filter((it) => (
    it.exists && !it.isPokeball && !it.zMove && !it.megaStone &&
    !/^(tr|tm)\d+$/i.test(it.id) &&
    !it.id.endsWith('fossil') && !it.id.endsWith('mail') &&
    !it.id.endsWith('mint') && !it.id.endsWith('sweet') &&
    !['CAP', 'Custom', 'LGPE', 'Future'].includes(it.isNonstandard)
  ));
  const moves = Dex.moves.all().filter((m) => (
    m.exists && !m.isZ && !m.isMax && m.id !== 'struggle' &&
    !['CAP', 'Custom'].includes(m.isNonstandard)
  ));
  const natures = Dex.natures.all().filter((n) => n.exists);
  const teraTypes = ['Normal', 'Fire', 'Water', 'Electric', 'Grass', 'Ice', 'Fighting', 'Poison', 'Ground', 'Flying', 'Psychic', 'Bug', 'Rock', 'Ghost', 'Dragon', 'Dark', 'Steel', 'Fairy'];
  _chaosPools = { speciesGroups, abilities, items, moves, natures, teraTypes };
  return _chaosPools;
}

export function buildChaosTeam() {
  const { speciesGroups, abilities, items, moves, natures, teraTypes } = getChaosPools();
  const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const usedGroup = new Set();
  const team = [];
  while (team.length < 6) {
    const gIdx = Math.floor(Math.random() * speciesGroups.length);
    if (usedGroup.has(gIdx)) continue;
    usedGroup.add(gIdx);
    const sp = pick(speciesGroups[gIdx]);
    const chosenMoves = new Set();
    while (chosenMoves.size < 4) chosenMoves.add(pick(moves).name);
    const bst = Object.values(sp.baseStats || {}).reduce((a, b) => a + (b || 0), 0) || 400;
    const level = Math.max(65, Math.min(100, Math.round(100 * Math.pow(520 / bst, 0.35))));
    let item = pick(items).name;
    if (!isMegaSpecies(sp) && Math.random() < 0.15) {
      const stones = getCompatibleMegaStones(sp.name);
      if (stones.length) item = pick(stones).name;
    }
    team.push({
      name: '',
      species: sp.name,
      item,
      ability: pick(abilities).name,
      moves: [...chosenMoves],
      nature: pick(natures).name,
      evs: { hp: 85, atk: 85, def: 85, spa: 85, spd: 85, spe: 85 },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      teraType: pick(teraTypes),
      level,
    });
  }
  return Teams.pack(team);
}

export function buildRandomTeam(formatId) {
  if (isChampionsFormat(formatId)) return buildChampionsTeam(formatId);
  if (isChaosFormat(formatId)) return buildChaosTeam();
  return Teams.pack(Teams.generate(formatId === RANDOM_DOUBLES_ID ? RANDOM_DOUBLES_ID : RANDOM_SINGLES_ID));
}

export function withShinyChance(packedTeam, chance = 0.05) {
  const team = Teams.unpack(packedTeam);
  if (!team?.length || Math.random() >= chance) return packedTeam;
  team[Math.floor(Math.random() * team.length)].shiny = true;
  return Teams.pack(team);
}
