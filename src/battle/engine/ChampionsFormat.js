import { Dex, Teams, toID } from '@pkmn/sim';

export const CHAMPIONS_VGC_ID = 'gen9championsregmdvgc';
export const CHAMPIONS_REG_MD_ID = 'gen9championsregmd';
export const CHAMPIONS_REG_MD_6V6_ID = 'gen9championsregmd6v6';
export const CHAOS_DOUBLES_ID = 'gen9doubleshackmonscup';
export const CHAOS_SINGLES_ID = 'gen9hackmonscup';
export const RANDOM_DOUBLES_ID = 'gen9randomdoublesbattle';
export const RANDOM_SINGLES_ID = 'gen9randombattle';

export const REGULATION_GROUPS = [
  {
    id: 'champions',
    title: 'Pokémon Champions · Reg M-D',
    accent: 'champions',
    items: [
      {
        id: CHAMPIONS_VGC_ID,
        name: 'Champions VGC',
        badge: 'Dobles 4v4',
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
      {
        id: CHAMPIONS_REG_MD_6V6_ID,
        name: 'Champions 6v6',
        badge: '6v6',
        icon: '✦',
        desc: 'Reglas M-D · 6 contra 6 · Megas · Nv. 50',
      },
    ],
  },
  {
    id: 'chaos',
    title: 'Free-For-All Caos (Sin reglas)',
    accent: 'chaos',
    items: [
      {
        id: CHAOS_DOUBLES_ID,
        name: 'Caos Total Dobles',
        badge: 'Dobles 6v6',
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
  {
    id: 'standard',
    title: 'Gen 9 Clásico (Showdown)',
    accent: 'standard',
    items: [
      {
        id: RANDOM_DOUBLES_ID,
        name: 'Aleatorio Dobles',
        badge: 'Dobles 6v6',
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

export function ensureChampionsFormats() {
  if (_registered) return;
  _registered = true;
  try {
    const existing = Dex.formats.get(CHAMPIONS_VGC_ID);
    if (existing?.exists) return;
  } catch {
    // Proceed to register
  }
  Dex.formats.extend([
    {
      name: '[Gen 9 Champions] Reg M-D VGC',
      mod: 'gen9',
      gameType: 'doubles',
      ruleset: [...CHAMPIONS_RULES, 'Picked Team Size = 4', 'Min Team Size = 4', 'Max Team Size = 6'],
      banlist: CHAMPIONS_BANS,
    },
    {
      name: '[Gen 9 Champions] Reg M-D',
      mod: 'gen9',
      ruleset: [...CHAMPIONS_RULES, 'Picked Team Size = 3', 'Min Team Size = 3', 'Max Team Size = 6'],
      banlist: CHAMPIONS_BANS,
    },
    {
      name: '[Gen 9 Champions] Reg M-D 6v6',
      mod: 'gen9',
      ruleset: [...CHAMPIONS_RULES, 'Min Team Size = 1', 'Max Team Size = 6'],
      banlist: CHAMPIONS_BANS,
    },
  ]);
}

export function isChampionsFormat(formatId) {
  const id = toID(formatId);
  return id === CHAMPIONS_VGC_ID || id === CHAMPIONS_REG_MD_ID || id === CHAMPIONS_REG_MD_6V6_ID;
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

/**
 * Resolves the Mega Evolution target species when `itemName` is a compatible Mega Stone
 * for `speciesName` (handles both classic and Legends Z-A / Champions multi-form maps).
 */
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

/**
 * Returns all Mega Stones compatible with `speciesName` (both classic and Future/Champions).
 */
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

export const CHAMPIONS_REG_MD_POOL = [
  // New Z-A / Champions Reg M-D Megas
  { species: 'Garchomp', item: 'Garchompite Z', ability: 'Rough Skin', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Earthquake', 'Scale Shot', 'Swords Dance', 'Protect'], mega: true },
  { species: 'Dragonite', item: 'Dragoninite', ability: 'Multiscale', nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Extreme Speed', 'Dragon Dance', 'Earthquake', 'Fire Punch'], mega: true },
  { species: 'Heatran', item: 'Heatranite', ability: 'Flash Fire', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Magma Storm', 'Earth Power', 'Flash Cannon', 'Protect'], mega: true },
  { species: 'Tatsugiri', item: 'Tatsugirinite', ability: 'Commander', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Draco Meteor', 'Muddy Water', 'Icy Wind', 'Protect'], mega: true },
  { species: 'Lucario', item: 'Lucarionite Z', ability: 'Inner Focus', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Close Combat', 'Bullet Punch', 'Meteor Mash', 'Swords Dance'], mega: true },
  { species: 'Baxcalibur', item: 'Baxcalibrite', ability: 'Thermal Exchange', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Glaive Rush', 'Icicle Spear', 'Earthquake', 'Dragon Dance'], mega: true },
  { species: 'Clefable', item: 'Clefablite', ability: 'Magic Guard', nature: 'Bold', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Moonblast', 'Soft-Boiled', 'Calm Mind', 'Flamethrower'], mega: true },
  { species: 'Chandelure', item: 'Chandelurite', ability: 'Flash Fire', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Shadow Ball', 'Flamethrower', 'Energy Ball', 'Calm Mind'], mega: true },
  { species: 'Greninja', item: 'Greninjite', ability: 'Protean', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Hydro Pump', 'Dark Pulse', 'Ice Beam', 'U-turn'], mega: true },
  { species: 'Excadrill', item: 'Excadrite', ability: 'Mold Breaker', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Earthquake', 'Iron Head', 'Rock Slide', 'Swords Dance'], mega: true },
  { species: 'Glimmora', item: 'Glimmoranite', ability: 'Toxic Debris', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Power Gem', 'Sludge Wave', 'Earth Power', 'Stealth Rock'], mega: true },
  // Classic + Reg M-D Megas
  { species: 'Latios', item: 'Latiosite', ability: 'Levitate', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Luster Purge', 'Draco Meteor', 'Aura Sphere', 'Recover'], mega: true },
  { species: 'Latias', item: 'Latiasite', ability: 'Levitate', nature: 'Timid', evs: { hp: 252, def: 4, spe: 252 }, moves: ['Mist Ball', 'Calm Mind', 'Recover', 'Aura Sphere'], mega: true },
  { species: 'Charizard', item: 'Charizardite Y', ability: 'Blaze', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Heat Wave', 'Solar Beam', 'Scorching Sands', 'Roost'], mega: true },
  { species: 'Metagross', item: 'Metagrossite', ability: 'Clear Body', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Meteor Mash', 'Psychic Fangs', 'Earthquake', 'Bullet Punch'], mega: true },
  { species: 'Scizor', item: 'Scizorite', ability: 'Technician', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Bullet Punch', 'U-turn', 'Close Combat', 'Swords Dance'], mega: true },
  { species: 'Salamence', item: 'Salamencite', ability: 'Intimidate', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Double-Edge', 'Dragon Dance', 'Earthquake', 'Roost'], mega: true },
  { species: 'Kangaskhan', item: 'Kangaskhanite', ability: 'Scrappy', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Body Slam', 'Sucker Punch', 'Power-Up Punch'], mega: true },
  // Non-Mega Champions Reg M-D staples (unique items!)
  { species: 'Incineroar', item: 'Assault Vest', ability: 'Intimidate', nature: 'Careful', evs: { hp: 252, atk: 4, spd: 252 }, moves: ['Fake Out', 'Flare Blitz', 'Knock Off', 'U-turn'] },
  { species: 'Rillaboom', item: 'Choice Band', ability: 'Grassy Surge', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Grassy Glide', 'Wood Hammer', 'High Horsepower', 'U-turn'] },
  { species: 'Flutter Mane', item: 'Choice Specs', ability: 'Protosynthesis', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Moonblast', 'Shadow Ball', 'Mystical Fire', 'Psyshock'] },
  { species: 'Regieleki', item: 'Focus Sash', ability: 'Transistor', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Thunderbolt', 'Volt Switch', 'Electroweb', 'Rapid Spin'] },
  { species: 'Dondozo', item: 'Leftovers', ability: 'Unaware', nature: 'Impish', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Wave Crash', 'Curse', 'Rest', 'Sleep Talk'] },
  { species: 'Cobalion', item: 'Rocky Helmet', ability: 'Justified', nature: 'Jolly', evs: { hp: 252, def: 4, spe: 252 }, moves: ['Body Press', 'Iron Head', 'Volt Switch', 'Stealth Rock'] },
  { species: 'Porygon-Z', item: 'Choice Scarf', ability: 'Adaptability', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Tri Attack', 'Shadow Ball', 'Ice Beam', 'Trick'] },
  { species: 'Terrakion', item: 'Life Orb', ability: 'Justified', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Close Combat', 'Stone Edge', 'Earthquake', 'Quick Attack'] },
  { species: 'Gliscor', item: 'Toxic Orb', ability: 'Poison Heal', nature: 'Impish', evs: { hp: 244, def: 252, spe: 12 }, moves: ['Earthquake', 'Knock Off', 'Protect', 'Spikes'] },
  { species: 'Flamigo', item: 'White Herb', ability: 'Scrappy', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Close Combat', 'Brave Bird', 'U-turn', 'Throat Chop'] },
  { species: 'Flygon', item: 'Weakness Policy', ability: 'Levitate', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Earthquake', 'Dragon Claw', 'Dragon Dance', 'Fire Punch'] },
  { species: 'Gholdengo', item: 'Air Balloon', ability: 'Good as Gold', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Make It Rain', 'Shadow Ball', 'Nasty Plot', 'Recover'] },
];

export const DEFAULT_CHAMPIONS_VGC_TEAM_TEXT = `Garchomp @ Garchompite Z
Ability: Rough Skin
Level: 50
EVs: 252 Atk / 4 SpD / 252 Spe
Jolly Nature
- Earthquake
- Scale Shot
- Swords Dance
- Protect

Heatran @ Heatranite
Ability: Flash Fire
Level: 50
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Heat Wave
- Earth Power
- Flash Cannon
- Protect

Tatsugiri @ Tatsugirinite
Ability: Commander
Level: 50
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Muddy Water
- Draco Meteor
- Icy Wind
- Protect

Incineroar @ Assault Vest
Ability: Intimidate
Level: 50
EVs: 252 HP / 4 Atk / 252 SpD
Careful Nature
- Fake Out
- Flare Blitz
- Knock Off
- U-turn

Rillaboom @ Choice Band
Ability: Grassy Surge
Level: 50
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Grassy Glide
- Wood Hammer
- High Horsepower
- U-turn

Flutter Mane @ Choice Specs
Ability: Protosynthesis
Level: 50
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Dazzling Gleam
- Moonblast
- Shadow Ball
- Icy Wind`;

export const DEFAULT_CHAMPIONS_SAMPLE_TEAM_TEXT = `Garchomp @ Garchompite Z
Ability: Rough Skin
Level: 50
EVs: 252 Atk / 4 SpD / 252 Spe
Jolly Nature
- Earthquake
- Scale Shot
- Swords Dance
- Protect

Dragonite @ Dragoninite
Ability: Multiscale
Level: 50
EVs: 252 Atk / 4 SpD / 252 Spe
Adamant Nature
- Extreme Speed
- Dragon Dance
- Earthquake
- Fire Punch

Heatran @ Heatranite
Ability: Flash Fire
Level: 50
EVs: 252 HP / 252 SpA / 4 SpD
Modest Nature
- Magma Storm
- Earth Power
- Flash Cannon
- Protect

Latios @ Latiosite
Ability: Levitate
Level: 50
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Luster Purge
- Draco Meteor
- Aura Sphere
- Recover

Incineroar @ Assault Vest
Ability: Intimidate
Level: 50
EVs: 252 HP / 4 Atk / 252 SpD
Careful Nature
- Fake Out
- Flare Blitz
- Knock Off
- U-turn

Rillaboom @ Choice Band
Ability: Grassy Surge
Level: 50
EVs: 252 HP / 252 Atk / 4 SpD
Adamant Nature
- Grassy Glide
- Wood Hammer
- High Horsepower
- U-turn`;

function shuffle(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Builds a legal 6-Pokémon Champions Reg M-D team (Level 50, Species Clause, Item Clause = 1)
 * with 2 Mega-capable Pokémon and 4 staples. Guarantees 1 Mega in the first 3 slots so a 3v3
 * bot picking the default lead trio always brings Mega Evolution.
 */
export function buildChampionsTeam() {
  ensureChampionsFormats();
  const megas = shuffle(CHAMPIONS_REG_MD_POOL.filter((s) => s.mega));
  const regulars = shuffle(CHAMPIONS_REG_MD_POOL.filter((s) => !s.mega));

  const chosen = [];
  const usedSpecies = new Set();
  const usedItems = new Set();

  const tryAdd = (entry) => {
    const spId = toID(entry.species);
    const itId = toID(entry.item);
    if (usedSpecies.has(spId) || usedItems.has(itId)) return false;
    usedSpecies.add(spId);
    usedItems.add(itId);
    chosen.push({
      name: '',
      species: entry.species,
      item: entry.item,
      ability: entry.ability,
      nature: entry.nature,
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...entry.evs },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves: [...entry.moves],
      level: 50,
    });
    return true;
  };

  for (const m of megas) {
    if (chosen.length >= 2) break;
    tryAdd(m);
  }
  for (const r of regulars) {
    if (chosen.length >= 6) break;
    tryAdd(r);
  }

  // Order: [Mega 1, regular 1, regular 2, Mega 2, regular 3, regular 4]
  const [megaA, megaB, ...rest] = chosen;
  const ordered = [megaA, rest[0], rest[1], megaB, rest[2], rest[3]].filter(Boolean);
  return Teams.pack(ordered);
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
    // Keep only final evolutions across all variations (regional, alt, legendaries, mythicals, primals, Megas).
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

/**
 * Generates a Hackmons Cup / Caos Total 6-Pokémon team using ONLY final evolutions
 * across all variations (regional/alt forms, legendaries, mythicals, pseudo-legendaries,
 * primals, and all 97 classic + Z-A/Champions Mega Evolutions).
 */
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
