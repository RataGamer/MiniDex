import { Dex, Teams, toID } from '@pkmn/sim';

export const CHAMPIONS_VGC_ID = 'gen9championsregmdvgc';
export const CHAMPIONS_REG_MD_ID = 'gen9championsregmd';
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

export const CHAMPIONS_REG_MD_POOL = [

  {
    tier: 'S', mega: true, species: 'Floette-Eternal', item: 'Floettite', ability: 'Flower Veil', nature: 'Timid',
    evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Light of Ruin', 'Moonblast', 'Calm Mind', 'Protect'],
    flexMoves: ['Energy Ball', 'Psychic', 'Dazzling Gleam', 'Wish'],
    variants: [
      { nature: 'Bold', evs: { hp: 252, def: 140, spa: 116 }, moves: ['Moonblast', 'Calm Mind', 'Wish', 'Protect'] },
      { nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Light of Ruin', 'Moonblast', 'Psychic', 'Protect'] },
    ],
  },
  {
    tier: 'S', mega: true, species: 'Heatran', item: 'Heatranite', ability: 'Flash Fire', nature: 'Modest',
    evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Heat Wave', 'Earth Power', 'Flash Cannon', 'Protect'],
    flexMoves: ['Magma Storm', 'Substitute', 'Will-O-Wisp'],
    variants: [
      { nature: 'Modest', evs: { hp: 212, def: 44, spa: 44, spd: 28, spe: 180 }, moves: ['Heat Wave', 'Earth Power', 'Flash Cannon', 'Protect'] },
      { nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Magma Storm', 'Earth Power', 'Flash Cannon', 'Protect'] },
      { nature: 'Calm', evs: { hp: 252, spa: 4, spd: 252 }, moves: ['Magma Storm', 'Earth Power', 'Will-O-Wisp', 'Protect'] },
    ],
    singlesMoves: ['Magma Storm', 'Earth Power', 'Flash Cannon', 'Will-O-Wisp'],
  },
  {
    tier: 'S', mega: true, species: 'Salamence', item: 'Salamencite', ability: 'Intimidate', nature: 'Jolly',
    evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Double-Edge', 'Dragon Dance', 'Earthquake', 'Protect'],
    flexMoves: ['Roost', 'Tailwind', 'Heat Wave', 'Draco Meteor'],
    variants: [
      { nature: 'Timid', evs: { hp: 4, spa: 252, spe: 252 }, moves: ['Hyper Voice', 'Draco Meteor', 'Tailwind', 'Protect'] },
      { nature: 'Naive', evs: { atk: 20, spa: 236, spe: 252 }, moves: ['Double-Edge', 'Hyper Voice', 'Flamethrower', 'Protect'] },
      { nature: 'Adamant', evs: { hp: 100, atk: 252, spe: 156 }, moves: ['Double-Edge', 'Dragon Dance', 'Roost', 'Earthquake'] },
    ],
  },
  {
    tier: 'S', mega: true, species: 'Metagross', item: 'Metagrossite', ability: 'Clear Body', nature: 'Jolly',
    evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Meteor Mash', 'Psychic Fangs', 'Stomping Tantrum', 'Protect'],
    flexMoves: ['Bullet Punch', 'Ice Punch', 'Heavy Slam', 'Knock Off'],
    variants: [
      { nature: 'Adamant', evs: { hp: 164, atk: 252, spe: 92 }, moves: ['Heavy Slam', 'Psychic Fangs', 'Bullet Punch', 'Protect'] },
      { nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Meteor Mash', 'Ice Punch', 'Earthquake', 'Protect'] },
    ],
  },
  {
    tier: 'S', mega: true, species: 'Mawile', item: 'Mawilite', ability: 'Intimidate', nature: 'Adamant',
    evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Play Rough', 'Sucker Punch', 'Iron Head', 'Protect'],
    flexMoves: ['Swords Dance', 'Knock Off', 'Rock Slide', 'Fire Fang'],
    variants: [
      { nature: 'Brave', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Play Rough', 'Iron Head', 'Sucker Punch', 'Protect'] },
      { nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Play Rough', 'Sucker Punch', 'Swords Dance', 'Protect'] },
    ],
  },
  {
    tier: 'S', mega: true, species: 'Garchomp', item: 'Garchompite Z', ability: 'Rough Skin', nature: 'Timid',
    evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Draco Meteor', 'Earth Power', 'Flamethrower', 'Protect'],
    flexMoves: ['Dragon Pulse', 'Fire Blast', 'Scorching Sands'],
    variants: [
      { nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Draco Meteor', 'Earth Power', 'Flamethrower', 'Protect'] },
      { nature: 'Modest', evs: { hp: 4, spa: 252, spe: 252 }, moves: ['Dragon Pulse', 'Earth Power', 'Fire Blast', 'Protect'] },
    ],
    singlesMoves: ['Draco Meteor', 'Earth Power', 'Fire Blast', 'Stealth Rock'],
  },
  {
    tier: 'S', mega: true, species: 'Charizard', item: 'Charizardite Y', ability: 'Blaze', nature: 'Timid',
    evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Heat Wave', 'Solar Beam', 'Scorching Sands', 'Protect'],
    flexMoves: ['Overheat', 'Flamethrower', 'Weather Ball', 'Air Slash'],
    variants: [
      { nature: 'Modest', evs: { hp: 164, def: 4, spa: 252, spd: 4, spe: 84 }, moves: ['Heat Wave', 'Overheat', 'Solar Beam', 'Protect'] },
      { nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Flamethrower', 'Solar Beam', 'Scorching Sands', 'Roost'] },
    ],
    singlesMoves: ['Flamethrower', 'Solar Beam', 'Scorching Sands', 'Roost'],
  },
  {
    tier: 'S', mega: true, species: 'Kangaskhan', item: 'Kangaskhanite', ability: 'Scrappy', nature: 'Jolly',
    evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Body Slam', 'Sucker Punch', 'Power-Up Punch'],
    flexMoves: ['Return', 'Double-Edge', 'Low Kick', 'Protect'],
    variants: [
      { nature: 'Adamant', evs: { hp: 212, atk: 252, spe: 44 }, moves: ['Fake Out', 'Double-Edge', 'Sucker Punch', 'Low Kick'] },
      { nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Return', 'Power-Up Punch', 'Protect'] },
    ],
  },
  {
    tier: 'S', mega: true, species: 'Dragonite', item: 'Dragoninite', ability: 'Multiscale', nature: 'Adamant',
    evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Extreme Speed', 'Dragon Dance', 'Earthquake', 'Protect'],
    flexMoves: ['Scale Shot', 'Stomping Tantrum', 'Fire Punch', 'Ice Spinner'],
    variants: [
      { nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Draco Meteor', 'Hurricane', 'Heat Wave', 'Protect'] },
      { nature: 'Adamant', evs: { hp: 100, atk: 252, spe: 156 }, moves: ['Extreme Speed', 'Scale Shot', 'Low Kick', 'Protect'] },
    ],
  },
  {
    tier: 'S', mega: true, species: 'Lucario', item: 'Lucarionite Z', ability: 'Inner Focus', nature: 'Timid',
    evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Aura Sphere', 'Flash Cannon', 'Vacuum Wave', 'Protect'],
    flexMoves: ['Nasty Plot', 'Shadow Ball', 'Focus Blast'],
    variants: [
      { nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Aura Sphere', 'Flash Cannon', 'Nasty Plot', 'Protect'] },
      { nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Aura Sphere', 'Flash Cannon', 'Vacuum Wave', 'Shadow Ball'] },
    ],
    singlesMoves: ['Aura Sphere', 'Flash Cannon', 'Nasty Plot', 'Vacuum Wave'],
  },
  {
    tier: 'S', mega: true, species: 'Tatsugiri', item: 'Tatsugirinite', ability: 'Commander', nature: 'Timid',
    evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Draco Meteor', 'Muddy Water', 'Icy Wind', 'Protect'],
    flexMoves: ['Hydro Pump', 'Helping Hand', 'Dragon Pulse', 'Taunt'],
    singlesMoves: ['Draco Meteor', 'Hydro Pump', 'Nasty Plot', 'Rapid Spin'],
  },
  {
    tier: 'S', mega: true, species: 'Baxcalibur', item: 'Baxcalibrite', ability: 'Thermal Exchange', nature: 'Jolly',
    evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Glaive Rush', 'Icicle Spear', 'Earthquake', 'Protect'],
    flexMoves: ['Ice Shard', 'Dragon Dance', 'Scale Shot', 'Protect'],
    variants: [
      { nature: 'Adamant', evs: { hp: 84, atk: 252, spe: 172 }, moves: ['Glaive Rush', 'Icicle Crash', 'Ice Shard', 'Protect'] },
      { nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Scale Shot', 'Icicle Spear', 'Dragon Dance', 'Earthquake'] },
    ],
  },
  {
    tier: 'S', mega: true, species: 'Latios', item: 'Latiosite', ability: 'Levitate', nature: 'Timid',
    evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Luster Purge', 'Draco Meteor', 'Aura Sphere', 'Protect'],
    flexMoves: ['Recover', 'Ice Beam', 'Tailwind', 'Calm Mind'],
    singlesMoves: ['Luster Purge', 'Draco Meteor', 'Aura Sphere', 'Recover'],
  },
  {
    tier: 'S', mega: true, species: 'Scizor', item: 'Scizorite', ability: 'Technician', nature: 'Adamant',
    evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Bullet Punch', 'U-turn', 'Close Combat', 'Swords Dance'],
    flexMoves: ['Knock Off', 'Roost', 'Protect', 'Dual Wingbeat'],
    variants: [
      { nature: 'Adamant', evs: { hp: 252, atk: 196, spd: 60 }, moves: ['Bullet Punch', 'U-turn', 'Knock Off', 'Protect'] },
      { nature: 'Impish', evs: { hp: 252, def: 164, spd: 92 }, moves: ['Bullet Punch', 'U-turn', 'Swords Dance', 'Roost'] },
    ],
  },
  {
    tier: 'S', mega: true, species: 'Gengar', item: 'Gengarite', ability: 'Cursed Body', nature: 'Timid',
    evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Shadow Ball', 'Sludge Bomb', 'Icy Wind', 'Protect'],
    flexMoves: ['Encore', 'Perish Song', 'Will-O-Wisp', 'Focus Blast'],
    variants: [
      { nature: 'Timid', evs: { hp: 252, spd: 4, spe: 252 }, moves: ['Shadow Ball', 'Perish Song', 'Encore', 'Protect'] },
      { nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Shadow Ball', 'Sludge Bomb', 'Nasty Plot', 'Focus Blast'] },
    ],
    singlesMoves: ['Shadow Ball', 'Sludge Bomb', 'Focus Blast', 'Nasty Plot'],
  },
  {
    tier: 'S', mega: true, species: 'Tyranitar', item: 'Tyranitarite', ability: 'Sand Stream', nature: 'Adamant',
    evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Rock Slide', 'Knock Off', 'Dragon Dance', 'Protect'],
    flexMoves: ['Low Kick', 'Ice Punch', 'Crunch', 'Stone Edge'],
    variants: [
      { nature: 'Adamant', evs: { hp: 204, atk: 252, spe: 52 }, moves: ['Rock Slide', 'Knock Off', 'Low Kick', 'Protect'] },
      { nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Stone Edge', 'Knock Off', 'Dragon Dance', 'Ice Punch'] },
    ],
  },

  { tier: 'A', mega: true, species: 'Greninja', item: 'Greninjite', ability: 'Protean', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Hydro Pump', 'Dark Pulse', 'Ice Beam', 'Protect'], flexMoves: ['U-turn', 'Sludge Wave', 'Icy Wind', 'Water Shuriken'] },
  { tier: 'A', mega: true, species: 'Absol', item: 'Absolite Z', ability: 'Justified', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Night Slash', 'Shadow Claw', 'Psycho Cut', 'Protect'], flexMoves: ['Sucker Punch', 'X-Scissor', 'Swords Dance'] },
  { tier: 'A', mega: true, species: 'Froslass', item: 'Froslassite', ability: 'Cursed Body', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Blizzard', 'Shadow Ball', 'Aurora Veil', 'Protect'], flexMoves: ['Icy Wind', 'Taunt', 'Will-O-Wisp'] },
  { tier: 'A', mega: true, species: 'Charizard', item: 'Charizardite X', ability: 'Blaze', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Flare Blitz', 'Dragon Claw', 'Dragon Dance', 'Protect'], flexMoves: ['Earthquake', 'Roost', 'Will-O-Wisp'] },
  { tier: 'A', mega: true, species: 'Garchomp', item: 'Garchompite', ability: 'Rough Skin', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Earthquake', 'Dragon Claw', 'Rock Slide', 'Protect'], flexMoves: ['Swords Dance', 'Scale Shot', 'Stomping Tantrum'] },
  { tier: 'A', mega: true, species: 'Gardevoir', item: 'Gardevoirite', ability: 'Trace', nature: 'Modest', evs: { hp: 4, spa: 252, spe: 252 }, moves: ['Hyper Voice', 'Psychic', 'Trick Room', 'Protect'], flexMoves: ['Expanding Force', 'Calm Mind', 'Mystical Fire', 'Psyshock'], singlesMoves: ['Hyper Voice', 'Psyshock', 'Mystical Fire', 'Calm Mind'] },
  { tier: 'A', mega: true, species: 'Gallade', item: 'Galladite', ability: 'Justified', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Sacred Sword', 'Psycho Cut', 'Night Slash', 'Protect'], flexMoves: ['Leaf Blade', 'Wide Guard', 'Swords Dance', 'Aqua Cutter'] },
  { tier: 'A', mega: true, species: 'Gyarados', item: 'Gyaradosite', ability: 'Intimidate', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Waterfall', 'Crunch', 'Dragon Dance', 'Protect'], flexMoves: ['Earthquake', 'Ice Fang', 'Taunt'] },
  { tier: 'A', mega: true, species: 'Blaziken', item: 'Blazikenite', ability: 'Speed Boost', nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Flare Blitz', 'Close Combat', 'Knock Off', 'Protect'], flexMoves: ['Swords Dance', 'Thunder Punch', 'Stone Edge'] },
  { tier: 'A', mega: true, species: 'Swampert', item: 'Swampertite', ability: 'Damp', nature: 'Adamant', evs: { hp: 4, atk: 252, spe: 252 }, moves: ['Waterfall', 'Earthquake', 'Ice Punch', 'Protect'], flexMoves: ['Flip Turn', 'Superpower', 'Stone Edge'] },
  { tier: 'A', mega: true, species: 'Venusaur', item: 'Venusaurite', ability: 'Chlorophyll', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Giga Drain', 'Sludge Bomb', 'Earth Power', 'Protect'], flexMoves: ['Sleep Powder', 'Leech Seed', 'Synthesis'] },
  { tier: 'A', mega: true, species: 'Blastoise', item: 'Blastoisinite', ability: 'Rain Dish', nature: 'Modest', evs: { hp: 4, spa: 252, spe: 252 }, moves: ['Water Spout', 'Aura Sphere', 'Ice Beam', 'Protect'], flexMoves: ['Dark Pulse', 'Fake Out', 'Hydro Pump'], singlesMoves: ['Hydro Pump', 'Aura Sphere', 'Ice Beam', 'Dark Pulse'] },
  { tier: 'A', mega: true, species: 'Latias', item: 'Latiasite', ability: 'Levitate', nature: 'Timid', evs: { hp: 252, def: 4, spe: 252 }, moves: ['Mist Ball', 'Calm Mind', 'Recover', 'Aura Sphere'], flexMoves: ['Draco Meteor', 'Tailwind', 'Protect'] },
  { tier: 'A', mega: true, species: 'Excadrill', item: 'Excadrite', ability: 'Mold Breaker', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Earthquake', 'Iron Head', 'Rock Slide', 'Protect'], flexMoves: ['Swords Dance', 'High Horsepower', 'Rapid Spin'] },
  { tier: 'A', mega: true, species: 'Clefable', item: 'Clefablite', ability: 'Magic Guard', nature: 'Bold', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Moonblast', 'Soft-Boiled', 'Calm Mind', 'Flamethrower'], flexMoves: ['Follow Me', 'Helping Hand', 'Icy Wind', 'Protect'] },
  { tier: 'A', mega: true, species: 'Chandelure', item: 'Chandelurite', ability: 'Flash Fire', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Heat Wave', 'Shadow Ball', 'Trick Room', 'Protect'], flexMoves: ['Energy Ball', 'Calm Mind', 'Flamethrower'], singlesMoves: ['Flamethrower', 'Shadow Ball', 'Energy Ball', 'Calm Mind'] },
  { tier: 'A', mega: true, species: 'Glimmora', item: 'Glimmoranite', ability: 'Toxic Debris', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Power Gem', 'Sludge Wave', 'Earth Power', 'Spiky Shield'], flexMoves: ['Meteor Beam', 'Mortal Spin', 'Energy Ball'] },
  { tier: 'A', mega: true, species: 'Raichu', item: 'Raichunite X', ability: 'Lightning Rod', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Volt Tackle', 'Knock Off', 'Protect'], flexMoves: ['Play Rough', 'Extreme Speed', 'Surf'] },
  { tier: 'A', mega: true, species: 'Raichu', item: 'Raichunite Y', ability: 'Lightning Rod', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Thunder', 'Focus Blast', 'Protect'], flexMoves: ['Nasty Plot', 'Encore', 'Volt Switch'] },
  { tier: 'A', mega: true, species: 'Scrafty', item: 'Scraftinite', ability: 'Intimidate', nature: 'Careful', evs: { hp: 252, atk: 4, spd: 252 }, moves: ['Fake Out', 'Drain Punch', 'Knock Off', 'Protect'], flexMoves: ['Ice Punch', 'Close Combat', 'Bulk Up'] },
  { tier: 'A', mega: true, species: 'Lopunny', item: 'Lopunnite', ability: 'Limber', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Close Combat', 'Return', 'Triple Axel'], flexMoves: ['U-turn', 'Protect', 'Encore'] },

  { tier: 'B', mega: true, species: 'Hawlucha', item: 'Hawluchanite', ability: 'Mold Breaker', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['High Jump Kick', 'Brave Bird', 'Stone Edge', 'Protect'], flexMoves: ['Close Combat', 'Taunt', 'Swords Dance'] },
  { tier: 'B', mega: true, species: 'Feraligatr', item: 'Feraligite', ability: 'Sheer Force', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Liquidation', 'Ice Punch', 'Dragon Dance', 'Protect'], flexMoves: ['Crunch', 'Aqua Jet', 'Earthquake'] },
  { tier: 'B', mega: true, species: 'Delphox', item: 'Delphoxite', ability: 'Blaze', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Heat Wave', 'Psychic', 'Calm Mind', 'Protect'], flexMoves: ['Psyshock', 'Flamethrower', 'Dazzling Gleam'] },
  { tier: 'B', mega: true, species: 'Chesnaught', item: 'Chesnaughtite', ability: 'Bulletproof', nature: 'Impish', evs: { hp: 252, atk: 4, def: 252 }, moves: ['Body Press', 'Wood Hammer', 'Leech Seed', 'Spiky Shield'], flexMoves: ['Drain Punch', 'Knock Off', 'Bulk Up'] },
  { tier: 'B', mega: true, species: 'Skarmory', item: 'Skarmorite', ability: 'Sturdy', nature: 'Impish', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Body Press', 'Brave Bird', 'Iron Defense', 'Roost'], flexMoves: ['Tailwind', 'Taunt', 'Protect'] },
  { tier: 'B', mega: true, species: 'Staraptor', item: 'Staraptite', ability: 'Intimidate', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Brave Bird', 'Close Combat', 'U-turn', 'Protect'], flexMoves: ['Double-Edge', 'Tailwind', 'Quick Attack'] },
  { tier: 'B', mega: true, species: 'Starmie', item: 'Starminite', ability: 'Natural Cure', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Surf', 'Psyshock', 'Ice Beam', 'Protect'], flexMoves: ['Hydro Pump', 'Thunderbolt', 'Rapid Spin'] },
  { tier: 'B', mega: true, species: 'Scolipede', item: 'Scolipite', ability: 'Speed Boost', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Megahorn', 'Poison Jab', 'Earthquake', 'Protect'], flexMoves: ['Swords Dance', 'Rock Slide', 'Throat Chop'] },
  { tier: 'B', mega: true, species: 'Golisopod', item: 'Golisopite', ability: 'Emergency Exit', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['First Impression', 'Liquidation', 'Close Combat', 'Protect'], flexMoves: ['Aqua Jet', 'Leech Life', 'Knock Off'] },
  { tier: 'B', mega: true, species: 'Drampa', item: 'Drampanite', ability: 'Berserk', nature: 'Quiet', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Hyper Voice', 'Draco Meteor', 'Flamethrower', 'Protect'], flexMoves: ['Thunderbolt', 'Energy Ball', 'Ice Beam'] },
  { tier: 'B', mega: true, species: 'Alakazam', item: 'Alakazite', ability: 'Magic Guard', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Psychic', 'Shadow Ball', 'Focus Blast', 'Protect'], flexMoves: ['Expanding Force', 'Nasty Plot', 'Encore'] },
  { tier: 'B', mega: true, species: 'Aerodactyl', item: 'Aerodactylite', ability: 'Pressure', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Rock Slide', 'Dual Wingbeat', 'Tailwind', 'Protect'], flexMoves: ['Earthquake', 'Ice Fang', 'Taunt'] },
  { tier: 'B', mega: true, species: 'Slowbro', item: 'Slowbronite', ability: 'Regenerator', nature: 'Bold', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Scald', 'Psyshock', 'Calm Mind', 'Slack Off'], flexMoves: ['Trick Room', 'Ice Beam', 'Flamethrower'] },
  { tier: 'B', mega: true, species: 'Sceptile', item: 'Sceptilite', ability: 'Overgrow', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Leaf Storm', 'Dragon Pulse', 'Focus Blast', 'Protect'], flexMoves: ['Energy Ball', 'Detect', 'Giga Drain'] },

  {
    tier: 'S', species: 'Rillaboom', items: ['Assault Vest', 'Miracle Seed', 'Choice Band'], ability: 'Grassy Surge', nature: 'Adamant',
    evs: { hp: 252, atk: 196, spd: 60 }, moves: ['Fake Out', 'Grassy Glide', 'Wood Hammer', 'U-turn'],
    flexMoves: ['High Horsepower', 'Knock Off', 'Protect'],
    variants: [
      { items: ['Assault Vest', 'Miracle Seed'], nature: 'Adamant', evs: { hp: 252, atk: 196, spd: 60 }, moves: ['Fake Out', 'Grassy Glide', 'Wood Hammer', 'U-turn'] },
      { items: ['Choice Band'], nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Grassy Glide', 'Wood Hammer', 'High Horsepower', 'U-turn'] },
      { items: ['Miracle Seed', 'Sitrus Berry'], nature: 'Adamant', evs: { hp: 252, atk: 116, def: 4, spd: 132, spe: 4 }, moves: ['Fake Out', 'Grassy Glide', 'High Horsepower', 'Protect'] },
    ],
  },
  {
    tier: 'S', species: 'Sneasler', items: ['Focus Sash', 'White Herb', 'Grassy Seed'], ability: 'Unburden', nature: 'Jolly',
    evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Dire Claw', 'Close Combat', 'Protect'],
    flexMoves: ['Throat Chop', 'Acrobatics', 'Feint', 'Coaching'],
    variants: [
      { items: ['Focus Sash'], nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Dire Claw', 'Close Combat', 'Protect'] },
      { items: ['Grassy Seed', 'Psychic Seed'], nature: 'Adamant', evs: { atk: 252, def: 4, spe: 252 }, moves: ['Dire Claw', 'Close Combat', 'Acrobatics', 'Protect'] },
      { items: ['White Herb'], nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Close Combat', 'Dire Claw', 'Throat Chop', 'Protect'] },
    ],
    singlesMoves: ['Close Combat', 'Dire Claw', 'Acrobatics', 'Throat Chop'],
  },
  {
    tier: 'S', species: 'Incineroar', items: ['Sitrus Berry', 'Safety Goggles', 'Assault Vest'], ability: 'Intimidate', nature: 'Careful',
    evs: { hp: 252, atk: 4, def: 92, spd: 156, spe: 4 }, moves: ['Fake Out', 'Flare Blitz', 'Knock Off', 'Parting Shot'],
    flexMoves: ['U-turn', 'Will-O-Wisp', 'Taunt', 'Helping Hand'],
    variants: [
      { items: ['Sitrus Berry', 'Safety Goggles'], nature: 'Careful', evs: { hp: 252, def: 108, spd: 148 }, moves: ['Fake Out', 'Flare Blitz', 'Knock Off', 'Parting Shot'] },
      { items: ['Assault Vest'], nature: 'Adamant', evs: { hp: 252, atk: 116, spd: 140 }, moves: ['Fake Out', 'Flare Blitz', 'Knock Off', 'U-turn'] },
      { items: ['Safety Goggles', 'Rocky Helmet'], nature: 'Impish', evs: { hp: 244, def: 188, spd: 76 }, moves: ['Fake Out', 'Flare Blitz', 'Will-O-Wisp', 'Parting Shot'] },
    ],
  },
  {
    tier: 'S', species: 'Kingambit', items: ['Black Glasses', 'Assault Vest', 'Life Orb'], ability: 'Defiant', nature: 'Adamant',
    evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Kowtow Cleave', 'Sucker Punch', 'Iron Head', 'Protect'],
    flexMoves: ['Swords Dance', 'Low Kick', 'Brick Break'],
    variants: [
      { items: ['Black Glasses', 'Life Orb'], nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Kowtow Cleave', 'Sucker Punch', 'Iron Head', 'Protect'] },
      { items: ['Assault Vest'], nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Kowtow Cleave', 'Sucker Punch', 'Iron Head', 'Low Kick'] },
      { items: ['Black Glasses'], ability: 'Supreme Overlord', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Kowtow Cleave', 'Sucker Punch', 'Iron Head', 'Swords Dance'] },
    ],
    singlesMoves: ['Kowtow Cleave', 'Sucker Punch', 'Iron Head', 'Swords Dance'],
  },
  {
    tier: 'S', species: 'Basculegion', items: ['Choice Scarf', 'Life Orb', 'Mystic Water'], ability: 'Adaptability', nature: 'Jolly',
    evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Wave Crash', 'Last Respects', 'Aqua Jet', 'Flip Turn'],
    flexMoves: ['Protect', 'Head Smash', 'Crunch'],
    variants: [
      { items: ['Choice Scarf', 'Choice Band'], nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Wave Crash', 'Last Respects', 'Aqua Jet', 'Flip Turn'] },
      { items: ['Life Orb', 'Mystic Water'], ability: 'Swift Swim', nature: 'Adamant', evs: { hp: 4, atk: 252, spe: 252 }, moves: ['Wave Crash', 'Last Respects', 'Aqua Jet', 'Protect'] },
    ],
  },
  {
    tier: 'S', species: 'Heatran', items: ['Leftovers', 'Life Orb', 'Air Balloon', 'Shuca Berry'], ability: 'Flash Fire', nature: 'Modest',
    evs: { hp: 212, def: 44, spa: 44, spd: 28, spe: 180 }, moves: ['Heat Wave', 'Earth Power', 'Flash Cannon', 'Protect'],
    flexMoves: ['Magma Storm', 'Substitute', 'Will-O-Wisp'],
    variants: [
      { items: ['Leftovers', 'Shuca Berry'], nature: 'Modest', evs: { hp: 212, def: 44, spa: 44, spd: 28, spe: 180 }, moves: ['Heat Wave', 'Earth Power', 'Flash Cannon', 'Protect'] },
      { items: ['Life Orb', 'Air Balloon'], nature: 'Modest', evs: { hp: 4, spa: 252, spe: 252 }, moves: ['Magma Storm', 'Earth Power', 'Flash Cannon', 'Protect'] },
    ],
    singlesMoves: ['Magma Storm', 'Earth Power', 'Flash Cannon', 'Will-O-Wisp'],
  },
  {
    tier: 'S', species: 'Regidrago', items: ['Dragon Fang', 'Choice Scarf', 'Choice Specs'], ability: "Dragon's Maw", nature: 'Modest',
    evs: { hp: 4, spa: 252, spe: 252 }, moves: ['Dragon Energy', 'Draco Meteor', 'Earth Power', 'Protect'],
    flexMoves: ['Dragon Pulse', 'Ancient Power'],
    variants: [
      { items: ['Dragon Fang'], nature: 'Modest', evs: { hp: 4, spa: 252, spe: 252 }, moves: ['Dragon Energy', 'Draco Meteor', 'Earth Power', 'Protect'] },
      { items: ['Choice Scarf'], nature: 'Timid', evs: { hp: 4, spa: 252, spe: 252 }, moves: ['Dragon Energy', 'Draco Meteor', 'Earth Power', 'Dragon Pulse'] },
    ],
  },
  {
    tier: 'S', species: 'Whimsicott', items: ['Focus Sash', 'Covert Cloak', 'Mental Herb'], ability: 'Prankster', nature: 'Timid',
    evs: { hp: 252, spd: 4, spe: 252 }, moves: ['Tailwind', 'Moonblast', 'Encore', 'Protect'],
    flexMoves: ['Light Screen', 'Taunt', 'Helping Hand', 'Sunny Day'],
    variants: [
      { items: ['Focus Sash', 'Covert Cloak'], nature: 'Timid', evs: { hp: 252, spd: 4, spe: 252 }, moves: ['Tailwind', 'Moonblast', 'Encore', 'Protect'] },
      { items: ['Covert Cloak', 'Mental Herb'], nature: 'Timid', evs: { hp: 252, def: 4, spe: 252 }, moves: ['Tailwind', 'Moonblast', 'Light Screen', 'Taunt'] },
    ],
    singlesMoves: ['Moonblast', 'Encore', 'Leech Seed', 'Substitute'],
  },
  {
    tier: 'S', species: 'Indeedee-F', items: ['Psychic Seed', 'Rocky Helmet', 'Safety Goggles'], ability: 'Psychic Surge', nature: 'Bold',
    evs: { hp: 252, def: 252, spd: 4 }, moves: ['Follow Me', 'Helping Hand', 'Psychic', 'Trick Room'],
    flexMoves: ['Heal Pulse', 'Dazzling Gleam', 'Protect'],
    singlesMoves: ['Psychic', 'Dazzling Gleam', 'Calm Mind', 'Healing Wish'],
  },
  {
    tier: 'S', species: 'Amoonguss', items: ['Rocky Helmet', 'Sitrus Berry', 'Mental Herb'], ability: 'Regenerator', nature: 'Calm',
    evs: { hp: 252, def: 156, spd: 100 }, moves: ['Spore', 'Rage Powder', 'Pollen Puff', 'Protect'],
    flexMoves: ['Sludge Bomb', 'Clear Smog', 'Leaf Storm'],
    singlesMoves: ['Spore', 'Giga Drain', 'Sludge Bomb', 'Clear Smog'],
  },
  {
    tier: 'S', species: 'Flutter Mane', items: ['Booster Energy', 'Choice Specs', 'Focus Sash'], ability: 'Protosynthesis', nature: 'Timid',
    evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Moonblast', 'Dazzling Gleam', 'Shadow Ball', 'Icy Wind'],
    flexMoves: ['Protect', 'Psyshock', 'Mystical Fire', 'Trick Room'],
    variants: [
      { items: ['Choice Specs'], nature: 'Timid', evs: { hp: 4, spa: 252, spe: 252 }, moves: ['Moonblast', 'Dazzling Gleam', 'Shadow Ball', 'Psyshock'] },
      { items: ['Booster Energy', 'Focus Sash'], nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Moonblast', 'Shadow Ball', 'Icy Wind', 'Protect'] },
    ],
    singlesMoves: ['Moonblast', 'Shadow Ball', 'Psyshock', 'Mystical Fire'],
  },
  {
    tier: 'S', species: 'Gholdengo', items: ['Choice Specs', 'Life Orb', 'Leftovers', 'Air Balloon'], ability: 'Good as Gold', nature: 'Timid',
    evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Make It Rain', 'Shadow Ball', 'Nasty Plot', 'Protect'],
    flexMoves: ['Recover', 'Trick', 'Thunderbolt', 'Focus Blast'],
    variants: [
      { items: ['Leftovers', 'Life Orb'], nature: 'Modest', evs: { hp: 252, def: 4, spa: 132, spd: 4, spe: 116 }, moves: ['Make It Rain', 'Shadow Ball', 'Nasty Plot', 'Protect'] },
      { items: ['Choice Specs'], nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Make It Rain', 'Shadow Ball', 'Thunderbolt', 'Trick'] },
    ],
    singlesMoves: ['Make It Rain', 'Shadow Ball', 'Nasty Plot', 'Recover'],
  },
  {
    tier: 'S', species: 'Archaludon', items: ['Assault Vest', 'Power Herb', 'Leftovers'], ability: 'Stamina', nature: 'Modest',
    evs: { hp: 252, spa: 156, spd: 100 }, moves: ['Electro Shot', 'Flash Cannon', 'Draco Meteor', 'Body Press'],
    flexMoves: ['Snarl', 'Dragon Pulse', 'Protect'],
    variants: [
      { items: ['Assault Vest'], nature: 'Modest', evs: { hp: 252, spa: 156, spd: 100 }, moves: ['Electro Shot', 'Flash Cannon', 'Draco Meteor', 'Body Press'] },
      { items: ['Power Herb'], ability: 'Sturdy', nature: 'Timid', evs: { hp: 4, spa: 252, spe: 252 }, moves: ['Electro Shot', 'Flash Cannon', 'Draco Meteor', 'Protect'] },
    ],
  },
  {
    tier: 'S', species: 'Dondozo', items: ['Leftovers', 'Sitrus Berry', 'Heavy-Duty Boots'], ability: 'Unaware', nature: 'Adamant',
    evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Wave Crash', 'Order Up', 'Earthquake', 'Protect'],
    flexMoves: ['Body Press', 'Yawn', 'Heavy Slam'],
    variants: [
      { items: ['Leftovers'], nature: 'Adamant', evs: { hp: 4, atk: 252, def: 4, spd: 100, spe: 148 }, moves: ['Wave Crash', 'Order Up', 'Earthquake', 'Protect'] },
      { items: ['Leftovers', 'Sitrus Berry'], nature: 'Impish', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Wave Crash', 'Curse', 'Rest', 'Sleep Talk'] },
    ],
    singlesMoves: ['Wave Crash', 'Curse', 'Rest', 'Sleep Talk'],
  },
  {
    tier: 'S', species: 'Urshifu-Rapid-Strike', items: ['Mystic Water', 'Choice Scarf', 'Focus Sash'], ability: 'Unseen Fist', nature: 'Jolly',
    evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Surging Strikes', 'Close Combat', 'Aqua Jet', 'Protect'],
    flexMoves: ['U-turn', 'Ice Spinner', 'Taunt'],
    variants: [
      { items: ['Mystic Water', 'Focus Sash'], nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Surging Strikes', 'Close Combat', 'Aqua Jet', 'Protect'] },
      { items: ['Choice Scarf'], nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Surging Strikes', 'Close Combat', 'Aqua Jet', 'U-turn'] },
    ],
  },
  {
    tier: 'S', species: 'Urshifu', items: ['Focus Sash', 'Choice Band', 'Black Glasses'], ability: 'Unseen Fist', nature: 'Jolly',
    evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Wicked Blow', 'Close Combat', 'Sucker Punch', 'Protect'],
    flexMoves: ['U-turn', 'Iron Head', 'Poison Jab'],
    variants: [
      { items: ['Focus Sash', 'Black Glasses'], nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Wicked Blow', 'Close Combat', 'Sucker Punch', 'Protect'] },
      { items: ['Choice Band'], nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Wicked Blow', 'Close Combat', 'Sucker Punch', 'U-turn'] },
    ],
  },
  {
    tier: 'S', species: 'Landorus', items: ['Life Orb', 'Choice Scarf', 'Soft Sand'], ability: 'Sheer Force', nature: 'Timid',
    evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Earth Power', 'Sludge Bomb', 'Sandsear Storm', 'Protect'],
    flexMoves: ['Substitute', 'Psychic', 'U-turn'],
    singlesMoves: ['Earth Power', 'Sludge Bomb', 'Psychic', 'Substitute'],
  },
  {
    tier: 'S', species: 'Tornadus', items: ['Covert Cloak', 'Mental Herb', 'Focus Sash'], ability: 'Prankster', nature: 'Timid',
    evs: { hp: 252, spd: 4, spe: 252 }, moves: ['Tailwind', 'Bleakwind Storm', 'Taunt', 'Protect'],
    flexMoves: ['Rain Dance', 'Sunny Day', 'Icy Wind'],
    singlesMoves: ['Bleakwind Storm', 'Heat Wave', 'Taunt', 'U-turn'],
  },
  { tier: 'S', species: 'Ogerpon-Wellspring', items: ['Wellspring Mask'], ability: 'Water Absorb', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Ivy Cudgel', 'Horn Leech', 'Follow Me', 'Spiky Shield'], flexMoves: ['Wood Hammer', 'Swords Dance', 'Knock Off'], singlesMoves: ['Ivy Cudgel', 'Horn Leech', 'Swords Dance', 'Knock Off'] },
  { tier: 'S', species: 'Ogerpon-Hearthflame', items: ['Hearthflame Mask'], ability: 'Mold Breaker', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Ivy Cudgel', 'Wood Hammer', 'Follow Me', 'Spiky Shield'], flexMoves: ['Horn Leech', 'Swords Dance', 'Stomping Tantrum'], singlesMoves: ['Ivy Cudgel', 'Wood Hammer', 'Swords Dance', 'Stomping Tantrum'] },
  { tier: 'S', species: 'Chien-Pao', items: ['Focus Sash', 'Life Orb', 'Icicle Plate'], ability: 'Sword of Ruin', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Icicle Crash', 'Sucker Punch', 'Sacred Sword', 'Protect'], flexMoves: ['Ice Spinner', 'Crunch', 'Swords Dance'] },
  { tier: 'S', species: 'Chi-Yu', items: ['Choice Scarf', 'Choice Specs', 'Life Orb'], ability: 'Beads of Ruin', nature: 'Modest', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Heat Wave', 'Dark Pulse', 'Overheat', 'Snarl'], flexMoves: ['Flamethrower', 'Psychic', 'Protect'] },
  {
    tier: 'S', species: 'Raging Bolt', items: ['Booster Energy', 'Assault Vest', 'Magnet'], ability: 'Protosynthesis', nature: 'Modest',
    evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Thunderclap', 'Draco Meteor', 'Thunderbolt', 'Calm Mind'],
    flexMoves: ['Protect', 'Dragon Pulse', 'Snarl'],
    variants: [
      { items: ['Assault Vest'], nature: 'Modest', evs: { hp: 252, def: 4, spa: 252 }, moves: ['Thunderclap', 'Draco Meteor', 'Thunderbolt', 'Snarl'] },
      { items: ['Booster Energy', 'Leftovers'], nature: 'Modest', evs: { hp: 188, def: 68, spa: 252 }, moves: ['Thunderclap', 'Dragon Pulse', 'Calm Mind', 'Protect'] },
    ],
  },
  { tier: 'S', species: 'Iron Hands', items: ['Assault Vest', 'Booster Energy', 'Sitrus Berry'], ability: 'Quark Drive', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Fake Out', 'Drain Punch', 'Wild Charge', 'Heavy Slam'], flexMoves: ['Low Kick', 'Volt Switch', 'Ice Punch'] },
  { tier: 'S', species: 'Ursaluna-Bloodmoon', items: ['Life Orb', 'Assault Vest', 'Silk Scarf'], ability: "Mind's Eye", nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Blood Moon', 'Earth Power', 'Hyper Voice', 'Protect'], flexMoves: ['Vacuum Wave', 'Moonlight', 'Calm Mind'] },

  { tier: 'A', species: 'Pelipper', items: ['Focus Sash', 'Damp Rock', 'Life Orb'], ability: 'Drizzle', nature: 'Modest', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Hurricane', 'Weather Ball', 'Tailwind', 'Protect'], flexMoves: ['Wide Guard', 'U-turn', 'Ice Beam'], singlesMoves: ['Hurricane', 'Weather Ball', 'Ice Beam', 'U-turn'] },
  { tier: 'A', species: 'Torkoal', items: ['Charcoal', 'Eject Pack', 'Heat Rock'], ability: 'Drought', nature: 'Quiet', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Eruption', 'Heat Wave', 'Earth Power', 'Protect'], flexMoves: ['Overheat', 'Solar Beam', 'Yawn'], singlesMoves: ['Lava Plume', 'Earth Power', 'Rapid Spin', 'Stealth Rock'] },
  { tier: 'A', species: 'Armarouge', items: ['Focus Sash', 'Life Orb', 'Twisted Spoon'], ability: 'Flash Fire', nature: 'Modest', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Expanding Force', 'Armor Cannon', 'Wide Guard', 'Protect'], flexMoves: ['Trick Room', 'Heat Wave', 'Aura Sphere'], singlesMoves: ['Armor Cannon', 'Psyshock', 'Aura Sphere', 'Energy Ball'] },
  { tier: 'A', species: 'Walking Wake', items: ['Life Orb', 'Choice Specs', 'Booster Energy'], ability: 'Protosynthesis', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Hydro Steam', 'Draco Meteor', 'Flamethrower', 'Protect'], flexMoves: ['Dragon Pulse', 'Snarl', 'Aqua Jet'] },
  { tier: 'A', species: 'Farigiraf', items: ['Throat Spray', 'Sitrus Berry', 'Mental Herb'], ability: 'Armor Tail', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Hyper Voice', 'Psychic', 'Trick Room', 'Helping Hand'], flexMoves: ['Protect', 'Twin Beam', 'Foul Play'], singlesMoves: ['Hyper Voice', 'Psychic', 'Nasty Plot', 'Shadow Ball'] },
  { tier: 'A', species: 'Annihilape', items: ['Leftovers', 'Sitrus Berry', 'Choice Scarf'], ability: 'Defiant', nature: 'Adamant', evs: { hp: 252, atk: 4, spe: 252 }, moves: ['Rage Fist', 'Drain Punch', 'Bulk Up', 'Protect'], flexMoves: ['Close Combat', 'Final Gambit', 'U-turn'] },
  { tier: 'A', species: 'Dragapult', items: ['Choice Band', 'Life Orb', 'Focus Sash'], ability: 'Clear Body', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Dragon Darts', 'Phantom Force', 'U-turn', 'Protect'], flexMoves: ['Sucker Punch', 'Dragon Dance', 'Will-O-Wisp'], variants: [{ items: ['Choice Specs', 'Life Orb'], ability: 'Infiltrator', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Draco Meteor', 'Shadow Ball', 'Flamethrower', 'U-turn'] }] },
  { tier: 'A', species: 'Regieleki', items: ['Focus Sash', 'Magnet', 'Choice Specs'], ability: 'Transistor', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Thunderbolt', 'Electroweb', 'Volt Switch', 'Protect'], flexMoves: ['Rapid Spin', 'Thunder', 'Explosion'] },
  { tier: 'A', species: 'Dragonite', items: ['Choice Band', 'Loaded Dice', 'Weakness Policy'], ability: 'Multiscale', nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Extreme Speed', 'Scale Shot', 'Stomping Tantrum', 'Protect'], flexMoves: ['Dragon Dance', 'Earthquake', 'Fire Punch', 'Ice Spinner'] },
  { tier: 'A', species: 'Ninetales-Alola', items: ['Light Clay', 'Focus Sash', 'Icy Rock'], ability: 'Snow Warning', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Aurora Veil', 'Blizzard', 'Icy Wind', 'Protect'], flexMoves: ['Moonblast', 'Encore', 'Freeze-Dry'] },
  { tier: 'A', species: 'Grimmsnarl', items: ['Light Clay', 'Eject Button', 'Sitrus Berry'], ability: 'Prankster', nature: 'Careful', evs: { hp: 252, def: 4, spd: 252 }, moves: ['Reflect', 'Light Screen', 'Spirit Break', 'Parting Shot'], flexMoves: ['Thunder Wave', 'Taunt', 'Fake Out'] },
  { tier: 'A', species: 'Sinistcha', items: ['Sitrus Berry', 'Rocky Helmet', 'Safety Goggles'], ability: 'Hospitality', nature: 'Bold', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Matcha Gotcha', 'Shadow Ball', 'Rage Powder', 'Trick Room'], flexMoves: ['Strength Sap', 'Protect', 'Calm Mind'], singlesMoves: ['Matcha Gotcha', 'Shadow Ball', 'Calm Mind', 'Strength Sap'] },
  { tier: 'A', species: 'Volcarona', items: ['Sitrus Berry', 'Leftovers', 'Heavy-Duty Boots'], ability: 'Flame Body', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Heat Wave', 'Giga Drain', 'Quiver Dance', 'Protect'], flexMoves: ['Fiery Dance', 'Bug Buzz', 'Rage Powder'], singlesMoves: ['Fiery Dance', 'Giga Drain', 'Bug Buzz', 'Quiver Dance'] },
  { tier: 'A', species: 'Primarina', items: ['Throat Spray', 'Life Orb', 'Mystic Water'], ability: 'Liquid Voice', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Hyper Voice', 'Moonblast', 'Energy Ball', 'Protect'], flexMoves: ['Icy Wind', 'Haze', 'Calm Mind'] },
  { tier: 'A', species: 'Cresselia', items: ['Safety Goggles', 'Mental Herb', 'Rocky Helmet'], ability: 'Levitate', nature: 'Calm', evs: { hp: 252, def: 124, spd: 132 }, moves: ['Trick Room', 'Lunar Blessing', 'Icy Wind', 'Moonblast'], flexMoves: ['Helping Hand', 'Calm Mind', 'Psychic'], singlesMoves: ['Moonblast', 'Psyshock', 'Calm Mind', 'Moonlight'] },
  { tier: 'A', species: 'Porygon2', items: ['Eviolite'], ability: 'Download', nature: 'Quiet', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Tri Attack', 'Ice Beam', 'Trick Room', 'Recover'], flexMoves: ['Shadow Ball', 'Thunderbolt', 'Foul Play'], singlesMoves: ['Tri Attack', 'Ice Beam', 'Shadow Ball', 'Recover'] },
  { tier: 'A', species: 'Hatterene', items: ['Life Orb', 'Focus Sash', 'Twisted Spoon'], ability: 'Magic Bounce', nature: 'Quiet', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Expanding Force', 'Dazzling Gleam', 'Trick Room', 'Protect'], flexMoves: ['Mystical Fire', 'Calm Mind', 'Psychic'], singlesMoves: ['Psychic', 'Dazzling Gleam', 'Mystical Fire', 'Calm Mind'] },
  { tier: 'A', species: 'Garganacl', items: ['Leftovers', 'Sitrus Berry', 'Heavy-Duty Boots'], ability: 'Purifying Salt', nature: 'Careful', evs: { hp: 252, def: 4, spd: 252 }, moves: ['Salt Cure', 'Recover', 'Wide Guard', 'Protect'], flexMoves: ['Iron Defense', 'Body Press', 'Heavy Slam'], singlesMoves: ['Salt Cure', 'Recover', 'Iron Defense', 'Body Press'] },
  { tier: 'A', species: 'Zapdos', items: ['Rocky Helmet', 'Safety Goggles', 'Heavy-Duty Boots'], ability: 'Static', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Thunderbolt', 'Hurricane', 'Tailwind', 'Roost'], flexMoves: ['Heat Wave', 'Volt Switch', 'Protect'] },
  { tier: 'A', species: 'Corviknight', items: ['Rocky Helmet', 'Leftovers', 'Sitrus Berry'], ability: 'Mirror Armor', nature: 'Impish', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Brave Bird', 'Body Press', 'Tailwind', 'Roost'], flexMoves: ['Iron Defense', 'U-turn', 'Defog'], singlesMoves: ['Brave Bird', 'Body Press', 'Iron Defense', 'Roost'] },
  { tier: 'A', species: 'Ceruledge', items: ['Focus Sash', 'Clear Amulet', 'Weakness Policy'], ability: 'Flash Fire', nature: 'Adamant', evs: { hp: 4, atk: 252, spe: 252 }, moves: ['Bitter Blade', 'Poltergeist', 'Shadow Sneak', 'Protect'], flexMoves: ['Swords Dance', 'Close Combat', 'Bulk Up'] },
  { tier: 'A', species: 'Baxcalibur', items: ['Loaded Dice', 'Clear Amulet', 'Assault Vest'], ability: 'Thermal Exchange', nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Glaive Rush', 'Icicle Spear', 'Ice Shard', 'Protect'], flexMoves: ['Dragon Dance', 'Scale Shot', 'Earthquake'] },
  { tier: 'A', species: 'Landorus-Therian', items: ['Choice Scarf', 'Assault Vest', 'Rocky Helmet'], ability: 'Intimidate', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Stomping Tantrum', 'Rock Slide', 'U-turn', 'Protect'], flexMoves: ['Earthquake', 'Taunt', 'Sandsear Storm'] },
  { tier: 'A', species: 'Excadrill', items: ['Focus Sash', 'Clear Amulet', 'Life Orb'], ability: 'Sand Rush', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['High Horsepower', 'Iron Head', 'Rock Slide', 'Protect'], flexMoves: ['Earthquake', 'Swords Dance', 'Stomping Tantrum'] },
  { tier: 'A', species: 'Entei', items: ['Choice Band', 'Assault Vest', 'Clear Amulet'], ability: 'Inner Focus', nature: 'Adamant', evs: { hp: 4, atk: 252, spe: 252 }, moves: ['Sacred Fire', 'Extreme Speed', 'Stomping Tantrum', 'Crunch'], flexMoves: ['Stone Edge', 'Snarl', 'Protect'] },
  { tier: 'A', species: 'Milotic', items: ['Maranga Berry', 'Sitrus Berry', 'Leftovers'], ability: 'Competitive', nature: 'Calm', evs: { hp: 252, def: 132, spd: 124 }, moves: ['Muddy Water', 'Icy Wind', 'Recover', 'Protect'], flexMoves: ['Scald', 'Ice Beam', 'Haze'] },
  { tier: 'A', species: 'Rotom-Wash', items: ['Sitrus Berry', 'Leftovers', 'Safety Goggles'], ability: 'Levitate', nature: 'Modest', evs: { hp: 252, spa: 156, spd: 100 }, moves: ['Hydro Pump', 'Thunderbolt', 'Will-O-Wisp', 'Protect'], flexMoves: ['Volt Switch', 'Nasty Plot', 'Dark Pulse'] },

  { tier: 'B', species: 'Flamigo', items: ['White Herb', 'Choice Scarf', 'Focus Sash'], ability: 'Scrappy', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Close Combat', 'Brave Bird', 'U-turn', 'Protect'], flexMoves: ['Throat Chop', 'Tailwind', 'Wide Guard'] },
  { tier: 'B', species: 'Hydreigon', items: ['Life Orb', 'Choice Specs', 'Scope Lens'], ability: 'Levitate', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Draco Meteor', 'Dark Pulse', 'Heat Wave', 'Protect'], flexMoves: ['Earth Power', 'Snarl', 'Tailwind'] },
  { tier: 'B', species: 'Aegislash', items: ['Leftovers', 'Weakness Policy', 'Focus Sash'], ability: 'Stance Change', nature: 'Quiet', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Shadow Ball', 'Flash Cannon', 'Wide Guard', "King's Shield"], flexMoves: ['Shadow Sneak', 'Close Combat', 'Flash Cannon'], singlesMoves: ['Shadow Ball', 'Flash Cannon', 'Shadow Sneak', "King's Shield"] },
  { tier: 'B', species: 'Politoed', items: ['Damp Rock', 'Sitrus Berry', 'Eject Button'], ability: 'Drizzle', nature: 'Calm', evs: { hp: 252, def: 4, spd: 252 }, moves: ['Weather Ball', 'Icy Wind', 'Helping Hand', 'Protect'], flexMoves: ['Perish Song', 'Encore', 'Earth Power'], singlesMoves: ['Weather Ball', 'Ice Beam', 'Earth Power', 'Encore'] },
  { tier: 'B', species: 'Tatsugiri', items: ['Focus Sash', 'Choice Scarf', 'Life Orb'], ability: 'Commander', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Muddy Water', 'Draco Meteor', 'Icy Wind', 'Protect'], flexMoves: ['Hydro Pump', 'Helping Hand', 'Taunt'], singlesMoves: ['Draco Meteor', 'Hydro Pump', 'Nasty Plot', 'Rapid Spin'] },
  { tier: 'B', species: 'Moltres', items: ['Safety Goggles', 'Heavy-Duty Boots', 'Sitrus Berry'], ability: 'Flame Body', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Heat Wave', 'Hurricane', 'Tailwind', 'Protect'], flexMoves: ['Flamethrower', 'Roost', 'Will-O-Wisp'] },
  { tier: 'B', species: 'Suicune', items: ['Sitrus Berry', 'Leftovers', 'Safety Goggles'], ability: 'Inner Focus', nature: 'Bold', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Scald', 'Icy Wind', 'Tailwind', 'Snarl'], flexMoves: ['Calm Mind', 'Ice Beam', 'Protect'] },
  { tier: 'B', species: 'Gouging Fire', items: ['Clear Amulet', 'Booster Energy', 'Sitrus Berry'], ability: 'Protosynthesis', nature: 'Jolly', evs: { hp: 4, atk: 252, spe: 252 }, moves: ['Heat Crash', 'Breaking Swipe', 'Howl', 'Burning Bulwark'], flexMoves: ['Flare Blitz', 'Dragon Dance', 'Earthquake'] },
  { tier: 'B', species: 'Iron Crown', items: ['Booster Energy', 'Choice Specs', 'Life Orb'], ability: 'Quark Drive', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Tachyon Cutter', 'Expanding Force', 'Volt Switch', 'Protect'], flexMoves: ['Focus Blast', 'Calm Mind', 'Psychic'] },
  { tier: 'B', species: 'Ogerpon-Cornerstone', items: ['Cornerstone Mask'], ability: 'Sturdy', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Ivy Cudgel', 'Power Whip', 'Follow Me', 'Spiky Shield'], flexMoves: ['Horn Leech', 'Swords Dance', 'Superpower'], singlesMoves: ['Ivy Cudgel', 'Power Whip', 'Swords Dance', 'Superpower'] },
];

export const CHAMPIONS_ARCHETYPES = [
  {
    name: 'FWG Balance Reg M-D', weight: 3.0, doublesOnly: false,
    slots: [
      ['Heatran#mega'], ['Rillaboom'], ['Sneasler'],
      ['Basculegion', 'Urshifu-Rapid-Strike', 'Primarina'],
      ['Incineroar', 'Kingambit'],
      ['Salamence#mega', 'Latios#mega', 'Dragonite#mega', 'Floette-Eternal#mega'],
    ],
  },
  {
    name: 'Worlds Mega Floette Offense', weight: 2.8, doublesOnly: false,
    slots: [
      ['Floette-Eternal#mega'], ['Kingambit'], ['Basculegion'],
      ['Garchomp#mega', 'Dragonite#mega'],
      ['Rillaboom'], ['Incineroar', 'Sneasler'],
    ],
  },
  {
    name: 'Salamence Big Six Balance', weight: 2.8, doublesOnly: false,
    slots: [
      ['Salamence#mega'], ['Incineroar'], ['Rillaboom'],
      ['Heatran', 'Gholdengo'], ['Sneasler', 'Urshifu-Rapid-Strike'],
      ['Metagross#mega', 'Kangaskhan#mega', 'Mawile#mega'],
    ],
  },
  {
    name: 'Regidrago Dragon Spam', weight: 2.2, doublesOnly: true,
    slots: [
      ['Whimsicott', 'Tornadus', 'Froslass#mega'], ['Regidrago'], ['Incineroar'],
      ['Regieleki', 'Indeedee-F'], ['Metagross#mega', 'Heatran#mega'],
      ['Flutter Mane', 'Urshifu-Rapid-Strike'],
    ],
  },
  {
    name: 'Commander Dozo-Giri', weight: 2.0, doublesOnly: true,
    slots: [
      ['Dondozo'], ['Tatsugiri#mega', 'Tatsugiri'],
      ['Glimmora#mega', 'Dragonite#mega'], ['Flutter Mane'],
      ['Chien-Pao', 'Chi-Yu'], ['Incineroar', 'Rillaboom'],
    ],
  },
  {
    name: 'Sand Core', weight: 2.0, doublesOnly: false,
    slots: [
      ['Tyranitar#mega'], ['Excadrill#mega', 'Excadrill'],
      ['Salamence#mega', 'Garchomp#mega'], ['Rillaboom', 'Amoonguss'],
      ['Gholdengo', 'Flutter Mane'], ['Incineroar', 'Primarina', 'Milotic'],
    ],
  },
  {
    name: 'Sun Protosynthesis', weight: 2.2, doublesOnly: false,
    slots: [
      ['Charizard#mega'], ['Torkoal'], ['Flutter Mane'],
      ['Raging Bolt'], ['Walking Wake', 'Venusaur#mega', 'Gouging Fire'],
      ['Incineroar', 'Whimsicott'],
    ],
  },
  {
    name: 'Rain Offense', weight: 2.2, doublesOnly: false,
    slots: [
      ['Pelipper'], ['Archaludon'], ['Swampert#mega'],
      ['Basculegion'], ['Rillaboom', 'Tornadus'],
      ['Scizor#mega', 'Metagross#mega'],
    ],
  },
  {
    name: 'Psyspam Trick Room', weight: 2.0, doublesOnly: true,
    slots: [
      ['Indeedee-F'], ['Gardevoir#mega', 'Mawile#mega'],
      ['Ursaluna-Bloodmoon'], ['Armarouge', 'Hatterene'],
      ['Torkoal', 'Porygon2', 'Cresselia'], ['Amoonguss', 'Gallade#mega'],
    ],
  },
  {
    name: 'Z-Mega Hyper Offense', weight: 2.4, doublesOnly: false,
    slots: [
      ['Garchomp#mega'], ['Lucario#mega', 'Absol#mega'],
      ['Whimsicott', 'Tornadus'], ['Chien-Pao', 'Chi-Yu'],
      ['Sneasler'], ['Incineroar', 'Rillaboom'],
    ],
  },
  {
    name: 'Snow Aurora Veil', weight: 1.8, doublesOnly: false,
    slots: [
      ['Ninetales-Alola'], ['Baxcalibur#mega'],
      ['Heatran#mega', 'Gholdengo'], ['Rillaboom'],
      ['Incineroar'], ['Urshifu-Rapid-Strike', 'Milotic'],
    ],
  },
  {
    name: 'Bulky Control Mega Gengar', weight: 1.8, doublesOnly: false,
    slots: [
      ['Gengar#mega'], ['Incineroar'], ['Amoonguss'],
      ['Rillaboom'], ['Mawile#mega', 'Clefable#mega'],
      ['Kingambit', 'Primarina'],
    ],
  },
];

const CHAMPIONS_SINGLES_POOL = [
  { tier: 'S', mega: true, species: 'Floette-Eternal', item: 'Floettite', ability: 'Flower Veil', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Light of Ruin', 'Moonblast', 'Psychic', 'Calm Mind'], flexMoves: ['Synthesis', 'Dazzling Gleam', 'Energy Ball'] },
  { tier: 'S', mega: true, species: 'Garchomp', item: 'Garchompite Z', ability: 'Rough Skin', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Draco Meteor', 'Earth Power', 'Fire Blast', 'Stealth Rock'], flexMoves: ['Dragon Pulse', 'Flamethrower', 'Spikes'] },
  { tier: 'S', mega: true, species: 'Garchomp', item: 'Garchompite', ability: 'Rough Skin', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Earthquake', 'Scale Shot', 'Swords Dance', 'Fire Fang'], flexMoves: ['Stone Edge', 'Iron Head', 'Dragon Claw'] },
  { tier: 'S', mega: true, species: 'Dragonite', item: 'Dragoninite', ability: 'Multiscale', nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Extreme Speed', 'Dragon Dance', 'Earthquake', 'Fire Punch'], flexMoves: ['Ice Spinner', 'Outrage', 'Roost'], variants: [{ nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Draco Meteor', 'Hurricane', 'Fire Blast', 'Roost'] }] },
  { tier: 'S', mega: true, species: 'Salamence', item: 'Salamencite', ability: 'Intimidate', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Double-Edge', 'Dragon Dance', 'Earthquake', 'Roost'], flexMoves: ['Dragon Claw', 'Fire Fang', 'Facade'] },
  { tier: 'S', mega: true, species: 'Lucario', item: 'Lucarionite Z', ability: 'Inner Focus', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Aura Sphere', 'Flash Cannon', 'Nasty Plot', 'Vacuum Wave'], flexMoves: ['Focus Blast', 'Shadow Ball', 'Dark Pulse'] },
  { tier: 'S', mega: true, species: 'Charizard', item: 'Charizardite X', ability: 'Blaze', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Flare Blitz', 'Dragon Claw', 'Dragon Dance', 'Earthquake'], flexMoves: ['Roost', 'Will-O-Wisp', 'Thunder Punch'] },
  { tier: 'S', mega: true, species: 'Charizard', item: 'Charizardite Y', ability: 'Blaze', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Flamethrower', 'Solar Beam', 'Scorching Sands', 'Roost'], flexMoves: ['Focus Blast', 'Overheat', 'Air Slash'] },
  { tier: 'S', mega: true, species: 'Gengar', item: 'Gengarite', ability: 'Cursed Body', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Shadow Ball', 'Sludge Bomb', 'Focus Blast', 'Nasty Plot'], flexMoves: ['Encore', 'Destiny Bond', 'Taunt'] },
  { tier: 'S', mega: true, species: 'Metagross', item: 'Metagrossite', ability: 'Clear Body', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Meteor Mash', 'Earthquake', 'Bullet Punch', 'Ice Punch'], flexMoves: ['Psychic Fangs', 'Thunder Punch', 'Hammer Arm'] },
  { tier: 'S', mega: true, species: 'Mawile', item: 'Mawilite', ability: 'Intimidate', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Play Rough', 'Sucker Punch', 'Iron Head', 'Swords Dance'], flexMoves: ['Fire Fang', 'Knock Off', 'Brick Break'] },
  { tier: 'S', mega: true, species: 'Scizor', item: 'Scizorite', ability: 'Technician', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Bullet Punch', 'U-turn', 'Swords Dance', 'Close Combat'], flexMoves: ['Knock Off', 'Dual Wingbeat', 'Roost'] },
  { tier: 'S', mega: true, species: 'Baxcalibur', item: 'Baxcalibrite', ability: 'Thermal Exchange', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Glaive Rush', 'Icicle Crash', 'Ice Shard', 'Dragon Dance'], flexMoves: ['Earthquake', 'Iron Head', 'Scale Shot'] },
  { tier: 'A', mega: true, species: 'Kangaskhan', item: 'Kangaskhanite', ability: 'Scrappy', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Body Slam', 'Earthquake', 'Sucker Punch'], flexMoves: ['Power-Up Punch', 'Ice Punch', 'Crunch'] },
  { tier: 'A', mega: true, species: 'Latios', item: 'Latiosite', ability: 'Levitate', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Luster Purge', 'Draco Meteor', 'Aura Sphere', 'Recover'], flexMoves: ['Ice Beam', 'Calm Mind', 'Surf'] },
  { tier: 'A', mega: true, species: 'Tyranitar', item: 'Tyranitarite', ability: 'Sand Stream', nature: 'Adamant', evs: { hp: 4, atk: 252, spe: 252 }, moves: ['Knock Off', 'Stone Edge', 'Earthquake', 'Dragon Dance'], flexMoves: ['Ice Punch', 'Fire Punch', 'Crunch'] },
  { tier: 'A', mega: true, species: 'Gyarados', item: 'Gyaradosite', ability: 'Intimidate', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Waterfall', 'Crunch', 'Dragon Dance', 'Earthquake'], flexMoves: ['Ice Fang', 'Taunt', 'Substitute'] },
  { tier: 'A', mega: true, species: 'Blaziken', item: 'Blazikenite', ability: 'Speed Boost', nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Flare Blitz', 'Close Combat', 'Knock Off', 'Swords Dance'], flexMoves: ['Thunder Punch', 'Stone Edge', 'Protect'] },
  { tier: 'A', mega: true, species: 'Lopunny', item: 'Lopunnite', ability: 'Limber', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Fake Out', 'Close Combat', 'Return', 'Triple Axel'], flexMoves: ['U-turn', 'Encore', 'Quick Attack'] },
  { tier: 'A', mega: true, species: 'Gardevoir', item: 'Gardevoirite', ability: 'Trace', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Hyper Voice', 'Psyshock', 'Mystical Fire', 'Calm Mind'], flexMoves: ['Focus Blast', 'Draining Kiss', 'Will-O-Wisp'] },
  { tier: 'A', mega: true, species: 'Swampert', item: 'Swampertite', ability: 'Damp', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Waterfall', 'Earthquake', 'Ice Punch', 'Flip Turn'], flexMoves: ['Stealth Rock', 'Stone Edge', 'Superpower'] },
  { tier: 'A', mega: true, species: 'Heatran', item: 'Heatranite', ability: 'Flash Fire', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Magma Storm', 'Earth Power', 'Flash Cannon', 'Will-O-Wisp'], flexMoves: ['Taunt', 'Stealth Rock', 'Protect'] },

  { tier: 'S', species: 'Flutter Mane', items: ['Booster Energy', 'Focus Sash', 'Choice Specs'], ability: 'Protosynthesis', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Moonblast', 'Shadow Ball', 'Psyshock', 'Mystical Fire'], flexMoves: ['Calm Mind', 'Pain Split', 'Thunder Wave'] },
  { tier: 'S', species: 'Dragonite', items: ['Heavy-Duty Boots', 'Choice Band', 'Weakness Policy'], ability: 'Multiscale', nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Extreme Speed', 'Dragon Dance', 'Earthquake', 'Fire Punch'], flexMoves: ['Ice Spinner', 'Outrage', 'Roost'] },
  { tier: 'S', species: 'Chien-Pao', items: ['Focus Sash', 'Choice Band', 'Heavy-Duty Boots'], ability: 'Sword of Ruin', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Icicle Crash', 'Sucker Punch', 'Sacred Sword', 'Ice Shard'], flexMoves: ['Crunch', 'Throat Chop', 'Swords Dance'] },
  { tier: 'S', species: 'Urshifu-Rapid-Strike', items: ['Choice Scarf', 'Choice Band', 'Punching Glove'], ability: 'Unseen Fist', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Surging Strikes', 'Close Combat', 'Aqua Jet', 'U-turn'], flexMoves: ['Ice Spinner', 'Swords Dance', 'Bulk Up'] },
  { tier: 'S', species: 'Kingambit', items: ['Leftovers', 'Black Glasses', 'Assault Vest'], ability: 'Supreme Overlord', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Kowtow Cleave', 'Sucker Punch', 'Iron Head', 'Swords Dance'], flexMoves: ['Low Kick', 'Brick Break', 'Stone Edge'] },
  { tier: 'S', species: 'Gholdengo', items: ['Choice Scarf', 'Leftovers', 'Air Balloon'], ability: 'Good as Gold', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Make It Rain', 'Shadow Ball', 'Nasty Plot', 'Recover'], flexMoves: ['Thunderbolt', 'Focus Blast', 'Trick'] },
  { tier: 'S', species: 'Sneasler', items: ['Focus Sash', 'Air Balloon', 'Choice Band'], ability: 'Poison Touch', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Close Combat', 'Dire Claw', 'U-turn', 'Throat Chop'], flexMoves: ['Fake Out', 'Swords Dance', 'Shadow Claw'], variants: [{ items: ['Focus Sash', 'White Herb'], ability: 'Unburden', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Close Combat', 'Dire Claw', 'Acrobatics', 'Swords Dance'] }] },
  { tier: 'S', species: 'Landorus-Therian', items: ['Rocky Helmet', 'Choice Scarf', 'Assault Vest'], ability: 'Intimidate', nature: 'Impish', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Earthquake', 'U-turn', 'Stone Edge', 'Stealth Rock'], flexMoves: ['Taunt', 'Rock Tomb', 'Grass Knot'] },
  { tier: 'S', species: 'Ursaluna-Bloodmoon', items: ['Assault Vest', 'Leftovers', 'Life Orb'], ability: 'Minds Eye', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Blood Moon', 'Earth Power', 'Vacuum Wave', 'Moonlight'], flexMoves: ['Hyper Voice', 'Calm Mind', 'Yawn'] },
  { tier: 'S', species: 'Raging Bolt', items: ['Assault Vest', 'Booster Energy', 'Leftovers'], ability: 'Protosynthesis', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Thunderclap', 'Draco Meteor', 'Thunderbolt', 'Calm Mind'], flexMoves: ['Dragon Pulse', 'Snarl', 'Weather Ball'] },
  { tier: 'S', species: 'Ogerpon-Hearthflame', items: ['Hearthflame Mask'], ability: 'Mold Breaker', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Ivy Cudgel', 'Wood Hammer', 'Swords Dance', 'Stomping Tantrum'], flexMoves: ['Horn Leech', 'Play Rough', 'U-turn'] },
  { tier: 'S', species: 'Ogerpon-Wellspring', items: ['Wellspring Mask'], ability: 'Water Absorb', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Ivy Cudgel', 'Horn Leech', 'Swords Dance', 'Knock Off'], flexMoves: ['Play Rough', 'U-turn', 'Encore'] },
  { tier: 'A', species: 'Glimmora', items: ['Focus Sash', 'Red Card', 'Air Balloon'], ability: 'Toxic Debris', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Stealth Rock', 'Mortal Spin', 'Earth Power', 'Power Gem'], flexMoves: ['Sludge Wave', 'Energy Ball', 'Dazzling Gleam'] },
  { tier: 'A', species: 'Mimikyu', items: ['Life Orb', 'Red Card', 'Rocky Helmet'], ability: 'Disguise', nature: 'Jolly', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Play Rough', 'Shadow Sneak', 'Swords Dance', 'Shadow Claw'], flexMoves: ['Drain Punch', 'Wood Hammer', 'Thunder Wave'] },
  { tier: 'A', species: 'Dondozo', items: ['Leftovers', 'Rocky Helmet', 'Heavy-Duty Boots'], ability: 'Unaware', nature: 'Impish', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Wave Crash', 'Curse', 'Rest', 'Sleep Talk'], flexMoves: ['Avalanche', 'Body Press', 'Yawn'] },
  { tier: 'A', species: 'Ting-Lu', items: ['Leftovers', 'Rocky Helmet', 'Assault Vest'], ability: 'Vessel of Ruin', nature: 'Careful', evs: { hp: 252, def: 4, spd: 252 }, moves: ['Earthquake', 'Ruination', 'Whirlwind', 'Stealth Rock'], flexMoves: ['Heavy Slam', 'Payback', 'Taunt'] },
  { tier: 'A', species: 'Gliscor', items: ['Toxic Orb'], ability: 'Poison Heal', nature: 'Impish', evs: { hp: 252, def: 184, spe: 72 }, moves: ['Earthquake', 'Toxic', 'Protect', 'Substitute'], flexMoves: ['Knock Off', 'Swords Dance', 'Facade'] },
  { tier: 'A', species: 'Corviknight', items: ['Rocky Helmet', 'Leftovers'], ability: 'Mirror Armor', nature: 'Impish', evs: { hp: 252, def: 252, spd: 4 }, moves: ['Brave Bird', 'Body Press', 'Iron Defense', 'Roost'], flexMoves: ['U-turn', 'Defog', 'Taunt'] },
  { tier: 'A', species: 'Heatran', items: ['Leftovers', 'Air Balloon', 'Assault Vest'], ability: 'Flash Fire', nature: 'Calm', evs: { hp: 252, spa: 4, spd: 252 }, moves: ['Magma Storm', 'Earth Power', 'Flash Cannon', 'Will-O-Wisp'], flexMoves: ['Taunt', 'Stealth Rock', 'Protect'] },
  { tier: 'A', species: 'Volcarona', items: ['Heavy-Duty Boots', 'Leftovers', 'Sitrus Berry'], ability: 'Flame Body', nature: 'Timid', evs: { hp: 248, def: 8, spe: 252 }, moves: ['Fiery Dance', 'Giga Drain', 'Bug Buzz', 'Quiver Dance'], flexMoves: ['Flamethrower', 'Morning Sun', 'Will-O-Wisp'] },
  { tier: 'A', species: 'Primarina', items: ['Assault Vest', 'Leftovers', 'Sitrus Berry'], ability: 'Liquid Voice', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Hyper Voice', 'Moonblast', 'Aqua Jet', 'Ice Beam'], flexMoves: ['Psychic Noise', 'Flip Turn', 'Energy Ball'] },
  { tier: 'A', species: 'Archaludon', items: ['Assault Vest', 'Rocky Helmet', 'Leftovers'], ability: 'Stamina', nature: 'Modest', evs: { hp: 252, spa: 252, spd: 4 }, moves: ['Draco Meteor', 'Flash Cannon', 'Body Press', 'Thunderbolt'], flexMoves: ['Stealth Rock', 'Foul Play', 'Dragon Pulse'] },
  { tier: 'A', species: 'Chi-Yu', items: ['Choice Scarf', 'Choice Specs', 'Focus Sash'], ability: 'Beads of Ruin', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252 }, moves: ['Flamethrower', 'Dark Pulse', 'Overheat', 'Psychic'], flexMoves: ['Will-O-Wisp', 'Nasty Plot', 'Flame Charge'] },
  { tier: 'A', species: 'Rillaboom', items: ['Assault Vest', 'Choice Band', 'Life Orb'], ability: 'Grassy Surge', nature: 'Adamant', evs: { hp: 252, atk: 252, spd: 4 }, moves: ['Grassy Glide', 'Wood Hammer', 'U-turn', 'Knock Off'], flexMoves: ['High Horsepower', 'Drain Punch', 'Swords Dance'] },
  { tier: 'A', species: 'Ninetales-Alola', items: ['Light Clay', 'Focus Sash'], ability: 'Snow Warning', nature: 'Timid', evs: { hp: 248, spa: 8, spe: 252 }, moves: ['Aurora Veil', 'Freeze-Dry', 'Moonblast', 'Encore'], flexMoves: ['Blizzard', 'Hypnosis', 'Icy Wind'] },
  { tier: 'A', species: 'Basculegion', items: ['Choice Scarf', 'Choice Band', 'Assault Vest'], ability: 'Adaptability', nature: 'Adamant', evs: { atk: 252, spd: 4, spe: 252 }, moves: ['Wave Crash', 'Last Respects', 'Aqua Jet', 'Flip Turn'], flexMoves: ['Ice Fang', 'Psychic Fangs', 'Head Smash'] },
];

const CHAMPIONS_SINGLES_ARCHETYPES = [
  {
    name: 'BSS Hyper Offense', weight: 2.6,
    slots: [
      ['Glimmora', 'Sneasler', 'Chien-Pao'],
      ['Garchomp#mega', 'Lucario#mega', 'Dragonite#mega', 'Charizard#mega'],
      ['Flutter Mane', 'Chi-Yu', 'Ogerpon-Hearthflame'],
      ['Kingambit', 'Urshifu-Rapid-Strike', 'Dragonite'],
      ['Mimikyu', 'Raging Bolt', 'Gholdengo'],
      ['Baxcalibur#mega', 'Metagross#mega', 'Gengar#mega'],
    ],
  },
  {
    name: 'BSS Bulky Cycle', weight: 2.6,
    slots: [
      ['Landorus-Therian', 'Ting-Lu'],
      ['Corviknight', 'Dondozo', 'Archaludon'],
      ['Primarina', 'Heatran', 'Rillaboom'],
      ['Gholdengo', 'Ursaluna-Bloodmoon'],
      ['Salamence#mega', 'Scizor#mega', 'Metagross#mega', 'Latios#mega'],
      ['Urshifu-Rapid-Strike', 'Chien-Pao', 'Flutter Mane'],
    ],
  },
  {
    name: 'BSS Aurora Veil Setup', weight: 2.0,
    slots: [
      ['Ninetales-Alola'],
      ['Baxcalibur#mega', 'Dragonite#mega', 'Charizard#mega', 'Gyarados#mega'],
      ['Volcarona', 'Kingambit'],
      ['Ursaluna-Bloodmoon', 'Raging Bolt'],
      ['Gholdengo', 'Flutter Mane'],
      ['Landorus-Therian', 'Urshifu-Rapid-Strike'],
    ],
  },
  {
    name: 'BSS Trap & Control', weight: 2.0,
    slots: [
      ['Gliscor', 'Ting-Lu'],
      ['Gengar#mega', 'Mawile#mega', 'Heatran#mega'],
      ['Dondozo', 'Corviknight'],
      ['Heatran', 'Primarina'],
      ['Gholdengo', 'Rillaboom'],
      ['Chien-Pao', 'Mimikyu', 'Ogerpon-Wellspring'],
    ],
  },
  {
    name: 'BSS Priority Offense', weight: 2.4,
    slots: [
      ['Floette-Eternal#mega', 'Dragonite#mega', 'Garchomp#mega', 'Lucario#mega'],
      ['Chien-Pao', 'Urshifu-Rapid-Strike'],
      ['Kingambit', 'Rillaboom'],
      ['Raging Bolt', 'Ursaluna-Bloodmoon'],
      ['Flutter Mane', 'Ogerpon-Wellspring'],
      ['Landorus-Therian', 'Mimikyu'],
    ],
  },
  {
    name: 'BSS Sun & Sand Singles', weight: 1.8,
    slots: [
      ['Charizard#mega', 'Tyranitar#mega'],
      ['Flutter Mane', 'Garchomp#mega', 'Raging Bolt'],
      ['Ogerpon-Hearthflame', 'Heatran', 'Landorus-Therian'],
      ['Dondozo', 'Corviknight'],
      ['Kingambit', 'Urshifu-Rapid-Strike'],
      ['Basculegion', 'Primarina', 'Gholdengo'],
    ],
  },
];

export const DEFAULT_CHAMPIONS_VGC_TEAM_TEXT = `Garchomp @ Garchompite Z
Ability: Rough Skin
Level: 50
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Draco Meteor
- Earth Power
- Flamethrower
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
Ability: Storm Drain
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
EVs: 252 SpA / 4 SpD / 252 Spe
Timid Nature
- Draco Meteor
- Earth Power
- Fire Blast
- Stealth Rock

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

      const u = Math.max(1e-9, Math.random());
      return { entry, key: Math.pow(u, 1 / w) };
    })
    .sort((a, b) => b.key - a.key)
    .map((x) => x.entry);
}

const DOUBLES_ONLY_MOVES = new Set([
  'followme', 'ragepowder', 'helpinghand', 'wideguard', 'coaching',
  'afteryou', 'pollenpuff', 'allyswitch', 'healpulse', 'quickguard',
]);

function pickWeighted(items) {
  const total = items.reduce((s, it) => s + (it.weight || 1), 0);
  let r = Math.random() * total;
  for (const it of items) {
    r -= (it.weight || 1);
    if (r <= 0) return it;
  }
  return items[items.length - 1];
}

const CHOICE_BAD_STATUS = new Set([
  'protect', 'detect', 'spikyshield', 'kingsshield', 'banefulbunker', 'obstruct',
  'silktrap', 'burningbulwark', 'endure', 'wideguard', 'quickguard', 'matblock',
  'craftyshield', 'swordsdance', 'nastyplot', 'calmmind', 'dragondance',
  'quiverdance', 'shellsmash', 'bellydrum', 'bulkup', 'coil', 'irondefense',
  'agility', 'rockpolish', 'substitute', 'trickroom', 'recover', 'roost',
  'slackoff', 'softboiled', 'synthesis', 'moonlight', 'morningsun', 'wish',
  'rest', 'shoreup', 'milkdrink', 'strengthsap', 'tailwind', 'stealthrock',
  'spikes', 'toxicspikes', 'stickyweb', 'reflect', 'lightscreen', 'auroraveil',
  'willowisp', 'thunderwave', 'spore', 'sleeppowder', 'hypnosis', 'toxic',
  'taunt', 'encore', 'disable', 'followme', 'ragepowder', 'helpinghand',
  'partingshot', 'fakeout', 'leechseed', 'defog', 'haze', 'whirlwind', 'roar',
  'perishsong', 'destinybond', 'painsplit', 'healbell', 'aromatherapy',
  'safeguard', 'mist',
]);

const MULTI_HIT_MOVES = new Set([
  'scaleshot', 'iciclespear', 'bulletseed', 'rockblast', 'pinmissile',
  'bonerush', 'watershuriken', 'populationbomb', 'tailslap', 'armthrust',
]);

const SCREEN_MOVES = new Set(['reflect', 'lightscreen', 'auroraveil']);

const TYPE_BOOST_ITEMS = {
  silkscarf: 'Normal',
  charcoal: 'Fire',
  mysticwater: 'Water',
  magnet: 'Electric',
  miracleseed: 'Grass',
  nevermeltice: 'Ice',
  blackbelt: 'Fighting',
  poisonbarb: 'Poison',
  softsand: 'Ground',
  sharpbeak: 'Flying',
  twistedspoon: 'Psychic',
  silverpowder: 'Bug',
  hardstone: 'Rock',
  spelltag: 'Ghost',
  dragonfang: 'Dragon',
  blackglasses: 'Dark',
  metalcoat: 'Steel',
  fairyfeather: 'Fairy',
};

const SKIN_ABILITY_TYPES = {
  pixilate: 'Fairy',
  aerilate: 'Flying',
  refrigerate: 'Ice',
  galvanize: 'Electric',
  dragonize: 'Dragon',
};

const SAFE_FALLBACK_ITEMS = [
  'Sitrus Berry', 'Leftovers', 'Life Orb', 'Focus Sash',
  'Covert Cloak', 'Clear Amulet', 'Safety Goggles',
];

function getEffectiveMoveType(moveData, abilityId) {
  if (abilityId === 'liquidvoice' && moveData.flags?.sound) return 'Water';
  const skinType = SKIN_ABILITY_TYPES[abilityId];
  if (skinType && moveData.type === 'Normal') return skinType;
  return moveData.type;
}

function moveIsAllowedForItem(moveName, itemId) {
  const m = Dex.moves.get(moveName);
  if (!m.exists) return true;
  if (itemId === 'assaultvest') return m.category !== 'Status';
  if (itemId === 'choiceband') return m.category === 'Physical' || m.id === 'trick' || m.id === 'switcheroo';
  if (itemId === 'choicespecs') return m.category === 'Special' || m.id === 'trick' || m.id === 'switcheroo';
  if (itemId === 'choicescarf') return !CHOICE_BAD_STATUS.has(m.id);
  return true;
}

function moveIsRequiredByItem(moveName, itemId, ability) {
  const m = Dex.moves.get(moveName);
  if (!m.exists) return false;
  if (itemId === 'loadeddice') return MULTI_HIT_MOVES.has(m.id);
  if (itemId === 'throatspray') return Boolean(m.flags?.sound);
  if (itemId === 'punchingglove') return Boolean(m.flags?.punch);
  if (itemId === 'lightclay') return SCREEN_MOVES.has(m.id);
  if (itemId === 'powerherb') return Boolean(m.flags?.charge);
  if (itemId === 'whiteherb') {
    return m.id === 'shellsmash' || Boolean(m.self?.boosts && Object.values(m.self.boosts).some((v) => v < 0));
  }
  const boostType = TYPE_BOOST_ITEMS[itemId];
  if (boostType) {
    return m.category !== 'Status' && getEffectiveMoveType(m, toID(ability)) === boostType;
  }
  return false;
}

function isItemSynergistic(itemName, species, ability, moves) {
  const itemId = toID(itemName);
  const abilityId = toID(ability);
  const sp = Dex.species.get(species);
  const moveDatas = moves.map((name) => Dex.moves.get(name)).filter((m) => m.exists);
  if (!moves.every((name) => moveIsAllowedForItem(name, itemId))) return false;
  if (itemId === 'choiceband') {
    return moveDatas.filter((m) => m.category === 'Physical').length >= 2;
  }
  if (itemId === 'choicespecs') {
    return moveDatas.filter((m) => m.category === 'Special').length >= 2;
  }
  if (itemId === 'choicescarf') {
    return moveDatas.filter((m) => m.category !== 'Status').length >= 2;
  }
  if (
    itemId === 'loadeddice' ||
    itemId === 'throatspray' ||
    itemId === 'punchingglove' ||
    itemId === 'lightclay' ||
    itemId === 'powerherb' ||
    itemId === 'whiteherb' ||
    TYPE_BOOST_ITEMS[itemId]
  ) {
    return moves.some((name) => moveIsRequiredByItem(name, itemId, ability));
  }
  if (itemId === 'boosterenergy') {
    return abilityId === 'protosynthesis' || abilityId === 'quarkdrive';
  }
  if (itemId === 'flameorb') {
    return (
      abilityId === 'guts' ||
      abilityId === 'flareboost' ||
      abilityId === 'marvelscale' ||
      moveDatas.some((m) => m.id === 'trick' || m.id === 'switcheroo' || m.id === 'fling')
    );
  }
  if (itemId === 'toxicorb') {
    return (
      abilityId === 'poisonheal' ||
      abilityId === 'toxicboost' ||
      abilityId === 'guts' ||
      abilityId === 'marvelscale' ||
      moveDatas.some((m) => m.id === 'trick' || m.id === 'switcheroo' || m.id === 'fling')
    );
  }
  if (itemId === 'airballoon') {
    return !(sp.types || []).includes('Flying') && abilityId !== 'levitate';
  }
  if (itemId === 'eviolite') {
    return Boolean(sp.evos && sp.evos.length > 0);
  }
  if (itemId === 'blacksludge') {
    return (sp.types || []).includes('Poison');
  }
  if (itemId === 'lifeorb') {
    return moveDatas.filter((m) => m.category !== 'Status').length >= 2;
  }
  if (moveDatas.some((m) => m.id === 'acrobatics') && ['choiceband', 'choicescarf', 'assaultvest', 'lifeorb', 'leftovers', 'rockyhelmet', 'heavydutyboots'].includes(itemId)) {
    return false;
  }
  return true;
}

function buildMovesForEntry(entry, variant, isDoubles, pickedItem = '', ability = '') {
  const itemId = toID(pickedItem);
  const resolvedAbility = ability || variant?.ability || entry.ability || '';
  const isLegal = (m) => (
    (isDoubles || !DOUBLES_ONLY_MOVES.has(toID(m))) &&
    moveIsAllowedForItem(m, itemId)
  );
  const dedupe = (list) => {
    const seen = new Set();
    const out = [];
    for (const m of list) {
      const id = toID(m);
      if (!id || seen.has(id)) continue;
      seen.add(id);
      out.push(m);
    }
    return out;
  };

  const useSinglesSet = !isDoubles && Array.isArray(entry.singlesMoves) && entry.singlesMoves.length === 4;
  const primary = useSinglesSet ? entry.singlesMoves : (variant?.moves || entry.moves);
  const base = dedupe(primary.filter(isLegal));

  const extraSources = [];
  if (Array.isArray(entry.flexMoves)) extraSources.push(...entry.flexMoves);
  if (Array.isArray(entry.moves)) extraSources.push(...entry.moves);
  if (!isDoubles && Array.isArray(entry.singlesMoves)) extraSources.push(...entry.singlesMoves);
  if (Array.isArray(entry.variants)) {
    for (const v of entry.variants) {
      if (Array.isArray(v?.moves)) extraSources.push(...v.moves);
    }
  }

  const allowedExtras = dedupe(extraSources.filter(isLegal)).filter(
    (m) => !base.some((b) => toID(b) === toID(m))
  );
  const allowedFlex = dedupe((entry.flexMoves || []).filter(isLegal)).filter(
    (m) => !base.some((b) => toID(b) === toID(m))
  );

  while (base.length < 4 && allowedExtras.length) {
    const idx = Math.floor(Math.random() * allowedExtras.length);
    const picked = allowedExtras.splice(idx, 1)[0];
    base.push(picked);
  }

  const swapChance = useSinglesSet ? 0.45 : 0.55;
  const remainingFlex = allowedFlex.filter((m) => !base.some((b) => toID(b) === toID(m)));
  if (base.length >= 4 && remainingFlex.length && Math.random() < swapChance) {
    const preferredOrder = useSinglesSet ? [3, 2, 1, 0] : (Math.random() < 0.7 ? [3, 2, 1, 0] : [2, 3, 1, 0]);
    const requiredCount = base.filter((m) => moveIsRequiredByItem(m, itemId, resolvedAbility)).length;
    const swapIdx = preferredOrder.find((idx) => (
      !moveIsRequiredByItem(base[idx], itemId, resolvedAbility) || requiredCount > 1
    ));
    if (swapIdx !== undefined) {
      base[swapIdx] = remainingFlex[Math.floor(Math.random() * remainingFlex.length)];
    }
  }

  return base.slice(0, 4);
}

function findPoolEntry(token, pool = CHAMPIONS_REG_MD_POOL) {
  const [rawSpecies, tag] = String(token || '').split('#');
  const targetId = toID(rawSpecies);
  const wantMega = tag === 'mega';
  const matches = pool.filter((e) => (
    toID(e.species) === targetId && Boolean(e.mega) === wantMega
  ));
  if (!matches.length) return null;
  return weightedShuffle(matches)[0];
}

export function buildChampionsTeam(formatId = CHAMPIONS_VGC_ID) {
  ensureChampionsFormats();
  const isDoubles = isDoublesFormat(formatId);
  const pool = isDoubles ? CHAMPIONS_REG_MD_POOL : CHAMPIONS_SINGLES_POOL;
  const archList = isDoubles ? CHAMPIONS_ARCHETYPES : CHAMPIONS_SINGLES_ARCHETYPES;
  const chosen = [];
  const usedBaseSpecies = new Set();
  const usedItems = new Set();

  const tryAdd = (entry) => {
    if (!entry) return false;
    const sp = Dex.species.get(entry.species);
    const baseId = toID(sp.exists ? sp.baseSpecies : entry.species);
    if (usedBaseSpecies.has(baseId)) return false;

    const variant = Array.isArray(entry.variants) && entry.variants.length && Math.random() < 0.55
      ? entry.variants[Math.floor(Math.random() * entry.variants.length)]
      : null;

    const ability = variant?.ability || entry.ability;
    const itemCandidates = Array.isArray(variant?.items) && variant.items.length
      ? variant.items
      : Array.isArray(entry.items) && entry.items.length
        ? entry.items
        : [variant?.item || entry.item];

    let pickedItem = null;
    let moves = null;
    for (const cand of shuffle(itemCandidates)) {
      if (!cand || usedItems.has(toID(cand))) continue;
      const candidateMoves = buildMovesForEntry(entry, variant, isDoubles, cand, ability);
      if (candidateMoves.length === 4 && isItemSynergistic(cand, entry.species, ability, candidateMoves)) {
        pickedItem = cand;
        moves = candidateMoves;
        break;
      }
    }
    if (!pickedItem) {
      for (const cand of SAFE_FALLBACK_ITEMS) {
        if (usedItems.has(toID(cand))) continue;
        const candidateMoves = buildMovesForEntry(entry, variant, isDoubles, cand, ability);
        if (candidateMoves.length === 4 && isItemSynergistic(cand, entry.species, ability, candidateMoves)) {
          pickedItem = cand;
          moves = candidateMoves;
          break;
        }
      }
    }
    if (!pickedItem || !moves || moves.length < 4) return false;

    usedBaseSpecies.add(baseId);
    usedItems.add(toID(pickedItem));
    chosen.push({
      name: '',
      species: entry.species,
      item: pickedItem,
      ability,
      nature: variant?.nature || entry.nature,
      evs: { hp: 0, atk: 0, def: 0, spa: 0, spd: 0, spe: 0, ...(variant?.evs || entry.evs) },
      ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 },
      moves,
      level: 50,
    });
    return true;
  };

  const useArchetype = Math.random() < 0.95;
  if (useArchetype) {
    const validArchs = archList.filter((a) => isDoubles || !a.doublesOnly);
    const arch = pickWeighted(validArchs);
    for (const slotOptions of arch.slots) {
      for (const tok of shuffle(slotOptions)) {
        const entry = findPoolEntry(tok, pool);
        if (tryAdd(entry)) break;
      }
    }
  }

  const megas = weightedShuffle(pool.filter((s) => s.mega));
  const regulars = weightedShuffle(pool.filter((s) => !s.mega));
  const targetMegas = useArchetype ? 1 : 2;
  let megaCount = chosen.filter((c) => {
    const it = Dex.items.get(c.item);
    return Boolean(it.exists && it.megaStone);
  }).length;

  for (const m of megas) {
    if (chosen.length >= 6 || megaCount >= targetMegas) break;
    if (tryAdd(m)) megaCount += 1;
  }
  for (const r of regulars) {
    if (chosen.length >= 6) break;
    tryAdd(r);
  }
  for (const m of megas) {
    if (chosen.length >= 6) break;
    tryAdd(m);
  }

  const hasDondozo = chosen.some((c) => toID(c.species) === 'dondozo');
  if (!hasDondozo) {
    for (const c of chosen) {
      if (toID(c.species) === 'tatsugiri' && toID(c.ability) === 'commander') {
        c.ability = 'Storm Drain';
      }
    }
  }
  const firstMegaIdx = chosen.findIndex((c) => {
    const it = Dex.items.get(c.item);
    return Boolean(it.exists && it.megaStone);
  });
  if (firstMegaIdx > 2) {
    [chosen[0], chosen[firstMegaIdx]] = [chosen[firstMegaIdx], chosen[0]];
  }
  return Teams.pack(chosen.slice(0, 6));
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
