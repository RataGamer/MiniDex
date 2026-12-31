import { Dex, toID } from '@pkmn/sim';
import { isMegaSpecies } from '../engine/ChampionsFormat.js';

export const TYPE_ES = {
  normal: ['Normal', '#a8a77a'],
  fire: ['Fuego', '#ee8130'],
  water: ['Agua', '#6390f0'],
  electric: ['Eléctrico', '#c9a10f'],
  grass: ['Planta', '#4fa83d'],
  ice: ['Hielo', '#5fbfb8'],
  fighting: ['Lucha', '#c22e28'],
  poison: ['Veneno', '#a33ea1'],
  ground: ['Tierra', '#b08a3c'],
  flying: ['Volador', '#8a74d8'],
  psychic: ['Psíquico', '#f95587'],
  bug: ['Bicho', '#8c9a12'],
  rock: ['Roca', '#9c8a2a'],
  ghost: ['Fantasma', '#735797'],
  dragon: ['Dragón', '#6f35fc'],
  dark: ['Siniestro', '#705746'],
  steel: ['Acero', '#8a8aa8'],
  fairy: ['Hada', '#d685ad'],
  stellar: ['Astral', '#5ce1e6'],
};

export const STATUS_ES = {
  brn: { short: 'QUE', name: 'Quemado', color: '#ff8a4c' },
  par: { short: 'PAR', name: 'Paralizado', color: '#f2d14b' },
  psn: { short: 'ENV', name: 'Envenenado', color: '#c27ee0' },
  tox: { short: 'GRAV', name: 'Grav. envenenado', color: '#c884f5' },
  slp: { short: 'DOR', name: 'Dormido', color: '#9aa8d8' },
  frz: { short: 'CON', name: 'Congelado', color: '#7fd6f0' },
};

export const STAT_SHORT_ES = {
  hp: 'PS',
  atk: 'Atq',
  def: 'Def',
  spa: 'AtE',
  spd: 'DfE',
  spe: 'Vel',
  accuracy: 'Prec',
  evasion: 'Eva',
};

export const STAT_NAME_ES = {
  hp: 'PS',
  atk: 'Ataque',
  def: 'Defensa',
  spa: 'At. Esp.',
  spd: 'Def. Esp.',
  spe: 'Velocidad',
  accuracy: 'Precisión',
  evasion: 'Evasión',
};

export const CAT_ES = {
  Physical: 'Físico',
  Special: 'Especial',
  Status: 'Estado',
};

export const WEATHER_ES = {
  sunnyday: { name: 'Sol intenso', icon: '☀️', color: '#ffb35e' },
  desolateland: { name: 'Sol abrasador', icon: '🔥', color: '#ff7043' },
  raindance: { name: 'Lluvia', icon: '🌧️', color: '#6390f0' },
  primordialsea: { name: 'Diluvio', icon: '⛈️', color: '#4278e8' },
  sandstorm: { name: 'Tormenta arena', icon: '🏜️', color: '#d4b06a' },
  snow: { name: 'Nieve', icon: '❄️', color: '#8ad8f0' },
  snowscape: { name: 'Nieve', icon: '❄️', color: '#8ad8f0' },
  hail: { name: 'Granizo', icon: '🌨️', color: '#7fd6f0' },
  deltastream: { name: 'Turbulencias', icon: '🌪️', color: '#8a74d8' },
};

export const TERRAIN_ES = {
  electricterrain: { name: 'Campo Eléctrico', icon: '⚡', color: '#f2d14b' },
  grassyterrain: { name: 'Campo de Hierba', icon: '🌿', color: '#65c458' },
  psychicterrain: { name: 'Campo Psíquico', icon: '🔮', color: '#f95587' },
  mistyterrain: { name: 'Campo de Niebla', icon: '🌫️', color: '#e69fc4' },
};

export const CONDITION_ES = {
  stealthrock: 'Trampa Rocas',
  spikes: 'Púas',
  toxicspikes: 'Púas Tóxicas',
  stickyweb: 'Red Viscosa',
  reflect: 'Reflejo',
  lightscreen: 'Pantalla de Luz',
  auroraveil: 'Velo Aurora',
  tailwind: 'Viento Afín',
  safeguard: 'Velo Sagrado',
  mist: 'Neblina',
  trickroom: 'Espacio Raro',
  gravity: 'Gravedad',
  magicroom: 'Zona Mágica',
  wonderroom: 'Zona Extraña',
  confusion: 'Confusión',
  substitute: 'Sustituto',
  leechseed: 'Drenadoras',
  taunt: 'Mofa',
  encore: 'Otra Vez',
  disable: 'Anulación',
  yawn: 'Bostezo',
  curse: 'Maldición',
  perishsong: 'Canto Mortal',
  perish: 'Canto Mortal',
  attract: 'Enamorado',
  aquaring: 'Acua Aro',
  ingrain: 'Arraigo',
  focusenergy: 'Foco Energía',
  protect: 'Protección',
  torment: 'Tormento',
  healblock: 'Anticura',
  embargo: 'Embargo',
  saltcure: 'Salazón',
  syrupbomb: 'Bomba Caramelo',
  throatchop: 'Golpe Mordaza',
  smackdown: 'Antiaéreo',
  telekinesis: 'Telequinesis',
  magnetrise: 'Levitón',
  uproar: 'Alboroto',
  trapped: 'Atrapado',
  partiallytrapped: 'Atrapado',
};

export const MOVE_TARGET_ES = {
  normal: { short: 'Elegido', full: 'Elegido', kind: 'single' },
  any: { short: 'Elegido', full: 'Cualquiera', kind: 'single' },
  adjacentFoe: { short: '1 rival', full: '1 rival', kind: 'single' },
  allAdjacentFoes: { short: 'Rivales', full: 'Rivales', kind: 'spread' },
  allAdjacent: { short: 'Todos', full: 'Todos', kind: 'all' },
  all: { short: 'Campo', full: 'Todo el campo', kind: 'field' },
  self: { short: 'Propio', full: 'Propio', kind: 'self' },
  adjacentAlly: { short: 'Aliado', full: 'Aliado', kind: 'ally' },
  adjacentAllyOrSelf: { short: 'Aliado / Propio', full: 'Aliado o propio', kind: 'ally' },
  allies: { short: 'Aliados', full: 'Aliados', kind: 'ally' },
  allySide: { short: 'Campo propio', full: 'Campo propio', kind: 'field' },
  foeSide: { short: 'Campo rival', full: 'Campo rival', kind: 'field' },
  allyTeam: { short: 'Tu equipo', full: 'Tu equipo', kind: 'ally' },
  randomNormal: { short: 'Al azar', full: 'Rival al azar', kind: 'single' },
  scripted: { short: 'Atacante', full: 'Último atacante', kind: 'single' },
};

const REGION_ES = {
  alola: 'Alola',
  galar: 'Galar',
  hisui: 'Hisui',
  paldea: 'Paldea',
};

const FORM_ES = {
  mega: 'Mega',
  megax: 'Mega X',
  megay: 'Mega Y',
  megaz: 'Mega Z',
  gmax: 'Gigamax',
  therian: 'Tótem',
  incarnate: 'Avatar',
  origin: 'Origen',
  altered: 'Modificada',
  sky: 'Cielo',
  land: 'Tierra',
  wash: 'Lavado',
  heat: 'Calor',
  frost: 'Frío',
  fan: 'Ventilador',
  mow: 'Corte',
  attack: 'Ataque',
  defense: 'Defensa',
  speed: 'Velocidad',
  sandy: 'Arena',
  trash: 'Basura',
  black: 'Negro',
  white: 'Blanco',
  resolute: 'Brío',
  aria: 'Lírica',
  pirouette: 'Danza',
  blade: 'Filo',
  shield: 'Escudo',
  unbound: 'Desatado',
  dusk: 'Crepúsculo',
  midnight: 'Noche',
  midday: 'Día',
  dawn: 'Alba',
  rapidstrike: 'Fluido',
  singlestrike: 'Brusco',
  ice: 'Jinete Glacial',
  shadow: 'Jinete Espectral',
  bloodmoon: 'Luna Carmesí',
  wellspring: 'Fuente',
  hearthflame: 'Horno',
  cornerstone: 'Cimiento',
  crowned: 'Espada Suprema',
  male: '♂',
  female: '♀',
  m: '♂',
  f: '♀',
};

export function stageMultiplier(stage) {
  if (!stage) return '×1';
  const mult = stage > 0 ? (2 + stage) / 2 : 2 / (2 - stage);
  return '×' + String(Math.round(mult * 100) / 100).replace('.', ',');
}

export function stageAccuracyMultiplier(stage) {
  if (!stage) return '×1';
  const mult = stage > 0 ? (3 + stage) / 3 : 3 / (3 - stage);
  return '×' + String(Math.round(mult * 100) / 100).replace('.', ',');
}

export function statRangeAtLevel(base, level, isHp = false) {
  if (isHp) {
    if (base === 1) return [1, 1];
    const min = Math.floor((2 * base * level) / 100) + level + 10;
    const max = Math.floor(((2 * base + 31 + 63) * level) / 100) + level + 10;
    return [min, max];
  }
  const min = Math.floor((Math.floor((2 * base * level) / 100) + 5) * 0.9);
  const max = Math.floor((Math.floor(((2 * base + 31 + 63) * level) / 100) + 5) * 1.1);
  return [min, max];
}

export class SpanishDex {
  constructor(bridge) {
    this.bridge = bridge || window.__MINIDEX__;
    this.maps = {
      pokemon: new Map(),
      movimiento: new Map(),
      habilidad: new Map(),
      objeto: new Map(),
    };
    this.ready = false;
    this._richCache = new Map();
    this._listeners = new Set();
    this.initPromise = this._buildMaps();
  }

  onReady(fn) {
    if (this.ready) fn();
    else this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  async _buildMaps() {
    try {
      await this.bridge?.idxP;
      const NAMES = this.bridge?.NAMES;
      if (NAMES) {
        for (const kind of ['pokemon', 'movimiento', 'habilidad', 'objeto']) {
          const table = NAMES[kind];
          if (!table) continue;
          const map = this.maps[kind];
          for (const entry of Object.values(table)) {
            if (!entry?.en) continue;
            const id = toID(entry.en);
            if (!id) continue;
            if (!map.has(id) || (entry.id < 10000 && map.get(id).id >= 10000)) {
              map.set(id, entry);
            }
          }
        }
      }
    } catch (err) {
      console.warn('SpanishDex no pudo leer nombres de MiniDex:', err);
    } finally {
      this.ready = true;
      const listeners = [...this._listeners];
      this._listeners.clear();
      for (const fn of listeners) {
        try {
          fn();
        } catch (err) {
          console.warn('SpanishDex onReady error:', err);
        }
      }
    }
  }

  typeInfo(typeName) {
    const key = String(typeName || 'normal').toLowerCase();
    return Object.hasOwn(TYPE_ES, key) ? TYPE_ES[key] : [typeName || 'Normal', '#888'];
  }

  typeName(typeName) {
    return this.typeInfo(typeName)[0];
  }

  speciesEntry(nameOrId) {
    const sp = Dex.species.get(nameOrId);
    const fullId = toID(sp.name || nameOrId);
    const direct = this.maps.pokemon.get(fullId);
    if (direct) return direct;
    const baseId = toID(sp.baseSpecies || nameOrId);
    return this.maps.pokemon.get(baseId) || null;
  }

  speciesName(nameOrId) {
    const sp = Dex.species.get(nameOrId);
    const rawName = sp.exists ? sp.name : String(nameOrId || '');
    const fullId = toID(rawName);
    const direct = this.maps.pokemon.get(fullId);
    if (direct) return direct.es;

    const baseId = toID(sp.baseSpecies || rawName);
    const baseEntry = this.maps.pokemon.get(baseId);
    const baseEs = baseEntry?.es || sp.baseSpecies || rawName;
    if (!sp.forme) return baseEs;

    const formeId = toID(sp.forme);
    if (Object.hasOwn(REGION_ES, formeId)) return `${baseEs} de ${REGION_ES[formeId]}`;
    if (isMegaSpecies(sp) || formeId.includes('mega')) {
      if (formeId.endsWith('megax')) return `Mega-${baseEs} X`;
      if (formeId.endsWith('megay')) return `Mega-${baseEs} Y`;
      if (formeId.endsWith('megaz')) return `Mega-${baseEs} Z`;
      return `Mega-${baseEs}`;
    }
    if (formeId === 'gmax') return `${baseEs} Gigamax`;
    if (formeId === 'crowned' && baseId === 'zamazenta') return `${baseEs} (Escudo Supremo)`;
    if ((formeId === 'ice' || formeId === 'shadow') && baseId !== 'calyrex') {
      const tLabel = Object.hasOwn(TYPE_ES, formeId) ? TYPE_ES[formeId][0] : sp.forme;
      return `${baseEs} (${tLabel})`;
    }
    const mapped = Object.hasOwn(FORM_ES, formeId) ? FORM_ES[formeId] : null;
    if (mapped) return `${baseEs} (${mapped})`;
    return `${baseEs} (${sp.forme})`;
  }

  moveName(nameOrId) {
    if (!nameOrId) return '';
    const rawId = toID(nameOrId);
    if (rawId === 'recharge') return 'Recargar';
    if (rawId === 'fight') return 'Luchar';
    const normId = /^return\d+$/.test(rawId)
      ? 'return'
      : /^frustration\d+$/.test(rawId)
        ? 'frustration'
        : nameOrId;
    const mv = Dex.moves.get(normId);
    const id = mv.id || toID(normId);
    return this.maps.movimiento.get(id)?.es || mv.name || String(nameOrId || '');
  }

  abilityName(nameOrId) {
    if (!nameOrId) return '';
    const ab = Dex.abilities.get(nameOrId);
    const id = ab.id || toID(nameOrId);
    return this.maps.habilidad.get(id)?.es || ab.name || String(nameOrId || '');
  }

  itemName(nameOrId) {
    const it = Dex.items.get(nameOrId);
    const id = it.id || toID(nameOrId);
    const mapped = this.maps.objeto.get(id)?.es;
    if (mapped) return mapped;
    const raw = it.name || String(nameOrId || '');
    if (it.megaStone) {
      return raw.replace(/ite(\s+[XYZ])?$/i, (_, suf) => `ita${suf || ''}`);
    }
    return raw;
  }

  conditionName(raw) {
    if (!raw) return '';
    const clean = String(raw).replace(/^(move|ability|item):\s*/i, '').trim();
    const id = toID(clean);
    if (Object.hasOwn(CONDITION_ES, id)) return CONDITION_ES[id];
    if (Object.hasOwn(WEATHER_ES, id)) return WEATHER_ES[id].name;
    if (Object.hasOwn(TERRAIN_ES, id)) return TERRAIN_ES[id].name;
    if (Dex.moves.get(id).exists) return this.moveName(id);
    if (Dex.abilities.get(id).exists) return this.abilityName(id);
    if (Dex.items.get(id).exists) return this.itemName(id);
    return clean;
  }

  fromLabel(fromRaw) {
    if (!fromRaw) return '';
    if (fromRaw.startsWith('ability: ')) return this.abilityName(fromRaw.slice(9));
    if (fromRaw.startsWith('item: ')) return this.itemName(fromRaw.slice(6));
    if (fromRaw.startsWith('move: ')) return this.moveName(fromRaw.slice(6));
    if (fromRaw === 'brn') return 'la quemadura';
    if (fromRaw === 'psn' || fromRaw === 'tox') return 'el veneno';
    if (fromRaw === 'Recoil') return 'retroceso';
    if (fromRaw === 'stealthrock') return 'Trampa Rocas';
    if (fromRaw === 'spikes') return 'las Púas';
    return this.conditionName(fromRaw);
  }

  effectiveness(moveType, targetTypes) {
    if (!moveType || !targetTypes?.length) return 1;
    const t = Dex.types.get(moveType);
    if (!t.exists) return 1;
    let mult = 1;
    for (const defTypeRaw of targetTypes) {
      const defType = Dex.types.get(defTypeRaw);
      if (!defType.exists) continue;
      if (!Dex.getImmunity(t.name, defType.name)) return 0;
      const eff = Dex.getEffectiveness(t.name, defType.name);
      if (eff > 0) mult *= 2 ** eff;
      else if (eff < 0) mult *= 0.5 ** (-eff);
    }
    return mult;
  }

  moveEffectiveness(mvOrId, targetTypes, attacker = null) {
    const mv = typeof mvOrId === 'string' ? Dex.moves.get(mvOrId) : mvOrId;
    if (!mv?.exists || !targetTypes?.length) return 1;
    let moveType = mv.type || 'Normal';
    if (mv.id === 'terablast' && attacker?.terastallized && attacker.teraType && attacker.teraType !== 'Stellar') {
      moveType = attacker.teraType;
    }
    if (mv.id === 'freezedry') {
      let mult = 1;
      for (const dt of targetTypes) {
        const name = Dex.types.get(dt).name || dt;
        mult *= name === 'Water' ? 2 : this.effectiveness('Ice', [name]);
      }
      return mult;
    }
    if (mv.id === 'flyingpress') {
      return this.effectiveness('Fighting', targetTypes) * this.effectiveness('Flying', targetTypes);
    }
    if (mv.id === 'thousandarrows') {
      let mult = 1;
      for (const dt of targetTypes) {
        const name = Dex.types.get(dt).name || dt;
        mult *= name === 'Flying' ? 1 : this.effectiveness('Ground', [name]);
      }
      return mult;
    }
    return this.effectiveness(moveType, targetTypes);
  }

  effectivenessBadge(mult) {
    if (mult === 0) return { label: 'Inmune ×0', cls: 'eff-0' };
    if (mult >= 4) return { label: 'Supereficaz ×4', cls: 'eff-4' };
    if (mult >= 2) return { label: 'Supereficaz ×2', cls: 'eff-2' };
    if (mult <= 0.25) return { label: 'Poco eficaz ×¼', cls: 'eff-q' };
    if (mult <= 0.5) return { label: 'Poco eficaz ×½', cls: 'eff-h' };
    return { label: 'Normal ×1', cls: 'eff-1' };
  }

  _dedupeUrls(list) {
    const out = [];
    const seen = new Set();
    for (const u of list) {
      if (u && !seen.has(u)) {
        seen.add(u);
        out.push(u);
      }
    }
    return out;
  }

  _spriteContext(speciesName) {
    const sp = Dex.species.get(speciesName);
    const num = sp.num || 0;
    const fullId = toID(sp.name || speciesName);
    const direct = this.maps.pokemon.get(fullId);
    const entry = direct || this.speciesEntry(speciesName);
    const hasForme = Boolean(sp.forme);
    const isUnmappedForme = hasForme && !direct;
    const isNewMega = isUnmappedForme || (isMegaSpecies(sp) && !direct);
    const sid = sp.spriteid || fullId;
    const baseSp = Dex.species.get(sp.baseSpecies || sp.name || speciesName);
    const baseSid = baseSp.spriteid || toID(sp.baseSpecies || speciesName);
    const baseEntry = this.maps.pokemon.get(toID(sp.baseSpecies || speciesName));
    const apiId = isUnmappedForme ? 0 : (direct?.id || (!hasForme ? (entry?.id || num) : 0));
    const baseApiId = baseEntry?.id || num;
    return { sp, num, fullId, direct, entry, isNewMega, sid, baseSid, apiId, baseApiId };
  }

  spriteUrl(speciesName, { side = 'front', shiny = false } = {}) {
    const { isNewMega, sid, baseSid, apiId, baseApiId } = this._spriteContext(speciesName);
    const sd = 'https://play.pokemonshowdown.com/sprites/';
    const pk = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
    const sdShiny = shiny ? '-shiny' : '';
    const pkShiny = shiny ? 'shiny/' : '';

    const chain = [];
    if (side === 'back') {

      if (!isNewMega && apiId) chain.push(`${pk}other/showdown/back/${pkShiny}${apiId}.gif`);
      chain.push(`${sd}ani-back${sdShiny}/${sid}.gif`);

      chain.push(`${sd}gen5-back${sdShiny}/${sid}.png`);
      if (!isNewMega && apiId) chain.push(`${pk}back/${pkShiny}${apiId}.png`);

      chain.push(`${sd}ani${sdShiny}/${sid}.gif`);
      if (!isNewMega && apiId) chain.push(`${pk}other/showdown/${pkShiny}${apiId}.gif`);

      chain.push(`${sd}gen5${sdShiny}/${sid}.png`);
      chain.push(`${sd}home${sdShiny}/${sid}.png`);
      chain.push(`${sd}dex/${sid}.png`);
      if (!isNewMega && apiId) {
        chain.push(`${pk}${pkShiny}${apiId}.png`);
        chain.push(`${pk}other/official-artwork/${pkShiny}${apiId}.png`);
      }

      if (shiny) {
        chain.push(`${sd}ani-back/${sid}.gif`);
        chain.push(`${sd}gen5-back/${sid}.png`);
        chain.push(`${sd}ani/${sid}.gif`);
        chain.push(`${sd}gen5/${sid}.png`);
        chain.push(`${sd}home/${sid}.png`);
        chain.push(`${sd}dex/${sid}.png`);
      }

      if (baseSid && baseSid !== sid) {
        chain.push(`${sd}ani-back/${baseSid}.gif`);
        chain.push(`${sd}ani/${baseSid}.gif`);
      }
      if (baseApiId) {
        chain.push(`${pk}${baseApiId}.png`);
        chain.push(`${pk}other/official-artwork/${baseApiId}.png`);
      }
    } else {

      if (!isNewMega && apiId) chain.push(`${pk}other/showdown/${pkShiny}${apiId}.gif`);
      chain.push(`${sd}ani${sdShiny}/${sid}.gif`);

      chain.push(`${sd}gen5${sdShiny}/${sid}.png`);
      chain.push(`${sd}home${sdShiny}/${sid}.png`);
      chain.push(`${sd}dex/${sid}.png`);
      if (!isNewMega && apiId) {
        chain.push(`${pk}${pkShiny}${apiId}.png`);
        chain.push(`${pk}other/official-artwork/${pkShiny}${apiId}.png`);
      }

      if (shiny) {
        chain.push(`${sd}ani/${sid}.gif`);
        chain.push(`${sd}gen5/${sid}.png`);
        chain.push(`${sd}home/${sid}.png`);
        chain.push(`${sd}dex/${sid}.png`);
      }

      if (baseApiId) {
        chain.push(`${pk}other/showdown/${baseApiId}.gif`);
        chain.push(`${pk}${baseApiId}.png`);
        chain.push(`${pk}other/official-artwork/${baseApiId}.png`);
      }
    }

    const deduped = this._dedupeUrls(chain);
    return {
      primary: deduped[0] || '',
      fallback: deduped[1] || '',
      artFallback: deduped[2] || '',
      chain: deduped,
    };
  }

  staticSpriteChain(speciesName, { shiny = false } = {}) {
    const { isNewMega, sid, baseApiId, apiId } = this._spriteContext(speciesName);
    const sd = 'https://play.pokemonshowdown.com/sprites/';
    const pk = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';
    const sdShiny = shiny ? '-shiny' : '';
    const pkShiny = shiny ? 'shiny/' : '';

    const chain = [];

    if (!isNewMega && apiId) chain.push(`${pk}${pkShiny}${apiId}.png`);
    chain.push(`${sd}gen5${sdShiny}/${sid}.png`);
    chain.push(`${sd}dex/${sid}.png`);
    chain.push(`${sd}home${sdShiny}/${sid}.png`);

    chain.push(`${sd}ani${sdShiny}/${sid}.gif`);
    if (!isNewMega && apiId) chain.push(`${pk}other/official-artwork/${pkShiny}${apiId}.png`);
    if (shiny) {
      chain.push(`${sd}gen5/${sid}.png`);
      chain.push(`${sd}dex/${sid}.png`);
      chain.push(`${sd}home/${sid}.png`);
      chain.push(`${sd}ani/${sid}.gif`);
    }

    if (baseApiId) {
      chain.push(`${pk}${baseApiId}.png`);
      chain.push(`${pk}other/official-artwork/${baseApiId}.png`);
    }
    return this._dedupeUrls(chain);
  }

  miniIconUrl(speciesName) {
    const { isNewMega, sid, apiId, baseApiId } = this._spriteContext(speciesName);
    const sd = 'https://play.pokemonshowdown.com/sprites/';
    const pk = 'https://raw.githubusercontent.com/PokeAPI/sprites/master/sprites/pokemon/';

    const chain = [];
    if (isNewMega) {
      chain.push(`${sd}gen5/${sid}.png`);
      chain.push(`${sd}dex/${sid}.png`);
      chain.push(`${sd}ani/${sid}.gif`);
      chain.push(`${sd}home/${sid}.png`);
      if (baseApiId > 0 && baseApiId <= 905) chain.push(`${pk}versions/generation-viii/icons/${baseApiId}.png`);
      if (baseApiId > 0) {
        chain.push(`${pk}${baseApiId}.png`);
        chain.push(`${pk}other/official-artwork/${baseApiId}.png`);
      }
    } else {
      if (apiId > 0 && apiId <= 905) chain.push(`${pk}versions/generation-viii/icons/${apiId}.png`);
      if (apiId > 0) chain.push(`${pk}${apiId}.png`);
      chain.push(`${sd}gen5/${sid}.png`);
      chain.push(`${sd}dex/${sid}.png`);
      chain.push(`${sd}ani/${sid}.gif`);
      if (apiId > 0) chain.push(`${pk}other/official-artwork/${apiId}.png`);
    }

    const deduped = this._dedupeUrls(chain);
    return {
      primary: deduped[0] || '',
      fallback: deduped[1] || '',
      artFallback: deduped[2] || '',
      chain: deduped,
    };
  }

  async fetchRichInfo(kind, nameOrId) {
    const rawId = toID(nameOrId);
    const normKey = kind === 'move'
      ? (/^return\d+$/.test(rawId) ? 'return' : /^frustration\d+$/.test(rawId) ? 'frustration' : (Dex.moves.get(rawId).id || rawId))
      : kind === 'ability'
        ? (Dex.abilities.get(rawId).id || rawId)
        : kind === 'item'
          ? (Dex.items.get(rawId).id || rawId)
          : rawId;
    const idKey = `${kind}:${normKey}`;
    if (this._richCache.has(idKey)) return this._richCache.get(idKey);

    const p = (async () => {
      await this.initPromise;
      const b = this.bridge;
      if (!b?.api) return null;

      let entry = null;
      let endpoint = null;
      if (kind === 'move') {
        entry = this.maps.movimiento.get(normKey);
        endpoint = entry ? `move/${entry.id}` : null;
      } else if (kind === 'ability') {
        entry = this.maps.habilidad.get(normKey);
        endpoint = entry ? `ability/${entry.id}` : null;
      } else if (kind === 'item') {
        entry = this.maps.objeto.get(normKey);
        endpoint = entry ? `item/${entry.id}` : null;
      }
      if (!endpoint) return null;

      const data = await b.api(endpoint);
      if (!data) return null;

      let desc = '';
      let pillsHtml = '';
      if (kind === 'move') {
        desc = b.ftg?.(data.flavor_text_entries, 9) || b.en?.(data.effect_entries, 'short_effect') || '';
        desc = desc.replace(/\$effect_chance/g, data.effect_chance ?? '');
        pillsHtml = b.detalles?.(data, 9) || '';
      } else if (kind === 'ability') {
        const tx = b.en?.(data.effect_entries) || '';
        desc = b.flavor?.(data.flavor_text_entries, 9) || tx;
        pillsHtml = b.detAb?.(tx, data.name, 9) || '';
      } else if (kind === 'item') {
        const richDesc = b.flavor?.(data.flavor_text_entries, 9) || '';
        const pillsHtml = b.detObj?.(data) || '';
        desc = richDesc || (pillsHtml ? '' : b.en?.(data.effect_entries, 'short_effect') || '');
        return { desc: desc.trim(), pillsHtml };
      }
      return { desc: desc.trim(), pillsHtml };
    })().catch(() => {
      this._richCache.delete(idKey);
      return null;
    });

    this._richCache.set(idKey, p);
    return p;
  }
}
