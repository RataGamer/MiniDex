import { Dex, toID } from '@pkmn/sim';
import { isMegaSpecies } from './ChampionsFormat.js';

const EXTENDER_ITEMS = {
  sunnyday: 'heatrock',
  raindance: 'damprock',
  sandstorm: 'smoothrock',
  snow: 'icyrock',
  snowscape: 'icyrock',
  hail: 'icyrock',
  electricterrain: 'terrainextender',
  grassyterrain: 'terrainextender',
  psychicterrain: 'terrainextender',
  mistyterrain: 'terrainextender',
  reflect: 'lightclay',
  lightscreen: 'lightclay',
  auroraveil: 'lightclay',
};

const PERMANENT_WEATHER = new Set(['desolateland', 'primordialsea', 'deltastream']);
const FIXED_DURATION = {
  trickroom: 5,
  gravity: 5,
  magicroom: 5,
  wonderroom: 5,
  safeguard: 5,
  mist: 5,
  tailwind: 4,
};

export const PARTIAL_TRAPPING_MOVES = new Set([
  'bind',
  'wrap',
  'firespin',
  'clamp',
  'whirlpool',
  'sandtomb',
  'magmastorm',
  'infestation',
  'snaptrap',
  'thundercage',
]);

const VOLATILE_DURATION = {
  partiallytrapped: { min: 4, max: 5, extender: 'gripclaw', extended: 7 },
  taunt: { min: 3, max: 3 },
  encore: { min: 3, max: 3 },
  disable: { min: 4, max: 4 },
  healblock: { min: 5, max: 5 },
  embargo: { min: 5, max: 5 },
  throatchop: { min: 2, max: 2 },
  magnetrise: { min: 5, max: 5 },
  telekinesis: { min: 3, max: 3 },
  syrupbomb: { min: 3, max: 3 },
  yawn: { min: 2, max: 2 },
  confusion: { min: 2, max: 5 },
  uproar: { min: 3, max: 3 },
};

const HIDDEN_VOLATILES = new Set([
  'commanding',
  'commanded',
  'typechange',
  'dynamax',
  'fall',
  'futuremove',
  'protect',
  'kingsshield',
  'spikyshield',
  'banefulbunker',
  'obstruct',
  'silkstrap',
  'silktrap',
  'burningbulwark',
  'endure',
  'mustrecharge',
  'lockedmove',
  'twoturnmove',
  'rollout',
  'iceball',
  'charge',
  'roost',
  'gastroacid',
  'tarshot',
  'electrify',
  'powder',
  'laserfocus',
  'stockpile',
  'defensecurl',
  'minimize',
  'flashfire',
  'slowstart',
  'truant',
  'imprison',
  'grudge',
  'destinybond',
  'rage',
  'bide',
  'focuspunch',
  'shelltrap',
  'beakblast',
  'snatch',
  'magiccoat',
  'followme',
  'ragepowder',
  'spotlight',
  'helpinghand',
  'foresight',
  'miracleeye',
  'odorsleuth',
  'nightmare',
  'telekinesis',
  'noretreat',
  'octolock',
  'glaiverush',
]);

const TRAP_OR_HARM_VOLATILES = new Set([
  'partiallytrapped',
  'leechseed',
  'saltcure',
  'curse',
  'perish',
  'taunt',
  'encore',
  'disable',
  'throatchop',
  'healblock',
  'embargo',
  'torment',
  'yawn',
  'confusion',
  'syrupbomb',
  'attract',
]);

export function formatVolatileChips(poke, dex) {
  if (!poke?.volatiles || !poke.volatiles.size) return '';
  const chips = [];
  for (const v of poke.volatiles.values()) {
    if (!v || !v.id) continue;
    if (HIDDEN_VOLATILES.has(v.id)) continue;
    if (/^(protosynthesis|quarkdrive)(atk|def|spa|spd|spe)$/.test(v.id)) continue;
    const label = dex ? dex.conditionName(v.name || v.id) : (v.name || v.id);
    if (!label) continue;
    let dur = '';
    if (v.minLeft != null && v.maxLeft != null) {
      dur = v.minLeft === v.maxLeft ? ` ${v.minLeft} t.` : ` ${v.minLeft}–${v.maxLeft} t.`;
    }
    const isTrap = Boolean(v.isTrap || TRAP_OR_HARM_VOLATILES.has(v.id));
    const safeLabel = String(label).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    chips.push(`<span class="bt-bchip vol${isTrap ? ' trap' : ''}">${safeLabel}${dur}</span>`);
  }
  return chips.join('');
}

export function normalizeMoveId(raw) {
  const id = toID(raw || '');
  if (/^return\d+$/.test(id)) return 'return';
  if (/^frustration\d+$/.test(id)) return 'frustration';
  return id;
}

function createEmptyBoosts() {
  return { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, accuracy: 0, evasion: 0 };
}

function createSideState(id, name = '') {
  return {
    id,
    name,
    pokemon: [],
    preview: [],
    active: [null],
    conditions: {},
    totalPokemon: 6,
  };
}

function createPokemonState(sideId) {
  return {
    side: sideId,
    slot: null,
    ident: '',
    name: '',
    species: '',
    speciesId: '',
    level: 100,
    gender: '',
    shiny: false,
    teraType: null,
    teraRevealed: false,
    terastallized: false,
    isMega: false,
    hp: 100,
    maxhp: 100,
    hpPercent: 100,
    hpExact: false,
    fainted: false,
    status: '',
    statusTurns: 0,
    boosts: createEmptyBoosts(),
    volatiles: new Map(),
    ability: null,
    abilityId: null,
    baseAbility: null,
    item: null,
    itemId: null,
    itemConsumed: false,
    lastItemAction: null,
    moves: [],
    stats: null,
    revealed: false,
    active: false,
    commanding: false,
    commanded: false,
    commandedTarget: null,
    typesOverride: null,
    transformedSpecies: null,
    disguisedAs: null,
    damageDealt: 0,
    kos: 0,
  };
}

export function parseDetails(details = '') {
  const parts = details.split(',').map((s) => s.trim());
  const rawSpecies = parts[0] || 'Unknown';
  let level = 100;
  let gender = '';
  let shiny = false;
  let teraType = null;

  for (let i = 1; i < parts.length; i++) {
    const p = parts[i];
    if (/^L\d+$/.test(p)) level = parseInt(p.slice(1), 10);
    else if (p === 'M' || p === 'F') gender = p;
    else if (p === 'shiny') shiny = true;
    else if (p.startsWith('tera:')) teraType = p.slice(5);
  }

  return {
    species: rawSpecies,
    speciesId: toID(rawSpecies),
    level,
    gender,
    shiny,
    teraType,
  };
}

export function parseIdent(ident = '') {
  const m = /^(p[1-4])([a-z]?):\s*(.+)$/.exec(ident.trim());
  if (!m) return { side: null, pos: null, hasPos: false, slotIndex: 0, name: ident.trim() };
  return {
    side: m[1],
    pos: m[2] || 'a',
    hasPos: Boolean(m[2]),
    slotIndex: m[2] ? m[2].charCodeAt(0) - 97 : 0,
    name: m[3].trim(),
  };
}

export function parseCondition(cond = '') {
  const trimmed = String(cond || '').trim();
  if (!trimmed || trimmed === '0 fnt') {
    return { hp: 0, maxhp: 100, hpPercent: 0, fainted: true, status: '', hpExact: false };
  }
  const [hpPart, statusPart = ''] = trimmed.split(/\s+/);
  if (hpPart === '0') {
    return { hp: 0, maxhp: 100, hpPercent: 0, fainted: true, status: '', hpExact: false };
  }
  const [curStr, maxStr] = hpPart.split('/');
  const hp = Number(curStr) || 0;
  const maxhp = Number(maxStr) || 100;
  const hpPercent = maxhp > 0 ? Math.max(0, Math.min(100, (hp / maxhp) * 100)) : 0;
  const hpExact = maxhp !== 100;
  return {
    hp,
    maxhp,
    hpPercent,
    fainted: hp <= 0,
    status: statusPart.toLowerCase(),
    hpExact,
  };
}

function parseTags(parts) {
  const tags = {};
  for (const raw of parts) {
    if (!raw) continue;
    if (raw.startsWith('[from] ')) tags.from = raw.slice(7).trim();
    else if (raw.startsWith('[of] ')) tags.of = raw.slice(5).trim();
    else if (raw.startsWith('[still]')) tags.still = true;
    else if (raw.startsWith('[silent]')) tags.silent = true;
    else if (raw.startsWith('[miss]')) tags.miss = true;
    else if (raw.startsWith('[weak]')) tags.weak = true;
    else if (raw.startsWith('[spread]')) tags.spread = raw.slice(8).trim();
    else if (raw.startsWith('[notarget]')) tags.notarget = true;
    else if (raw.startsWith('[zeffect]')) tags.zeffect = true;
    else if (raw.startsWith('[eat]')) tags.eat = true;
    else if (raw.startsWith('[fail]')) tags.fail = true;
    else if (raw.startsWith('[msg]')) tags.msg = true;
    else if (raw.startsWith('[anim]')) tags.anim = raw.slice(7).trim();
  }
  return tags;
}

const ENTRY_FIELDS = ['hp', 'maxhp', 'hpPercent', 'hpExact', 'fainted', 'status', 'statusTurns', 'terastallized', 'teraType', 'teraRevealed', 'item', 'itemId', 'itemConsumed', 'ability', 'abilityId', 'damageDealt', 'kos'];

function takeEntrySnapshot(p) {
  const snap = { moves: p.moves.map((m) => ({ ...m })) };
  for (const key of ENTRY_FIELDS) snap[key] = p[key];
  return snap;
}

const DELAYED_MOVES = new Set(['futuresight', 'doomdesire']);

export class BattleState {
  constructor(mySide = 'p1') {
    this.mySide = mySide;
    this.foeSide = mySide === 'p1' ? 'p2' : 'p1';
    this.gametype = 'singles';
    this.gen = 9;
    this.tier = '';
    this.terastalDisabled = false;
    this.turn = 0;
    this.weather = null;
    this.terrain = null;
    this.pseudoWeather = new Map();
    this.sides = {
      p1: createSideState('p1', 'Jugador'),
      p2: createSideState('p2', 'Bot MiniDex'),
    };
    this.request = null;
    this.requestSeq = 0;
    this.waiting = false;
    this.pickedTeamSize = null;
    this.started = false;
    this.ended = false;
    this.winner = null;
    this.winnerSide = null;
    this.error = null;
    this.turns = [];
    this.lastEventMeta = null;
    this.lastMoveContext = null;
    this._hitSource = null;
    this._harmBy = new WeakMap();
    this._koBy = new WeakMap();
    this._hazardBy = new Map();
    this._weatherBy = null;
    this.pendingAnimEvents = [];
    this._listeners = new Set();
    this._ensureTurnBucket(0);
  }

  subscribe(fn) {
    this._listeners.add(fn);
    return () => this._listeners.delete(fn);
  }

  _emit() {
    for (const fn of this._listeners) fn(this);
  }

  _ensureTurnBucket(turn) {
    let bucket = this.turns.find((t) => t.turn === turn);
    if (!bucket) {
      bucket = { turn, events: [] };
      this.turns.push(bucket);
    }
    return bucket;
  }

  _pushEvent(event) {
    const bucket = this._ensureTurnBucket(this.turn);
    bucket.events.push(event);
  }

  _clearCommanderLink(side, leftPoke) {
    if (!leftPoke) return;
    const wasCommanded = Boolean(leftPoke.commanded);
    const wasCommanding = Boolean(leftPoke.commanding);
    leftPoke.commanding = false;
    leftPoke.commanded = false;
    leftPoke.commandedTarget = null;
    if (!side?.active) return;
    if (wasCommanded) {
      for (const ally of side.active) {
        if (ally && ally !== leftPoke && ally.commanding) {
          ally.commanding = false;
          ally.commandedTarget = null;
          ally.volatiles.delete('commanding');
        }
      }
    }
    if (wasCommanding) {
      for (const ally of side.active) {
        if (ally && ally !== leftPoke && ally.commanded) {
          ally.commanded = false;
          ally.volatiles.delete('commanded');
        }
      }
    }
  }

  _getSide(sideId) {
    return this.sides[sideId] || this.sides.p1;
  }

  _findPokemon(ident, detailsStr = null) {
    const parsed = parseIdent(ident);
    if (!parsed.side) return null;
    const side = this._getSide(parsed.side);
    const det = detailsStr ? parseDetails(detailsStr) : null;

    if (parsed.hasPos) {
      const activeAtSlot = side.active[parsed.slotIndex];
      if (
        activeAtSlot &&
        (activeAtSlot.name === parsed.name || activeAtSlot.disguisedAs === parsed.name || (det && activeAtSlot.speciesId === det.speciesId))
      ) {
        return activeAtSlot;
      }
    }

    if (det) {
      const bySpecies = side.pokemon.find(
        (p) => p.speciesId === det.speciesId && p.name === parsed.name
      );
      if (bySpecies) return bySpecies;
      const byBase = side.pokemon.find((p) => p.speciesId === det.speciesId);
      if (byBase) return byBase;
    }

    const byName = side.pokemon.find((p) => p.name === parsed.name);
    if (byName) return byName;

    const p = createPokemonState(parsed.side);
    p.ident = ident;
    p.name = parsed.name;
    if (det) {
      Object.assign(p, det);
    } else {
      p.species = parsed.name;
      p.speciesId = toID(parsed.name);
    }
    p.slot = side.pokemon.length;
    side.pokemon.push(p);
    return p;
  }

  _syncFromRequest(req) {
    this.error = null;
    this.request = req;
    this.requestSeq += 1;
    this.waiting = Boolean(req?.wait);

    if (req?.side) {
      const rawSideId = req.side.id;
      const sideId = (rawSideId === 'p1' || rawSideId === 'p2') ? rawSideId : this.mySide;
      this.mySide = sideId;
      this.foeSide = sideId === 'p1' ? 'p2' : 'p1';
      const side = this._getSide(sideId);
      if (req.side.name) side.name = String(req.side.name).slice(0, 40);

      const existingByKey = new Map();
      const existingByName = new Map();
      for (const ep of side.pokemon) {
        existingByKey.set(`${ep.name}|${ep.speciesId}`, ep);
        if (ep.name && !existingByName.has(ep.name)) existingByName.set(ep.name, ep);
      }

      const nextList = req.side.pokemon.map((rp, idx) => {
        const det = parseDetails(rp.details);
        const ident = parseIdent(rp.ident);
        const key = `${ident.name}|${det.speciesId}`;
        const prev = side.pokemon[idx]?.speciesId === det.speciesId
          ? side.pokemon[idx]
          : existingByKey.get(key) || existingByName.get(ident.name) || createPokemonState(sideId);

        const cond = parseCondition(rp.condition);
        prev.side = sideId;
        prev.slot = idx;
        prev.ident = rp.ident;
        prev.name = ident.name;
        prev.species = det.species;
        prev.speciesId = det.speciesId;
        prev.level = det.level;
        prev.gender = det.gender;
        prev.shiny = det.shiny;
        if (this.terastalDisabled) {
          prev.teraType = null;
        } else {
          if (det.teraType) prev.teraType = det.teraType;
          if (rp.teraType) prev.teraType = rp.teraType;
          if (rp.terastallized) {
            prev.terastallized = true;
            prev.teraRevealed = true;
            prev.teraType = rp.terastallized;
          }
        }
        if (isMegaSpecies(det.species)) {
          prev.isMega = true;
        }
        prev.hp = cond.hp;
        if (cond.fainted && prev.maxhp > 100) {

        } else {
          prev.maxhp = cond.maxhp;
        }
        prev.hpPercent = cond.hpPercent;
        prev.hpExact = true;
        prev.fainted = cond.fainted;
        prev.status = cond.status;
        if (rp.stats && typeof rp.stats === 'object') {
          const cleanStats = {};
          for (const k of ['atk', 'def', 'spa', 'spd', 'spe']) {
            const n = Number(rp.stats[k]);
            cleanStats[k] = Number.isFinite(n) ? Math.max(0, Math.round(n)) : 0;
          }
          prev.stats = cleanStats;
        }
        prev.active = Boolean(rp.active);
        prev.reviving = Boolean(rp.reviving);
        const nowCmd = Boolean(rp.commanding);
        prev.commanding = nowCmd;
        if (nowCmd) {
          if (!prev.volatiles.has('commanding')) {
            prev.volatiles.set('commanding', { id: 'commanding', name: 'Comandar', extra: null });
          }
        } else {
          prev.volatiles.delete('commanding');
          prev.commandedTarget = null;
        }
        prev.revealed = true;

        if (rp.baseAbility) {
          const ab = Dex.abilities.get(rp.baseAbility);
          prev.baseAbility = ab.name || rp.baseAbility;
          if (!prev.ability) {
            prev.ability = prev.baseAbility;
            prev.abilityId = ab.id || toID(rp.baseAbility);
          }
        }
        if (rp.ability) {
          const ab = Dex.abilities.get(rp.ability);
          prev.ability = ab.name || rp.ability;
          prev.abilityId = ab.id || toID(rp.ability);
        }
        if (rp.item) {
          const it = Dex.items.get(rp.item);
          prev.item = it.name || rp.item;
          prev.itemId = it.id || toID(rp.item);
          prev.itemConsumed = false;
        } else if (!prev.itemConsumed && prev.item && rp.item === '') {
          prev.item = null;
          prev.itemId = null;
        }

        if (Array.isArray(rp.moves)) {
          const existingMoves = new Map(prev.moves.map((m) => [m.id, m]));
          prev.moves = rp.moves.map((mStr) => {
            const normId = normalizeMoveId(mStr);
            const mv = Dex.moves.get(normId);
            const id = mv.id || normId;
            const ex = existingMoves.get(id);
            return ex || {
              id,
              name: mv.name || mStr,
              pp: mv.pp ?? null,
              maxpp: mv.pp ?? null,
              disabled: false,
            };
          });
        }

        return prev;
      });

      side.pokemon = nextList;
      side.totalPokemon = nextList.length;

      if ((Array.isArray(req.active) && req.active.length > 1) || (Array.isArray(req.forceSwitch) && req.forceSwitch.length > 1)) {
        this.gametype = 'doubles';
        if (this.sides.p1.active.length < 2) this.sides.p1.active.push(null);
        if (this.sides.p2.active.length < 2) this.sides.p2.active.push(null);
      }

      const activeCount = this.gametype === 'doubles' ? 2 : 1;
      for (let i = 0; i < activeCount; i++) {
        if (!side.active[i]) continue;
        const rp = side.pokemon[i];
        if (rp?.active) {
          const shown = side.active[i];
          if (shown !== rp && shown.name !== rp.name && rp.abilityId === 'illusion') {
            rp.boosts = { ...shown.boosts };
            rp.volatiles = new Map(shown.volatiles);
            rp.disguisedAs = shown.name;
            shown.boosts = createEmptyBoosts();
            shown.volatiles = new Map();
          }
          side.active[i] = rp;
        } else if (!rp?.fainted && !req.teamPreview) {
          side.active[i] = null;
        }
      }

      if (Array.isArray(req.active)) {
        req.active.forEach((act, idx) => {
          const poke = side.pokemon[idx];
          if (!poke || !act?.moves) return;
          poke.moves = act.moves.map((m) => ({
            id: normalizeMoveId(m.id || m.move),
            name: m.move,
            pp: m.pp,
            maxpp: m.maxpp,
            target: m.target ?? null,
            disabled: Boolean(m.disabled),
          }));
          if (!this.terastalDisabled && act.canTerastallize) {
            poke.teraType = act.canTerastallize;
          }
        });
      }
    }
  }

  _revealAbility(pokemon, abilityName) {
    if (!pokemon || !abilityName) return;
    const ab = Dex.abilities.get(abilityName);
    pokemon.ability = ab.name || abilityName;
    pokemon.abilityId = ab.id || toID(abilityName);
  }

  _revealItem(pokemon, itemName, consumed = false) {
    if (!pokemon || !itemName) return;
    const it = Dex.items.get(itemName);
    if (consumed) {
      pokemon.item = null;
      pokemon.itemId = null;
      pokemon.itemConsumed = true;
      pokemon.lastItemAction = it.name || itemName;
    } else {
      pokemon.item = it.name || itemName;
      pokemon.itemId = it.id || toID(itemName);
      pokemon.itemConsumed = false;
    }
  }

  _rememberHarm(target, key, source) {
    if (!target) return;
    const harm = this._harmBy.get(target) || new Map();
    if (source && source.side !== target.side) harm.set(key, source);
    else harm.delete(key);
    this._harmBy.set(target, harm);
  }

  _damageSource(target, tags) {
    if (!tags.from) return this._hitSource;
    if (tags.of) return this._findPokemon(tags.of);
    const id = toID(tags.from.replace(/^(move|ability|item):\s*/i, ''));
    if (id === 'sandstorm' || id === 'hail') return this._weatherBy;
    const key = ['psn', 'tox', 'brn'].includes(id) ? 'status' : id;
    return this._harmBy.get(target)?.get(key) || this._hazardBy.get(`${target.side}:${id}`) || null;
  }

  _creditDamage(target, lostPct, tags) {
    const source = this._damageSource(target, tags);
    const credited = source && source.side !== target.side ? source : null;
    if (credited) credited.damageDealt += lostPct;
    if (target.hpPercent <= 0) this._koBy.set(target, credited);
  }

  _recordFromTag(targetPokemon, tags) {
    if (!tags?.from) return;
    const sourcePoke = tags.of ? this._findPokemon(tags.of) : targetPokemon;
    if (tags.from.startsWith('ability: ')) {
      this._revealAbility(sourcePoke, tags.from.slice(9));
    } else if (tags.from.startsWith('item: ')) {
      this._revealItem(sourcePoke, tags.from.slice(6), false);
    }
  }

  _endDisguise(disguise, real) {
    const before = disguise._entry;
    real.boosts = { ...disguise.boosts };
    real.volatiles = new Map(disguise.volatiles);
    real.typesOverride = disguise.typesOverride;
    for (const key of ['hp', 'maxhp', 'hpPercent', 'hpExact', 'fainted', 'status', 'statusTurns', 'terastallized', 'teraRevealed']) {
      real[key] = disguise[key];
    }
    if (disguise.terastallized) real.teraType = disguise.teraType;
    if (before) {
      real.damageDealt += disguise.damageDealt - before.damageDealt;
      real.kos += disguise.kos - before.kos;
      if (disguise.item !== before.item || disguise.itemConsumed !== before.itemConsumed) {
        real.item = disguise.item;
        real.itemId = disguise.itemId;
        real.itemConsumed = disguise.itemConsumed;
      }
      for (const mv of disguise.moves) {
        const used = (mv.ppUsed || 0) - (before.moves.find((m) => m.id === mv.id)?.ppUsed || 0);
        if (used <= 0) continue;
        const known = real.moves.find((m) => m.id === mv.id);
        if (known) known.ppUsed = (known.ppUsed || 0) + used;
        else real.moves.push({ ...mv, ppUsed: used });
      }
      Object.assign(disguise, before);
    }
    disguise.active = false;
    disguise.boosts = createEmptyBoosts();
    disguise.volatiles = new Map();
    disguise.typesOverride = null;
  }

  _revealFoeMove(pokemon, moveName) {
    if (!pokemon || pokemon.side === this.mySide) return;
    const mv = Dex.moves.get(moveName);
    const id = mv.id || toID(moveName);
    if (!id || id === 'struggle') return;
    let existing = pokemon.moves.find((m) => m.id === id);
    if (!existing) {
      existing = {
        id,
        name: mv.name || moveName,
        ppUsed: 0,
        maxpp: mv.pp ? Math.floor(mv.pp * 1.6) : null,
        basepp: mv.pp || null,
      };
      pokemon.moves.push(existing);
    }
    existing.ppUsed += 1;
  }

  applyChunk(chunk) {
    if (!chunk) return;
    this.applyLines(chunk.split('\n'));
  }

  applyLines(lines, { silent = false } = {}) {
    if (!lines?.length) return;
    for (const line of lines) {
      this.applyLine(line);
    }
    if (silent) {
      this.pendingAnimEvents = [];
    }
    this._emit();
  }

  applyLinesSilent(lines) {
    this.applyLines(lines, { silent: true });
  }

  _calcDuration(id, tags) {
    if (PERMANENT_WEATHER.has(id)) {
      return { minLeft: null, maxLeft: null, startedTurn: Math.max(1, this.turn) };
    }
    if (FIXED_DURATION[id]) {
      const n = FIXED_DURATION[id];
      return { minLeft: n, maxLeft: n, startedTurn: Math.max(1, this.turn) };
    }
    const extender = EXTENDER_ITEMS[id];
    if (!extender) return { minLeft: null, maxLeft: null, startedTurn: Math.max(1, this.turn) };

    const setter = tags?.of ? this._findPokemon(tags.of) : this.lastMoveContext?.attacker || null;
    const itemKnown = Boolean(
      setter && (setter.side === this.mySide || setter.itemId || setter.itemConsumed)
    );
    if (itemKnown) {
      const hasExt = setter.itemId === extender;
      const n = hasExt ? 8 : 5;
      return { minLeft: n, maxLeft: n, startedTurn: Math.max(1, this.turn) };
    }
    return { minLeft: 5, maxLeft: 8, startedTurn: Math.max(1, this.turn) };
  }

  _calcVolatileDuration(id, tags) {
    const startedTurn = Math.max(1, this.turn);
    const cfg = VOLATILE_DURATION[id];
    if (!cfg) return { minLeft: null, maxLeft: null, startedTurn };
    if (cfg.extender) {
      const setter = tags?.of ? this._findPokemon(tags.of) : this.lastMoveContext?.attacker || null;
      if (setter && setter.itemId === cfg.extender) {
        return { minLeft: cfg.extended, maxLeft: cfg.extended, startedTurn };
      }
    }
    return { minLeft: cfg.min, maxLeft: cfg.max, startedTurn };
  }

  _tickEffect(eff) {
    if (!eff || eff.noTick || eff.minLeft == null || eff.startedTurn >= this.turn) return;
    eff.minLeft -= 1;
    eff.maxLeft -= 1;
    if (eff.minLeft <= 0 && eff.maxLeft > 0) {

      eff.minLeft = eff.maxLeft;
    }
    if (eff.minLeft < 1) eff.minLeft = 1;
    if (eff.maxLeft < 1) eff.maxLeft = 1;
  }

  applyLine(line) {
    if (!line || !line.startsWith('|')) return;
    const parts = line.slice(1).split('|');
    const cmd = parts[0];
    const args = parts.slice(1);
    const tags = parseTags(args);

    switch (cmd) {
      case 'request': {
        if (!args[0]) return;
        try {
          const req = JSON.parse(args[0]);
          this._syncFromRequest(req);
        } catch (err) {
          console.warn('No se pudo parsear |request|:', err);
        }
        break;
      }

      case 'gametype': {
        if (args[0] === 'doubles' || args[0] === 'triples') {
          this.gametype = args[0];
          const count = args[0] === 'doubles' ? 2 : 3;
          this.sides.p1.active = new Array(count).fill(null);
          this.sides.p2.active = new Array(count).fill(null);
        }
        break;
      }

      case 'gen':
        this.gen = parseInt(args[0], 10) || 9;
        break;

      case 'tier':
        this.tier = args[0] || '';
        if (/champions/i.test(this.tier)) {
          this.terastalDisabled = true;
          for (const side of Object.values(this.sides)) {
            for (const p of side.pokemon) p.teraType = null;
          }
        }
        break;

      case 'rule': {
        const ruleText = (args[0] || '').toLowerCase();
        if (ruleText.startsWith('terastal clause')) {
          this.terastalDisabled = true;
          for (const side of Object.values(this.sides)) {
            for (const p of side.pokemon) p.teraType = null;
          }
        }
        break;
      }

      case 'player': {
        const [sideId, name] = args;
        if (sideId && this.sides[sideId] && name) {
          this.sides[sideId].name = name;
        }
        break;
      }

      case 'teamsize': {
        const [sideId, sizeStr] = args;
        if (sideId && this.sides[sideId]) {
          this.sides[sideId].totalPokemon = parseInt(sizeStr, 10) || 6;
        }
        break;
      }

      case 'clearpoke': {
        this.sides.p1.preview = [];
        this.sides.p2.preview = [];
        break;
      }

      case 'poke': {
        const [sideId, details, itemFlag] = args;
        if (sideId && this.sides[sideId] && details) {
          const det = parseDetails(details);
          this.sides[sideId].preview.push({
            species: det.species,
            speciesId: det.speciesId,
            level: det.level,
            gender: det.gender,
            shiny: det.shiny,
            hasItem: itemFlag === 'item',
          });
        }
        break;
      }

      case 'teampreview': {
        this.pickedTeamSize = parseInt(args[0], 10) || null;
        break;
      }

      case 'start': {
        this.started = true;
        if (this.pickedTeamSize) {
          this.sides.p1.totalPokemon = Math.min(this.sides.p1.totalPokemon || 6, this.pickedTeamSize);
          this.sides.p2.totalPokemon = Math.min(this.sides.p2.totalPokemon || 6, this.pickedTeamSize);
        }
        break;
      }

      case 'turn': {
        this._pendingBatonPass = null;
        this.started = true;
        this.turn = parseInt(args[0], 10) || this.turn + 1;
        this._ensureTurnBucket(this.turn);
        this._tickEffect(this.weather);
        this._tickEffect(this.terrain);
        for (const pw of this.pseudoWeather.values()) this._tickEffect(pw);
        for (const side of Object.values(this.sides)) {
          for (const cond of Object.values(side.conditions)) this._tickEffect(cond);
          for (const p of side.active) {
            if (!p?.volatiles) continue;
            for (const v of p.volatiles.values()) this._tickEffect(v);
          }
        }
        this.waiting = false;
        break;
      }

      case 'error': {
        const msg = args.join('|');
        this._pushEvent({ type: 'error', text: msg });
        if (msg.startsWith('[Invalid choice]') || msg.startsWith('[Unavailable choice]')) {
          this.waiting = false;
        } else {
          this.error = msg;
        }
        break;
      }

      case 'switch':
      case 'drag':
      case 'replace': {
        this.started = true;
        this._hitSource = null;
        const [ident, details, condStr] = args;
        const parsedIdent = parseIdent(ident);
        const side = this._getSide(parsedIdent.side);

        const prev = side.active[parsedIdent.slotIndex];
        if (prev) prev.disguisedAs = null;
        const bpMatch = this._pendingBatonPass &&
          this._pendingBatonPass.side === parsedIdent.side &&
          this._pendingBatonPass.slot === (parsedIdent.slotIndex || 0);
        const fromBatonPass = cmd === 'switch' && (
          bpMatch || args.some((a) => /baton\s*pass/i.test(String(a)))
        );
        const passedBoosts = (fromBatonPass && prev) ? { ...prev.boosts } : null;
        if (bpMatch) this._pendingBatonPass = null;
        if (prev && cmd !== 'replace') {
          this._clearCommanderLink(side, prev);
          prev.active = false;
          prev.boosts = createEmptyBoosts();
          prev.volatiles.clear();
          prev.transformedSpecies = null;
          prev.typesOverride = null;
        }

        const p = this._findPokemon(ident, details);
        if (!p) break;
        const det = parseDetails(details);
        if (cmd === 'replace' && prev && prev !== p) this._endDisguise(prev, p);
        p.ident = ident;
        p.name = parsedIdent.name;
        p.species = det.species;
        p.speciesId = det.speciesId;
        p.level = det.level;
        p.gender = det.gender;
        p.shiny = det.shiny;
        p.isMega = isMegaSpecies(det.species);
        p.revealed = true;
        p.active = true;
        if (cmd !== 'replace') {
          p.boosts = passedBoosts || createEmptyBoosts();
          p.volatiles.clear();
          p.transformedSpecies = null;
          p.typesOverride = null;
          p._entry = takeEntrySnapshot(p);
        }

        if (condStr) {
          const cond = parseCondition(condStr);
          if (p.side === this.mySide && p.hpExact && cond.maxhp === 100) {
            p.status = cond.status;
            p.fainted = cond.fainted;
          } else {
            p.hp = cond.hp;
            p.maxhp = cond.maxhp;
            p.hpPercent = cond.hpPercent;
            p.hpExact = p.side === this.mySide || cond.hpExact;
            p.status = cond.status;
            p.fainted = cond.fainted;
          }
        }

        side.active[parsedIdent.slotIndex] = p;
        this.pendingAnimEvents.push({
          kind: 'switch',
          side: p.side,
          slot: parsedIdent.slotIndex,
          species: p.species,
        });
        this._pushEvent({
          type: cmd === 'drag' ? 'drag' : 'switch',
          side: p.side,
          pokemon: this._ref(p),
        });
        break;
      }

      case 'swap': {
        const [ident, posStr] = args;
        const parsed = parseIdent(ident);
        const side = this._getSide(parsed.side);
        const fromIdx = parsed.slotIndex || 0;
        const toIdx = parseInt(posStr, 10);
        if (!Number.isNaN(toIdx) && side.active[fromIdx] !== undefined && side.active[toIdx] !== undefined && fromIdx !== toIdx) {
          const tmp = side.active[fromIdx];
          side.active[fromIdx] = side.active[toIdx];
          side.active[toIdx] = tmp;
        }
        break;
      }

      case 'move': {
        const [ident, moveName, targetIdent] = args;
        const parsedAtt = parseIdent(ident);
        const parsedTgt = targetIdent ? parseIdent(targetIdent) : null;
        const p = this._findPokemon(ident);
        const target = targetIdent ? this._findPokemon(targetIdent) : null;
        if (!p) break;
        const mv = Dex.moves.get(moveName);
        if (p.side === this.foeSide && !tags.from) {
          this._revealFoeMove(p, moveName);
        }
        const moveId = mv.id || toID(moveName);
        if (moveId === 'batonpass') {
          this._pendingBatonPass = { side: p.side, slot: parsedAtt.slotIndex || 0 };
        } else if (
          this._pendingBatonPass &&
          this._pendingBatonPass.side === p.side &&
          this._pendingBatonPass.slot === (parsedAtt.slotIndex || 0)
        ) {
          this._pendingBatonPass = null;
        }
        const moveTarget = mv.target || 'normal';
        const isSelfOrField = moveTarget === 'self' || moveTarget === 'allySide' || moveTarget === 'allyTeam' || moveTarget === 'all';
        const isHeal = Boolean(mv.flags?.heal || mv.heal || ['rest', 'wish', 'roost', 'recover', 'slackoff', 'softboiled', 'milkdrink', 'moonlight', 'morningsun', 'synthesis', 'shoreup', 'healorder', 'lifedew', 'junglehealing', 'lunarblessing', 'revivalblessing', 'swallow'].includes(moveId));
        const isProtect = Boolean(mv.stallingMove || ['protect', 'detect', 'spikyshield', 'kingsshield', 'banefulbunker', 'obstruct', 'silktrap', 'burningbulwark', 'wideguard', 'quickguard', 'craftyshield', 'matblock', 'endure', 'reflect', 'lightscreen', 'auroraveil', 'safeguard', 'mist', 'substitute', 'magiccoat'].includes(moveId));
        this._hitSource = p;
        this.lastMoveContext = { attacker: p, target, move: moveName, moveId };
        this.pendingAnimEvents.push({
          kind: 'attack',
          side: p.side,
          slot: parsedAtt.slotIndex || 0,
          targetSide: target?.side || (isSelfOrField ? p.side : (p.side === this.mySide ? this.foeSide : this.mySide)),
          targetSlot: parsedTgt ? (parsedTgt.slotIndex || 0) : (isSelfOrField ? (parsedAtt.slotIndex || 0) : 0),
          moveTarget,
          isHeal,
          isProtect,
          isSpread: mv.target === 'allAdjacentFoes' || mv.target === 'allAdjacent' || mv.target === 'all',
          moveType: (mv.type || 'Normal').toLowerCase(),
          category: mv.category || 'Physical',
          moveId,
          flags: mv.flags || {},
        });
        if (!tags.silent) {
          this._pushEvent({
            type: 'move',
            side: p.side,
            pokemon: this._ref(p),
            target: target ? this._ref(target) : null,
            moveId: mv.id || toID(moveName),
            moveName: mv.name || moveName,
          });
        }
        break;
      }

      case '-damage':
      case '-heal': {
        const [ident, condStr] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        const prevPct = p.hpPercent;
        const cond = parseCondition(condStr);
        p.hp = cond.hp;
        if (!(cond.fainted && p.side === this.mySide && p.maxhp > 100)) {
          p.maxhp = cond.maxhp;
        }
        p.hpPercent = cond.hpPercent;
        if (cmd === '-heal') p.fainted = false;
        p.status = cond.status;
        if (cond.hpExact) p.hpExact = true;

        this._recordFromTag(p, tags);
        const delta = Math.round((p.hpPercent - prevPct) * 10) / 10;

        if (cmd === '-damage' && p.hpPercent < prevPct) this._creditDamage(p, prevPct - p.hpPercent, tags);
        if (cmd === '-damage' && delta < 0) {
          this.pendingAnimEvents.push({
            kind: 'damage',
            side: p.side,
            slot: parseIdent(ident).slotIndex || 0,
            delta: Math.abs(Math.round(delta)),
            from: tags.from || null,
          });
        } else if (cmd === '-heal' && delta > 0) {
          this.pendingAnimEvents.push({
            kind: 'heal',
            side: p.side,
            slot: parseIdent(ident).slotIndex || 0,
            delta: Math.abs(Math.round(delta)),
          });
        }
        if (!tags.silent) {
          this._pushEvent({
            type: cmd === '-damage' ? 'damage' : 'heal',
            side: p.side,
            pokemon: this._ref(p),
            hpPercent: Math.round(p.hpPercent),
            delta: Math.abs(Math.round(delta)),
            from: tags.from || null,
          });
        }
        break;
      }

      case '-sethp': {
        const [ident, condStr] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        const cond = parseCondition(condStr);
        p.hp = cond.hp;
        p.maxhp = cond.maxhp;
        p.hpPercent = cond.hpPercent;
        if (!cond.fainted) p.fainted = false;
        p.status = cond.status;
        break;
      }

      case 'faint': {
        const p = this._findPokemon(args[0]);
        if (!p) break;
        if (this._pendingBatonPass && this._pendingBatonPass.side === p.side) {
          this._pendingBatonPass = null;
        }
        this._clearCommanderLink(this._getSide(p.side), p);
        const koSource = this._koBy.get(p);
        if (koSource) koSource.kos += 1;
        this._koBy.delete(p);
        p.hp = 0;
        p.hpPercent = 0;
        p.fainted = true;
        p.status = '';
        p.volatiles.clear();
        p.boosts = createEmptyBoosts();
        this.pendingAnimEvents.push({ kind: 'faint', side: p.side, slot: parseIdent(args[0]).slotIndex || 0 });
        this._pushEvent({
          type: 'faint',
          side: p.side,
          pokemon: this._ref(p),
        });
        break;
      }

      case '-status': {
        const [ident, status] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        p.status = (status || '').toLowerCase();
        this._rememberHarm(p, 'status', tags.of
          ? this._findPokemon(tags.of)
          : tags.from ? null : this._hitSource || this._hazardBy.get(`${p.side}:toxicspikes`));
        this._recordFromTag(p, tags);
        this.pendingAnimEvents.push({ kind: 'status', side: p.side, slot: parseIdent(ident).slotIndex || 0, status: p.status });
        if (!tags.silent) {
          this._pushEvent({
            type: 'status',
            side: p.side,
            pokemon: this._ref(p),
            status: p.status,
            from: tags.from || null,
          });
        }
        break;
      }

      case '-curestatus': {
        const [ident, status] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        p.status = '';
        this._recordFromTag(p, tags);
        if (!tags.silent) {
          this._pushEvent({
            type: 'curestatus',
            side: p.side,
            pokemon: this._ref(p),
            status: (status || '').toLowerCase(),
            from: tags.from || null,
          });
        }
        break;
      }

      case '-cureteam': {
        const raw = String(args[0] || '');
        if (!raw) break;
        const side = this._getSide(parseIdent(raw).side || raw.slice(0, 2));
        for (const p of side.pokemon) p.status = '';
        this._pushEvent({ type: 'cureteam', side: side.id, from: tags.from || null });
        break;
      }

      case '-boost':
      case '-unboost': {
        const [ident, stat, amtStr] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        const rawAmt = parseInt(amtStr, 10) || 1;
        const delta = cmd === '-boost' ? rawAmt : -rawAmt;
        const cur = p.boosts[stat] ?? 0;
        p.boosts[stat] = Math.max(-6, Math.min(6, cur + delta));
        this._recordFromTag(p, tags);
        this.pendingAnimEvents.push({
          kind: cmd === '-boost' ? 'boost' : 'unboost',
          side: p.side,
          slot: parseIdent(ident).slotIndex || 0,
          stat,
          amount: rawAmt,
        });
        if (!tags.silent) {
          this._pushEvent({
            type: cmd === '-boost' ? 'boost' : 'unboost',
            side: p.side,
            pokemon: this._ref(p),
            stat,
            amount: rawAmt,
            from: tags.from || null,
          });
        }
        break;
      }

      case '-setboost': {
        const [ident, stat, amtStr] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        p.boosts[stat] = Math.max(-6, Math.min(6, parseInt(amtStr, 10) || 0));
        this._pushEvent({
          type: 'setboost',
          side: p.side,
          pokemon: this._ref(p),
          stat,
          amount: p.boosts[stat],
          from: tags.from || null,
        });
        break;
      }

      case '-clearboost': {
        const p = this._findPokemon(args[0]);
        if (!p) break;
        p.boosts = createEmptyBoosts();
        this._pushEvent({ type: 'clearboost', side: p.side, pokemon: this._ref(p) });
        break;
      }

      case '-clearallboost': {
        for (const s of Object.values(this.sides)) {
          for (const p of s.active) if (p) p.boosts = createEmptyBoosts();
        }
        this._pushEvent({ type: 'clearallboost' });
        break;
      }

      case '-clearpositiveboost': {
        const p = this._findPokemon(args[0]);
        if (!p) break;
        for (const k of Object.keys(p.boosts)) if (p.boosts[k] > 0) p.boosts[k] = 0;
        this._pushEvent({ type: 'clearpositiveboost', side: p.side, pokemon: this._ref(p) });
        break;
      }

      case '-clearnegativeboost': {
        const p = this._findPokemon(args[0]);
        if (!p) break;
        for (const k of Object.keys(p.boosts)) if (p.boosts[k] < 0) p.boosts[k] = 0;
        this._pushEvent({ type: 'clearnegativeboost', side: p.side, pokemon: this._ref(p) });
        break;
      }

      case '-copyboost': {
        const p = this._findPokemon(args[0]);
        const src = this._findPokemon(args[1]);
        if (!p || !src) break;
        p.boosts = { ...src.boosts };
        this._pushEvent({ type: 'copyboost', side: p.side, pokemon: this._ref(p), source: this._ref(src) });
        break;
      }

      case '-invertboost': {
        const p = this._findPokemon(args[0]);
        if (!p) break;
        for (const k of Object.keys(p.boosts)) p.boosts[k] = -p.boosts[k];
        this._pushEvent({ type: 'invertboost', side: p.side, pokemon: this._ref(p) });
        break;
      }

      case '-weather': {
        const w = args[0];
        if (!w || w === 'none') {
          this.weather = null;
          this._pushEvent({ type: 'weather_end' });
        } else {
          const isUpkeep = args.includes('[upkeep]');
          const wId = toID(w);
          if (tags.from && tags.of) this._recordFromTag(null, tags);
          if (!isUpkeep || !this.weather || this.weather.id !== wId) {
            this._weatherBy = tags.of ? this._findPokemon(tags.of) : this._hitSource;
            this.weather = { id: wId, name: w, ...this._calcDuration(wId, tags) };
          }
          if (!isUpkeep && !tags.silent) {
            this._pushEvent({ type: 'weather', id: wId, name: w, from: tags.from || null });
          }
        }
        break;
      }

      case '-fieldstart': {
        const raw = args[0] || '';
        const clean = raw.replace(/^move:\s*/i, '').trim();
        const id = toID(clean);
        if (tags.from && tags.of) this._recordFromTag(null, tags);
        const dur = this._calcDuration(id, tags);
        if (/terrain$/i.test(id)) {
          this.terrain = { id, name: clean, ...dur };
        } else {
          this.pseudoWeather.set(id, { id, name: clean, ...dur });
        }
        this._pushEvent({ type: 'fieldstart', id, name: clean, from: tags.from || null });
        break;
      }

      case '-fieldend': {
        const raw = args[0] || '';
        const clean = raw.replace(/^move:\s*/i, '').trim();
        const id = toID(clean);
        if (this.terrain?.id === id) this.terrain = null;
        this.pseudoWeather.delete(id);
        this._pushEvent({ type: 'fieldend', id, name: clean });
        break;
      }

      case '-sidestart': {
        const [sideRaw, condRaw] = args;
        if (!sideRaw || !condRaw) break;
        const sideId = String(sideRaw).slice(0, 2);
        const side = this._getSide(sideId);
        const clean = (condRaw || '').replace(/^move:\s*/i, '').trim();
        const id = toID(clean);
        if (this._hitSource && this._hitSource.side !== sideId) this._hazardBy.set(`${sideId}:${id}`, this._hitSource);
        const cur = side.conditions[id] || { id, name: clean, layers: 0 };
        cur.layers += 1;
        const dur = this._calcDuration(id, tags);
        if (dur.minLeft != null) Object.assign(cur, dur);
        side.conditions[id] = cur;
        this.pendingAnimEvents.push({ kind: 'hazard', side: sideId, id });
        this._pushEvent({ type: 'sidestart', side: sideId, id, name: clean, layers: cur.layers });
        break;
      }

      case '-sideend': {
        const [sideRaw, condRaw] = args;
        if (!sideRaw || !condRaw) break;
        const sideId = String(sideRaw).slice(0, 2);
        const side = this._getSide(sideId);
        const clean = (condRaw || '').replace(/^move:\s*/i, '').trim();
        const id = toID(clean);
        delete side.conditions[id];
        this._pushEvent({ type: 'sideend', side: sideId, id, name: clean });
        break;
      }

      case '-swapsideconditions': {
        const tmp = this.sides.p1.conditions;
        this.sides.p1.conditions = this.sides.p2.conditions;
        this.sides.p2.conditions = tmp;
        this._pushEvent({ type: 'swapsideconditions' });
        break;
      }

      case '-ability': {
        const [ident, abName] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        this._revealAbility(p, abName);
        if (!tags.silent) {
          this._pushEvent({
            type: 'ability',
            side: p.side,
            pokemon: this._ref(p),
            abilityId: toID(abName || ''),
            abilityName: (abName && Dex.abilities.get(abName).name) || abName || '',
            from: tags.from || null,
          });
        }
        break;
      }

      case '-item': {
        const [ident, itemName] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        this._revealItem(p, itemName, false);
        if (!tags.silent) {
          this._pushEvent({
            type: 'item',
            side: p.side,
            pokemon: this._ref(p),
            itemId: toID(itemName),
            itemName: Dex.items.get(itemName).name || itemName,
            from: tags.from || null,
          });
        }
        break;
      }

      case '-enditem': {
        const [ident, itemName] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        this._revealItem(p, itemName, true);
        if (!tags.silent) {
          this._pushEvent({
            type: 'enditem',
            side: p.side,
            pokemon: this._ref(p),
            itemId: toID(itemName),
            itemName: Dex.items.get(itemName).name || itemName,
            eat: Boolean(tags.eat),
            from: tags.from || null,
          });
        }
        break;
      }

      case '-terastallize': {
        const [ident, teraType] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        p.teraType = teraType;
        p.teraRevealed = true;
        p.terastallized = true;
        this.pendingAnimEvents.push({
          kind: 'tera',
          side: p.side,
          slot: parseIdent(ident).slotIndex || 0,
          teraType: (teraType || 'normal').toLowerCase(),
        });
        this._pushEvent({
          type: 'tera',
          side: p.side,
          pokemon: this._ref(p),
          teraType,
        });
        break;
      }

      case '-mega': {
        const [ident, _speciesRaw, itemName] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        p.isMega = true;
        if (itemName) this._revealItem(p, itemName, false);
        const msp = Dex.species.get(p.species);
        if (msp.exists && msp.abilities?.[0] && !msp.abilities?.[1] && !msp.abilities?.H) {
          this._revealAbility(p, msp.abilities[0]);
        }
        this.pendingAnimEvents.push({
          kind: 'mega',
          side: p.side,
          slot: parseIdent(ident).slotIndex || 0,
          species: p.species,
          item: itemName || '',
        });
        this._pushEvent({
          type: 'mega',
          side: p.side,
          pokemon: this._ref(p),
          itemId: toID(itemName || ''),
          itemName: itemName || '',
        });
        break;
      }

      case 'detailschange':
      case '-formechange': {
        const [ident, details] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        const det = parseDetails(details);
        const megaNow = isMegaSpecies(det.species);
        p.species = det.species;
        p.speciesId = det.speciesId;
        if (det.level) p.level = det.level;
        if (det.gender) p.gender = det.gender;
        p.isMega = megaNow;
        if (!tags.silent && (!megaNow || cmd === '-formechange')) {
          this._pushEvent({
            type: 'forme',
            side: p.side,
            pokemon: this._ref(p),
            species: det.species,
          });
        }
        break;
      }

      case '-transform': {
        const [ident, targetIdent] = args;
        const p = this._findPokemon(ident);
        const t = this._findPokemon(targetIdent);
        if (!p || !t) break;
        p.transformedSpecies = t.species;
        p.boosts = { ...t.boosts };
        this._pushEvent({
          type: 'transform',
          side: p.side,
          pokemon: this._ref(p),
          target: this._ref(t),
        });
        break;
      }

      case '-start': {
        const [ident, effectRaw, extra] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        const clean = (effectRaw || '').replace(/^(move|ability):\s*/i, '').trim();
        const id = toID(clean);
        const starter = tags.of ? this._findPokemon(tags.of) : this._hitSource;
        if (DELAYED_MOVES.has(id)) this._hazardBy.set(`${p.side === 'p1' ? 'p2' : 'p1'}:${id}`, p);
        else this._rememberHarm(p, id, starter);
        const perishMatch = /^perish(\d)$/.exec(id);
        if (perishMatch) {
          const n = parseInt(perishMatch[1], 10);
          p.volatiles.set('perish', {
            id: 'perish',
            name: 'Perish Song',
            minLeft: n,
            maxLeft: n,
            noTick: true,
            isTrap: true,
            startedTurn: Math.max(1, this.turn),
          });
        } else {
          p.volatiles.set(id, {
            id,
            name: clean,
            extra: extra && !extra.startsWith('[') ? extra : null,
            ...this._calcVolatileDuration(id, tags),
          });
        }
        if (String(effectRaw || '').startsWith('typechange') && extra && !extra.startsWith('[')) {
          p.typesOverride = extra.split('/');
        }
        this._recordFromTag(p, tags);
        if (!tags.silent) {
          this._pushEvent({
            type: 'start',
            side: p.side,
            pokemon: this._ref(p),
            effectId: id,
            effectName: clean,
            from: tags.from || null,
          });
        }
        break;
      }

      case '-end': {
        const [ident, effectRaw] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        const clean = (effectRaw || '').replace(/^(move|ability):\s*/i, '').trim();
        const id = toID(clean);
        if (DELAYED_MOVES.has(id)) this._hitSource = this._hazardBy.get(`${p.side}:${id}`) || null;
        const isTrap = args.includes('[partiallytrapped]') || PARTIAL_TRAPPING_MOVES.has(id);
        if (isTrap) p.volatiles.delete('partiallytrapped');
        if (/^perish/.test(id)) p.volatiles.delete('perish');
        p.volatiles.delete(id);
        if (!tags.silent) {
          this._pushEvent({
            type: 'end',
            side: p.side,
            pokemon: this._ref(p),
            effectId: id,
            effectName: clean,
            isTrap,
          });
        }
        break;
      }

      case '-crit': {
        this.pendingAnimEvents.push({ kind: 'crit', side: parseIdent(args[0]).side });
        const hit = this._findPokemon(args[0]);
        this._pushEvent({ type: 'crit', side: parseIdent(args[0]).side, pokemon: hit ? this._ref(hit) : null });
        break;
      }
      case '-supereffective': {
        this.pendingAnimEvents.push({ kind: 'supereffective', side: parseIdent(args[0]).side });
        const hit = this._findPokemon(args[0]);
        this._pushEvent({ type: 'supereffective', side: parseIdent(args[0]).side, pokemon: hit ? this._ref(hit) : null });
        break;
      }
      case '-resisted': {
        const hit = this._findPokemon(args[0]);
        this._pushEvent({ type: 'resisted', side: parseIdent(args[0]).side, pokemon: hit ? this._ref(hit) : null });
        break;
      }
      case '-immune': {
        const p = this._findPokemon(args[0]);
        this._recordFromTag(p, tags);
        this._pushEvent({ type: 'immune', side: p?.side, pokemon: p ? this._ref(p) : null, from: tags.from || null });
        break;
      }
      case '-miss': {
        const attacker = this._findPokemon(args[0]);
        const target = args[1] ? this._findPokemon(args[1]) : null;
        this._pushEvent({
          type: 'miss',
          side: (target || attacker)?.side,
          pokemon: attacker ? this._ref(attacker) : null,
          target: target ? this._ref(target) : null,
        });
        break;
      }
      case '-fail': {
        const p = this._findPokemon(args[0]);
        if (this._pendingBatonPass && p && this._pendingBatonPass.side === p.side) {
          this._pendingBatonPass = null;
        }
        this._pushEvent({ type: 'fail', side: p?.side, pokemon: p ? this._ref(p) : null });
        break;
      }
      case '-hitcount': {
        this._pushEvent({ type: 'hitcount', count: parseInt(args[1], 10) || 1 });
        break;
      }
      case 'cant': {
        const [ident, reason, moveName] = args;
        const p = this._findPokemon(ident);
        if (!p) break;
        if (this._pendingBatonPass && this._pendingBatonPass.side === p.side) {
          this._pendingBatonPass = null;
        }
        this._pushEvent({
          type: 'cant',
          side: p.side,
          pokemon: this._ref(p),
          reason: reason || '',
          moveName: moveName || '',
        });
        break;
      }
      case '-activate': {
        const [ident, effectRaw] = args;
        const p = this._findPokemon(ident);
        const clean = (effectRaw || '').replace(/^(move|ability|item):\s*/i, '').trim();
        const effectId = toID(clean);
        this._recordFromTag(p, tags);
        let ally = null;
        const isTrap = PARTIAL_TRAPPING_MOVES.has(effectId);
        if (isTrap && p) this._rememberHarm(p, effectId, tags.of ? this._findPokemon(tags.of) : this._hitSource);
        if (effectId === 'destinybond' && p && this._hitSource && this._hitSource.side !== p.side) {
          this._koBy.set(this._hitSource, p);
        }
        if (isTrap && p) {
          p.volatiles.set('partiallytrapped', {
            id: 'partiallytrapped',
            moveId: effectId,
            name: clean,
            isTrap: true,
            ...this._calcVolatileDuration('partiallytrapped', tags),
          });
        }
        if (effectId === 'commander' && p) {
          p.commanding = true;
          p.volatiles.set('commanding', { id: 'commanding', name: 'Comandar', extra: null });
          if (!p.ability) {
            p.ability = 'Commander';
            p.abilityId = 'commander';
          }
          ally = tags.of ? this._findPokemon(tags.of) : null;
          if (ally) {
            ally.commanded = true;
            ally.volatiles.set('commanded', { id: 'commanded', name: 'Comandado', extra: p.species });
            p.commandedTarget = ally.species;
          }
        }
        if (!tags.silent && clean && !['confusion'].includes(effectId)) {
          this._pushEvent({
            type: 'activate',
            side: p?.side,
            pokemon: p ? this._ref(p) : null,
            target: ally ? this._ref(ally) : null,
            effectId,
            effectName: clean,
            isTrap,
          });
        }
        break;
      }

      case 'win': {
        const winner = args[0] || '';
        this.ended = true;
        this.waiting = false;
        this.winner = winner;
        this.winnerSide = this.sides.p1.name === winner ? 'p1' : this.sides.p2.name === winner ? 'p2' : null;
        this._pushEvent({ type: 'win', winner, isSelf: this.winnerSide === this.mySide });
        break;
      }

      case 'tie': {
        this.ended = true;
        this.waiting = false;
        this.winner = null;
        this.winnerSide = null;
        this._pushEvent({ type: 'tie' });
        break;
      }

      default:
        break;
    }
  }

  _ref(p) {
    return {
      side: p.side,
      slot: p.slot,
      name: p.name,
      species: p.species,
      speciesId: p.speciesId,
    };
  }

  consumeAnimEvents() {
    const ev = this.pendingAnimEvents;
    this.pendingAnimEvents = [];
    return ev;
  }

  isDoubles() {
    return this.gametype === 'doubles';
  }

  getMySide() {
    return this._getSide(this.mySide);
  }

  getFoeSide() {
    return this._getSide(this.foeSide);
  }

  getMyActive(slot = 0) {
    return this.getMySide().active[slot] || null;
  }

  getFoeActive(slot = 0) {
    return this.getFoeSide().active[slot] || null;
  }

  getEffectiveTypes(poke) {
    if (!poke) return [];
    if (poke.terastallized && poke.teraType) return [poke.teraType.toLowerCase()];
    if (poke.typesOverride?.length) return poke.typesOverride.map((t) => t.toLowerCase());
    const sp = Dex.species.get(poke.transformedSpecies || poke.species);
    return (sp.types || []).map((t) => t.toLowerCase());
  }
}
