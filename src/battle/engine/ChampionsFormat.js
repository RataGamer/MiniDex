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
  // ── MEGA TIER S (Core Reg M-D Meta) ──
  { tier: 'S', mega: true, species: 'Heatran', item: 'Heatranite', ability: 'Flash Fire', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Magma Storm', 'Earth Power', 'Flash Cannon', 'Protect'] },
  { tier: 'S', mega: true, species: 'Salamence', item: 'Salamencite', ability: 'Intimidate', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Double-Edge', 'Dragon Dance', 'Earthquake', 'Protect'] },
  { tier: 'S', mega: true, species: 'Metagross', item: 'Metagrossite', ability: 'Clear Body', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Meteor Mash', 'Psychic Fangs', 'Stomping Tantrum', 'Protect'] },
  { tier: 'S', mega: true, species: 'Mawile', item: 'Mawilite', ability: 'Intimidate', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Play Rough', 'Sucker Punch', 'Iron Head', 'Protect'] },
  { tier: 'S', mega: true, species: 'Garchomp', item: 'Garchompite Z', ability: 'Rough Skin', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Earthquake', 'Scale Shot', 'Swords Dance', 'Protect'] },
  { tier: 'S', mega: true, species: 'Charizard', item: 'Charizardite Y', ability: 'Blaze', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Heat Wave', 'Solar Beam', 'Scorching Sands', 'Protect'] },
  { tier: 'S', mega: true, species: 'Kangaskhan', item: 'Kangaskhanite', ability: 'Scrappy', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Body Slam', 'Sucker Punch', 'Power-Up Punch'] },
  { tier: 'S', mega: true, species: 'Dragonite', item: 'Dragoninite', ability: 'Multiscale', nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Extreme Speed', 'Dragon Dance', 'Earthquake', 'Protect'] },
  { tier: 'S', mega: true, species: 'Lucario', item: 'Lucarionite Z', ability: 'Inner Focus', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Close Combat', 'Bullet Punch', 'Meteor Mash', 'Protect'] },
  { tier: 'S', mega: true, species: 'Tatsugiri', item: 'Tatsugirinite', ability: 'Commander', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Draco Meteor', 'Muddy Water', 'Icy Wind', 'Protect'] },
  { tier: 'S', mega: true, species: 'Baxcalibur', item: 'Baxcalibrite', ability: 'Thermal Exchange', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Glaive Rush', 'Icicle Spear', 'Earthquake', 'Protect'] },
  { tier: 'S', mega: true, species: 'Latios', item: 'Latiosite', ability: 'Levitate', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Luster Purge', 'Draco Meteor', 'Aura Sphere', 'Protect'] },
  { tier: 'S', mega: true, species: 'Scizor', item: 'Scizorite', ability: 'Technician', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Bullet Punch', 'U-turn', 'Close Combat', 'Swords Dance'] },
  { tier: 'S', mega: true, species: 'Gengar', item: 'Gengarite', ability: 'Cursed Body', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Shadow Ball', 'Sludge Bomb', 'Icy Wind', 'Protect'] },
  { tier: 'S', mega: true, species: 'Tyranitar', item: 'Tyranitarite', ability: 'Sand Stream', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Rock Slide', 'Knock Off', 'Dragon Dance', 'Protect'] },

  // ── MEGA TIER A (Strong & Popular Z-A / Classic Megas) ──
  { tier: 'A', mega: true, species: 'Greninja', item: 'Greninjite', ability: 'Protean', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Hydro Pump', 'Dark Pulse', 'Ice Beam', 'Protect'] },
  { tier: 'A', mega: true, species: 'Absol', item: 'Absolite Z', ability: 'Justified', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Knock Off', 'Sucker Punch', 'Play Rough', 'Protect'] },
  { tier: 'A', mega: true, species: 'Charizard', item: 'Charizardite X', ability: 'Blaze', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Flare Blitz', 'Dragon Claw', 'Dragon Dance', 'Protect'] },
  { tier: 'A', mega: true, species: 'Garchomp', item: 'Garchompite', ability: 'Rough Skin', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Earthquake', 'Dragon Claw', 'Rock Slide', 'Protect'] },
  { tier: 'A', mega: true, species: 'Gardevoir', item: 'Gardevoirite', ability: 'Trace', nature: 'Modest', evs: { hp: 4, spa: 252, spe: 252 }, moves: ['Hyper Voice', 'Psychic', 'Trick Room', 'Protect'] },
  { tier: 'A', mega: true, species: 'Gallade', item: 'Galladite', ability: 'Justified', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Sacred Sword', 'Psycho Cut', 'Night Slash', 'Protect'] },
  { tier: 'A', mega: true, species: 'Gyarados', item: 'Gyaradosite', ability: 'Intimidate', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Waterfall', 'Crunch', 'Dragon Dance', 'Protect'] },
  { tier: 'A', mega: true, species: 'Blaziken', item: 'Blazikenite', ability: 'Speed Boost', nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Flare Blitz', 'Close Combat', 'Knock Off', 'Protect'] },
  { tier: 'A', mega: true, species: 'Swampert', item: 'Swampertite', ability: 'Damp', nature: 'Adamant', evs: { hp: 4, atk: 252, spe: 252 }, moves: ['Waterfall', 'Earthquake', 'Ice Punch', 'Protect'] },
  { tier: 'A', mega: true, species: 'Venusaur', item: 'Venusaurite', ability: 'Chlorophyll', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Giga Drain', 'Sludge Bomb', 'Earth Power', 'Protect'] },
  { tier: 'A', mega: true, species: 'Blastoise', item: 'Blastoisinite', ability: 'Rain Dish', nature: 'Modest', evs: { hp: 4, spa: 252, spe: 252 }, moves: ['Water Spout', 'Aura Sphere', 'Ice Beam', 'Protect'] },
  { tier: 'A', mega: true, species: 'Latias', item: 'Latiasite', ability: 'Levitate', nature: 'Timid', evs: { hp: 252, def: 4, spe: 252 }, moves: ['Mist Ball', 'Calm Mind', 'Recover', 'Aura Sphere'] },
  { tier: 'A', mega: true, species: 'Excadrill', item: 'Excadrite', ability: 'Mold Breaker', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Earthquake', 'Iron Head', 'Rock Slide', 'Protect'] },
  { tier: 'A', mega: true, species: 'Clefable', item: 'Clefablite', ability: 'Magic Guard', nature: 'Bold', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Moonblast', 'Soft-Boiled', 'Calm Mind', 'Flamethrower'] },
  { tier: 'A', mega: true, species: 'Chandelure', item: 'Chandelurite', ability: 'Flash Fire', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Heat Wave', 'Shadow Ball', 'Trick Room', 'Protect'] },
  { tier: 'A', mega: true, species: 'Glimmora', item: 'Glimmoranite', ability: 'Toxic Debris', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Power Gem', 'Sludge Wave', 'Earth Power', 'Spiky Shield'] },
  { tier: 'A', mega: true, species: 'Raichu', item: 'Raichunite X', ability: 'Lightning Rod', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Volt Tackle', 'Knock Off', 'Protect'] },
  { tier: 'A', mega: true, species: 'Raichu', item: 'Raichunite Y', ability: 'Lightning Rod', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Thunderbolt', 'Nasty Plot', 'Protect'] },
  { tier: 'A', mega: true, species: 'Scrafty', item: 'Scraftinite', ability: 'Intimidate', nature: 'Careful', evs: { hp: 252, atk: 4, spd: 252 }, moves: ['Fake Out', 'Drain Punch', 'Knock Off', 'Protect'] },
  { tier: 'A', mega: true, species: 'Lopunny', item: 'Lopunnite', ability: 'Limber', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Close Combat', 'Return', 'Triple Axel'] },

  // ── MEGA TIER B (Fun & Spicy Champions Megas) ──
  { tier: 'B', mega: true, species: 'Hawlucha', item: 'Hawluchanite', ability: 'Unburden', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Brave Bird', 'Close Combat', 'Swords Dance', 'Protect'] },
  { tier: 'B', mega: true, species: 'Feraligatr', item: 'Feraligite', ability: 'Sheer Force', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Liquidation', 'Ice Punch', 'Dragon Dance', 'Protect'] },
  { tier: 'B', mega: true, species: 'Delphox', item: 'Delphoxite', ability: 'Blaze', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Heat Wave', 'Psychic', 'Calm Mind', 'Protect'] },
  { tier: 'B', mega: true, species: 'Chesnaught', item: 'Chesnaughtite', ability: 'Bulletproof', nature: 'Impish', evs: { hp: 252, atk: 4, def: 252 }, moves: ['Body Press', 'Wood Hammer', 'Leech Seed', 'Spiky Shield'] },
  { tier: 'B', mega: true, species: 'Skarmory', item: 'Skarmorite', ability: 'Sturdy', nature: 'Impish', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Body Press', 'Brave Bird', 'Iron Defense', 'Roost'] },
  { tier: 'B', mega: true, species: 'Staraptor', item: 'Staraptite', ability: 'Intimidate', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Brave Bird', 'Close Combat', 'U-turn', 'Protect'] },
  { tier: 'B', mega: true, species: 'Starmie', item: 'Starminite', ability: 'Natural Cure', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Surf', 'Psyshock', 'Ice Beam', 'Protect'] },
  { tier: 'B', mega: true, species: 'Scolipede', item: 'Scolipite', ability: 'Speed Boost', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Megahorn', 'Poison Jab', 'Earthquake', 'Protect'] },
  { tier: 'B', mega: true, species: 'Golisopod', item: 'Golisopite', ability: 'Emergency Exit', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['First Impression', 'Liquidation', 'Close Combat', 'Protect'] },
  { tier: 'B', mega: true, species: 'Drampa', item: 'Drampanite', ability: 'Berserk', nature: 'Quiet', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Hyper Voice', 'Draco Meteor', 'Flamethrower', 'Protect'] },
  { tier: 'B', mega: true, species: 'Alakazam', item: 'Alakazite', ability: 'Magic Guard', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Psychic', 'Shadow Ball', 'Focus Blast', 'Protect'] },
  { tier: 'B', mega: true, species: 'Aerodactyl', item: 'Aerodactylite', ability: 'Pressure', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Rock Slide', 'Dual Wingbeat', 'Tailwind', 'Protect'] },
  { tier: 'B', mega: true, species: 'Slowbro', item: 'Slowbronite', ability: 'Regenerator', nature: 'Bold', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Scald', 'Psyshock', 'Calm Mind', 'Slack Off'] },
  { tier: 'B', mega: true, species: 'Sceptile', item: 'Sceptilite', ability: 'Overgrow', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Leaf Storm', 'Dragon Pulse', 'Focus Blast', 'Protect'] },

  // ── NON-MEGA TIER S (Top Reg M-D VGC / Ladder Meta) ──
  { tier: 'S', species: 'Rillaboom', items: ['Assault Vest', 'Miracle Seed', 'Choice Band'], ability: 'Grassy Surge', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Fake Out', 'Grassy Glide', 'Wood Hammer', 'U-turn'] },
  { tier: 'S', species: 'Sneasler', items: ['Focus Sash', 'White Herb', 'Grassy Seed'], ability: 'Unburden', nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Dire Claw', 'Close Combat', 'Protect'] },
  { tier: 'S', species: 'Incineroar', items: ['Sitrus Berry', 'Safety Goggles', 'Assault Vest'], ability: 'Intimidate', nature: 'Careful', evs: { hp: 252, atk: 4, spd: 252 }, moves: ['Fake Out', 'Flare Blitz', 'Knock Off', 'Parting Shot'] },
  { tier: 'S', species: 'Kingambit', items: ['Black Glasses', 'Assault Vest', 'Life Orb'], ability: 'Defiant', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Kowtow Cleave', 'Sucker Punch', 'Iron Head', 'Protect'] },
  { tier: 'S', species: 'Basculegion', items: ['Choice Scarf', 'Life Orb', 'Mystic Water'], ability: 'Adaptability', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Wave Crash', 'Last Respects', 'Aqua Jet', 'Flip Turn'] },
  { tier: 'S', species: 'Heatran', items: ['Leftovers', 'Life Orb', 'Air Balloon'], ability: 'Flash Fire', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Heat Wave', 'Earth Power', 'Flash Cannon', 'Protect'] },
  { tier: 'S', species: 'Regidrago', items: ['Dragon Fang', 'Choice Scarf', 'Choice Specs'], ability: "Dragon's Maw", nature: 'Modest', evs: { hp: 4, spa: 252, spe: 252 }, moves: ['Dragon Energy', 'Draco Meteor', 'Earth Power', 'Protect'] },
  { tier: 'S', species: 'Whimsicott', items: ['Focus Sash', 'Covert Cloak', 'Mental Herb'], ability: 'Prankster', nature: 'Timid', evs: { hp: 252, spd: 4, spe: 252 }, moves: ['Tailwind', 'Moonblast', 'Encore', 'Protect'] },
  { tier: 'S', species: 'Indeedee-F', items: ['Psychic Seed', 'Rocky Helmet', 'Safety Goggles'], ability: 'Psychic Surge', nature: 'Bold', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Follow Me', 'Helping Hand', 'Psychic', 'Trick Room'] },
  { tier: 'S', species: 'Amoonguss', items: ['Rocky Helmet', 'Sitrus Berry', 'Mental Herb'], ability: 'Regenerator', nature: 'Calm', evs: { hp: 252, def: 156, spd: 100 }, moves: ['Spore', 'Rage Powder', 'Pollen Puff', 'Protect'] },
  { tier: 'S', species: 'Flutter Mane', items: ['Booster Energy', 'Choice Specs', 'Focus Sash'], ability: 'Protosynthesis', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Moonblast', 'Dazzling Gleam', 'Shadow Ball', 'Icy Wind'] },
  { tier: 'S', species: 'Gholdengo', items: ['Choice Specs', 'Life Orb', 'Leftovers', 'Air Balloon'], ability: 'Good as Gold', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Make It Rain', 'Shadow Ball', 'Nasty Plot', 'Protect'] },
  { tier: 'S', species: 'Archaludon', items: ['Assault Vest', 'Power Herb', 'Leftovers'], ability: 'Stamina', nature: 'Modest', evs: { hp: 252, spa: 156, spd: 100 }, moves: ['Electro Shot', 'Flash Cannon', 'Draco Meteor', 'Body Press'] },
  { tier: 'S', species: 'Dondozo', items: ['Leftovers', 'Sitrus Berry', 'Heavy-Duty Boots'], ability: 'Unaware', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Wave Crash', 'Order Up', 'Earthquake', 'Protect'] },
  { tier: 'S', species: 'Urshifu-Rapid-Strike', items: ['Mystic Water', 'Choice Scarf', 'Focus Sash'], ability: 'Unseen Fist', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Surging Strikes', 'Close Combat', 'Aqua Jet', 'Protect'] },
  { tier: 'S', species: 'Urshifu', items: ['Focus Sash', 'Choice Band', 'Black Glasses'], ability: 'Unseen Fist', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Wicked Blow', 'Close Combat', 'Sucker Punch', 'Protect'] },
  { tier: 'S', species: 'Landorus', items: ['Life Orb', 'Choice Scarf', 'Soft Sand'], ability: 'Sheer Force', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Earth Power', 'Sludge Bomb', 'Sandsear Storm', 'Protect'] },
  { tier: 'S', species: 'Tornadus', items: ['Covert Cloak', 'Mental Herb', 'Focus Sash'], ability: 'Prankster', nature: 'Timid', evs: { hp: 252, spd: 4, spe: 252 }, moves: ['Tailwind', 'Bleakwind Storm', 'Taunt', 'Protect'] },
  { tier: 'S', species: 'Ogerpon-Wellspring', items: ['Wellspring Mask'], ability: 'Water Absorb', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Ivy Cudgel', 'Horn Leech', 'Follow Me', 'Spiky Shield'] },
  { tier: 'S', species: 'Ogerpon-Hearthflame', items: ['Hearthflame Mask'], ability: 'Mold Breaker', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Ivy Cudgel', 'Wood Hammer', 'Follow Me', 'Spiky Shield'] },
  { tier: 'S', species: 'Chien-Pao', items: ['Focus Sash', 'Life Orb', 'Icicle Plate'], ability: 'Sword of Ruin', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Icicle Crash', 'Sucker Punch', 'Sacred Sword', 'Protect'] },
  { tier: 'S', species: 'Chi-Yu', items: ['Choice Scarf', 'Choice Specs', 'Life Orb'], ability: 'Beads of Ruin', nature: 'Modest', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Heat Wave', 'Dark Pulse', 'Overheat', 'Snarl'] },
  { tier: 'S', species: 'Raging Bolt', items: ['Booster Energy', 'Assault Vest', 'Magnet'], ability: 'Protosynthesis', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Thunderclap', 'Draco Meteor', 'Thunderbolt', 'Calm Mind'] },
  { tier: 'S', species: 'Iron Hands', items: ['Assault Vest', 'Booster Energy', 'Sitrus Berry'], ability: 'Quark Drive', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Fake Out', 'Drain Punch', 'Wild Charge', 'Heavy Slam'] },
  { tier: 'S', species: 'Ursaluna-Bloodmoon', items: ['Life Orb', 'Assault Vest', 'Silk Scarf'], ability: "Mind's Eye", nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Blood Moon', 'Earth Power', 'Hyper Voice', 'Protect'] },

  // ── NON-MEGA TIER A (Core Competitive & Support Staples) ──
  { tier: 'A', species: 'Pelipper', items: ['Focus Sash', 'Damp Rock', 'Life Orb'], ability: 'Drizzle', nature: 'Modest', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Hurricane', 'Weather Ball', 'Tailwind', 'Protect'] },
  { tier: 'A', species: 'Torkoal', items: ['Charcoal', 'Eject Pack', 'Heat Rock'], ability: 'Drought', nature: 'Quiet', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Eruption', 'Heat Wave', 'Earth Power', 'Protect'] },
  { tier: 'A', species: 'Farigiraf', items: ['Throat Spray', 'Sitrus Berry', 'Mental Herb'], ability: 'Armor Tail', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Hyper Voice', 'Psychic', 'Trick Room', 'Helping Hand'] },
  { tier: 'A', species: 'Annihilape', items: ['Leftovers', 'Sitrus Berry', 'Choice Scarf'], ability: 'Defiant', nature: 'Adamant', evs: { hp: 252, atk: 4, spe: 252 }, moves: ['Rage Fist', 'Drain Punch', 'Bulk Up', 'Protect'] },
  { tier: 'A', species: 'Dragapult', items: ['Choice Band', 'Life Orb', 'Focus Sash'], ability: 'Clear Body', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Dragon Darts', 'Phantom Force', 'U-turn', 'Protect'] },
  { tier: 'A', species: 'Regieleki', items: ['Focus Sash', 'Magnet', 'Choice Specs'], ability: 'Transistor', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Thunderbolt', 'Electroweb', 'Volt Switch', 'Protect'] },
  { tier: 'A', species: 'Dragonite', items: ['Choice Band', 'Loaded Dice', 'Weakness Policy'], ability: 'Multiscale', nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Extreme Speed', 'Scale Shot', 'Stomping Tantrum', 'Protect'] },
  { tier: 'A', species: 'Ninetales-Alola', items: ['Light Clay', 'Focus Sash', 'Icy Rock'], ability: 'Snow Warning', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Aurora Veil', 'Blizzard', 'Icy Wind', 'Protect'] },
  { tier: 'A', species: 'Grimmsnarl', items: ['Light Clay', 'Eject Button', 'Sitrus Berry'], ability: 'Prankster', nature: 'Careful', evs: { hp: 252, def: 4, spd: 252 }, moves: ['Reflect', 'Light Screen', 'Spirit Break', 'Parting Shot'] },
  { tier: 'A', species: 'Sinistcha', items: ['Sitrus Berry', 'Rocky Helmet', 'Safety Goggles'], ability: 'Hospitality', nature: 'Bold', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Matcha Gotcha', 'Shadow Ball', 'Rage Powder', 'Trick Room'] },
  { tier: 'A', species: 'Volcarona', items: ['Sitrus Berry', 'Leftovers', 'Heavy-Duty Boots'], ability: 'Flame Body', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Heat Wave', 'Giga Drain', 'Quiver Dance', 'Protect'] },
  { tier: 'A', species: 'Primarina', items: ['Throat Spray', 'Life Orb', 'Mystic Water'], ability: 'Liquid Voice', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Hyper Voice', 'Moonblast', 'Energy Ball', 'Protect'] },
  { tier: 'A', species: 'Cresselia', items: ['Safety Goggles', 'Mental Herb', 'Rocky Helmet'], ability: 'Levitate', nature: 'Calm', evs: { hp: 252, def: 124, spd: 132 }, moves: ['Trick Room', 'Lunar Blessing', 'Icy Wind', 'Moonblast'] },
  { tier: 'A', species: 'Porygon2', items: ['Eviolite'], ability: 'Download', nature: 'Quiet', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Tera Blast', 'Ice Beam', 'Trick Room', 'Recover'] },
  { tier: 'A', species: 'Hatterene', items: ['Life Orb', 'Focus Sash', 'Twisted Spoon'], ability: 'Magic Bounce', nature: 'Quiet', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Expanding Force', 'Dazzling Gleam', 'Trick Room', 'Protect'] },
  { tier: 'A', species: 'Garganacl', items: ['Leftovers', 'Sitrus Berry', 'Heavy-Duty Boots'], ability: 'Purifying Salt', nature: 'Careful', evs: { hp: 252, def: 4, spd: 252 }, moves: ['Salt Cure', 'Recover', 'Wide Guard', 'Protect'] },
  { tier: 'A', species: 'Gliscor', items: ['Toxic Orb'], ability: 'Poison Heal', nature: 'Impish', evs: { hp: 244, def: 252, spe: 12 }, moves: ['Earthquake', 'Knock Off', 'Protect', 'Spikes'] },
  { tier: 'A', species: 'Zapdos', items: ['Rocky Helmet', 'Safety Goggles', 'Heavy-Duty Boots'], ability: 'Static', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Thunderbolt', 'Hurricane', 'Tailwind', 'Roost'] },
  { tier: 'A', species: 'Corviknight', items: ['Rocky Helmet', 'Leftovers', 'Sitrus Berry'], ability: 'Mirror Armor', nature: 'Impish', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Brave Bird', 'Body Press', 'Tailwind', 'Roost'] },
  { tier: 'A', species: 'Ceruledge', items: ['Focus Sash', 'Clear Amulet', 'Weakness Policy'], ability: 'Flash Fire', nature: 'Adamant', evs: { hp: 4, atk: 252, spe: 252 }, moves: ['Bitter Blade', 'Poltergeist', 'Shadow Sneak', 'Protect'] },
  { tier: 'A', species: 'Baxcalibur', items: ['Loaded Dice', 'Clear Amulet', 'Assault Vest'], ability: 'Thermal Exchange', nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Glaive Rush', 'Icicle Spear', 'Ice Shard', 'Protect'] },
  { tier: 'A', species: 'Landorus-Therian', items: ['Choice Scarf', 'Assault Vest', 'Rocky Helmet'], ability: 'Intimidate', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Stomping Tantrum', 'Rock Slide', 'U-turn', 'Protect'] },
  { tier: 'A', species: 'Entei', items: ['Choice Band', 'Assault Vest', 'Clear Amulet'], ability: 'Inner Focus', nature: 'Adamant', evs: { hp: 4, atk: 252, spe: 252 }, moves: ['Sacred Fire', 'Extreme Speed', 'Stomping Tantrum', 'Crunch'] },
  { tier: 'A', species: 'Milotic', items: ['Maranga Berry', 'Sitrus Berry', 'Leftovers'], ability: 'Competitive', nature: 'Calm', evs: { hp: 252, def: 132, spd: 124 }, moves: ['Muddy Water', 'Icy Wind', 'Recover', 'Protect'] },
  { tier: 'A', species: 'Rotom-Wash', items: ['Sitrus Berry', 'Leftovers', 'Safety Goggles'], ability: 'Levitate', nature: 'Modest', evs: { hp: 252, spa: 156, spd: 100 }, moves: ['Hydro Pump', 'Thunderbolt', 'Will-O-Wisp', 'Protect'] },

  // ── NON-MEGA TIER B (Cool & Diverse Variety Picks) ──
  { tier: 'B', species: 'Terrakion', items: ['Life Orb', 'Clear Amulet', 'Focus Sash'], ability: 'Justified', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Close Combat', 'Rock Slide', 'Quick Attack', 'Protect'] },
  { tier: 'B', species: 'Cobalion', items: ['Rocky Helmet', 'Leftovers', 'Focus Sash'], ability: 'Justified', nature: 'Jolly', evs: { hp: 252, def: 4, spe: 252 }, moves: ['Body Press', 'Iron Head', 'Volt Switch', 'Stealth Rock'] },
  { tier: 'B', species: 'Porygon-Z', items: ['Choice Scarf', 'Choice Specs', 'Life Orb'], ability: 'Adaptability', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Tri Attack', 'Shadow Ball', 'Ice Beam', 'Trick'] },
  { tier: 'B', species: 'Flamigo', items: ['White Herb', 'Choice Scarf', 'Focus Sash'], ability: 'Scrappy', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Close Combat', 'Brave Bird', 'U-turn', 'Protect'] },
  { tier: 'B', species: 'Hydreigon', items: ['Life Orb', 'Choice Specs', 'Scope Lens'], ability: 'Levitate', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Draco Meteor', 'Dark Pulse', 'Heat Wave', 'Protect'] },
  { tier: 'B', species: 'Aegislash', items: ['Leftovers', 'Weakness Policy', 'Focus Sash'], ability: 'Stance Change', nature: 'Quiet', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Shadow Ball', 'Flash Cannon', 'Wide Guard', "King's Shield"] },
  { tier: 'B', species: 'Politoed', items: ['Damp Rock', 'Sitrus Berry', 'Eject Button'], ability: 'Drizzle', nature: 'Calm', evs: { hp: 252, def: 4, spd: 252 }, moves: ['Weather Ball', 'Icy Wind', 'Helping Hand', 'Protect'] },
  { tier: 'B', species: 'Tatsugiri', items: ['Focus Sash', 'Choice Scarf', 'Life Orb'], ability: 'Commander', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Muddy Water', 'Draco Meteor', 'Icy Wind', 'Protect'] },
  { tier: 'B', species: 'Moltres', items: ['Safety Goggles', 'Heavy-Duty Boots', 'Sitrus Berry'], ability: 'Flame Body', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Heat Wave', 'Hurricane', 'Tailwind', 'Protect'] },
  { tier: 'B', species: 'Suicune', items: ['Sitrus Berry', 'Leftovers', 'Safety Goggles'], ability: 'Inner Focus', nature: 'Bold', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Scald', 'Icy Wind', 'Tailwind', 'Snarl'] },
  { tier: 'B', species: 'Gouging Fire', items: ['Clear Amulet', 'Booster Energy', 'Sitrus Berry'], ability: 'Protosynthesis', nature: 'Jolly', evs: { hp: 4, atk: 252, spe: 252 }, moves: ['Heat Crash', 'Breaking Swipe', 'Howl', 'Burning Bulwark'] },
  { tier: 'B', species: 'Iron Crown', items: ['Booster Energy', 'Choice Specs', 'Life Orb'], ability: 'Quark Drive', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Tachyon Cutter', 'Expanding Force', 'Volt Switch', 'Protect'] },
  { tier: 'B', species: 'Ogerpon-Cornerstone', items: ['Cornerstone Mask'], ability: 'Sturdy', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Ivy Cudgel', 'Power Whip', 'Follow Me', 'Spiky Shield'] },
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

const TIER_WEIGHTS = { S: 3.0, A: 1.8, B: 1.0 };

function weightedShuffle(arr) {
  return arr
    .map((entry) => {
      const w = TIER_WEIGHTS[entry.tier] || 1.0;
      // Efraimidis-Spirakis weighted random key (higher weight rises earlier while keeping variety)
      const u = Math.max(1e-9, Math.random());
      return { entry, key: Math.pow(u, 1 / w) };
    })
    .sort((a, b) => b.key - a.key)
    .map((x) => x.entry);
}

/**
 * Builds a legal 6-Pokémon Champions Reg M-D team (Level 50, Species Clause, Item Clause = 1)
 * from the expanded ~112-set meta pool with 2 Mega-capable Pokémon and 4 staples.
 * Uses tier-weighted selection (S > A > B), baseSpecies deduplication, and fallback item lists.
 */
export function buildChampionsTeam() {
  ensureChampionsFormats();
  const megas = weightedShuffle(CHAMPIONS_REG_MD_POOL.filter((s) => s.mega));
  const regulars = weightedShuffle(CHAMPIONS_REG_MD_POOL.filter((s) => !s.mega));

  const chosen = [];
  const usedBaseSpecies = new Set();
  const usedItems = new Set();

  const tryAdd = (entry) => {
    const sp = Dex.species.get(entry.species);
    const baseId = toID(sp.exists ? sp.baseSpecies : entry.species);
    if (usedBaseSpecies.has(baseId)) return false;

    const itemCandidates = Array.isArray(entry.items) && entry.items.length
      ? entry.items
      : [entry.item];
    const pickedItem = itemCandidates.find((it) => it && !usedItems.has(toID(it)));
    if (!pickedItem) return false;

    usedBaseSpecies.add(baseId);
    usedItems.add(toID(pickedItem));
    chosen.push({
      name: '',
      species: entry.species,
      item: pickedItem,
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
