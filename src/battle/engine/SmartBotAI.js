import { BattleStreams, Dex, toID } from '@pkmn/sim';
import { BattleState, normalizeMoveId, parseIdent } from './BattleState.js';

function splitFirst(str, delimiter) {
  const idx = str.indexOf(delimiter);
  return idx >= 0 ? [str.slice(0, idx), str.slice(idx + delimiter.length)] : [str, ''];
}

const PROTECT_MOVES = new Set([
  'protect', 'detect', 'kingsshield', 'spikyshield', 'banefulbunker',
  'obstruct', 'silktrap', 'burningbulwark', 'maxguard',
]);

const RECOVERY_MOVES = new Set([
  'recover', 'roost', 'slackoff', 'softboiled', 'moonlight', 'morningsun',
  'synthesis', 'shoreup', 'milkdrink', 'rest', 'wish', 'strengthsap',
  'healorder', 'lifedew', 'junglehealing',
]);

const HAZARD_MOVES = new Set(['stealthrock', 'spikes', 'toxicspikes', 'stickyweb']);
const REMOVAL_MOVES = new Set(['rapidspin', 'defog', 'tidyup', 'mortalspin', 'courtchange']);
const PIVOT_MOVES = new Set(['uturn', 'voltswitch', 'flipturn', 'partingshot', 'chillyreception', 'teleport', 'batonpass', 'shedtail']);
const SELF_KO_MOVES = new Set(['explosion', 'selfdestruct', 'mistyexplosion', 'finalgambit', 'memento', 'healingwish', 'lunardance']);
const FAKE_OUT_MOVES = new Set(['fakeout', 'firstimpression']);
const ALLY_SUPPORT_MOVES = new Set(['helpinghand', 'healpulse', 'coaching', 'decorate', 'floralhealing', 'aromatherapy', 'afteryou', 'allyswitch']);
const REDIRECT_MOVES = new Set(['followme', 'ragepowder']);
const WEATHER_SETTERS = {
  sunnyday: 'sunnyday',
  raindance: 'raindance',
  sandstorm: 'sandstorm',
  snowscape: 'snow',
  chillyreception: 'snow',
  hail: 'hail',
};
const TERRAIN_SETTERS = {
  electricterrain: 'electricterrain',
  grassyterrain: 'grassyterrain',
  psychicterrain: 'psychicterrain',
  mistyterrain: 'mistyterrain',
};
const SCREEN_MOVES = new Set(['reflect', 'lightscreen', 'auroraveil']);
const MOLD_BREAKER_ABILITIES = new Set(['moldbreaker', 'teravolt', 'turboblaze', 'myceliummight']);
const IGNORE_ABILITY_MOVES = new Set(['moongeistbeam', 'sunsteelstrike', 'photongeyser', 'menacingmoonrazemaelstrom', 'searingsunrazesmash', 'lightthatburnsthesky']);
const WEATHER_BALL_TYPE = {
  raindance: 'Water',
  primordialsea: 'Water',
  sunnyday: 'Fire',
  desolateland: 'Fire',
  sandstorm: 'Rock',
  hail: 'Ice',
  snow: 'Ice',
  snowscape: 'Ice',
};
const TYPE_ATE_ABILITIES = {
  pixilate: 'Fairy',
  aerilate: 'Flying',
  refrigerate: 'Ice',
  galvanize: 'Electric',
  dragonize: 'Dragon',
  normalize: 'Normal',
};
const BOOST_MOVES = {
  swordsdance: { atk: 2 },
  nastyplot: { spa: 2 },
  tailglow: { spa: 3 },
  dragondance: { atk: 1, spe: 1 },
  calmmind: { spa: 1, spd: 1 },
  quiverdance: { spa: 1, spd: 1, spe: 1 },
  shellsmash: { atk: 2, spa: 2, spe: 2 },
  bulkup: { atk: 1, def: 1 },
  agility: { spe: 2 },
  rockpolish: { spe: 2 },
  autotomize: { spe: 2 },
  coil: { atk: 1, def: 1 },
  shiftgear: { atk: 1, spe: 2 },
  irondefense: { def: 2 },
  acidarmor: { def: 2 },
  amnesia: { spd: 2 },
  curse: { atk: 1, def: 1 },
  bellydrum: { atk: 6 },
  victorydance: { atk: 1, def: 1, spe: 1 },
  tidyup: { atk: 1, spe: 1 },
  clangoroussoul: { atk: 1, def: 1, spa: 1, spd: 1, spe: 1 },
  noretreat: { atk: 1, def: 1, spa: 1, spd: 1, spe: 1 },
  workup: { atk: 1, spa: 1 },
  growth: { atk: 1, spa: 1 },
  honeclaws: { atk: 1 },
  geomancy: { spa: 2, spd: 2, spe: 2 },
  filletaway: { atk: 2, spa: 2, spe: 2 },
  torchsong: { spa: 1 },
  trailblaze: { spe: 1 },
  flamecharge: { spe: 1 },
};
const STATUS_MOVES_MAP = {
  spore: 'slp',
  sleeppowder: 'slp',
  hypnosis: 'slp',
  darkvoid: 'slp',
  lovelykiss: 'slp',
  sing: 'slp',
  grasswhistle: 'slp',
  yawn: 'slp',
  willowisp: 'brn',
  thunderwave: 'par',
  glare: 'par',
  stunspore: 'par',
  toxic: 'tox',
  poisonpowder: 'psn',
  poisongas: 'psn',
};
const TRAPPING_ABILITIES = new Set(['shadowtag', 'arenatrap', 'magnetpull']);
const CONDITIONAL_PRIORITY_MOVES = new Set(['suckerpunch', 'thunderclap', 'upperhand']);
const ANTI_SETUP_MOVES = new Set(['haze', 'clearsmog', 'whirlwind', 'roar', 'dragontail', 'circlethrow', 'topsyturvy']);
const CHOICE_ITEMS = new Set(['choiceband', 'choicespecs', 'choicescarf']);
const DOUBLES_SUPPORT_MOVES = new Set([
  'fakeout', 'tailwind', 'trickroom', 'followme', 'ragepowder', 'helpinghand',
  'icywind', 'electroweb', 'snarl', 'partingshot', 'wideguard', 'quickguard',
  'protect', 'detect', 'spikyshield', 'kingsshield', 'banefulbunker', 'burningbulwark',
  'coaching', 'pollenpuff', 'healpulse',
]);

function boostMult(stage) {
  const s = Math.max(-6, Math.min(6, stage || 0));
  return s >= 0 ? (2 + s) / 2 : 2 / (2 - s);
}

function clamp(val, min, max) {
  return Math.max(min, Math.min(max, val));
}

function getUniqueSpeciesAbilities(speciesName) {
  const sp = Dex.species.get(speciesName);
  if (!sp || !sp.exists || !sp.abilities) return [];
  const vals = Object.values(sp.abilities).filter(Boolean);
  return [...new Set(vals.map((a) => toID(a)))];
}

function resolveMegaSpecies(poke) {
  if (!poke?.itemId && !poke?.item) return null;
  const item = Dex.items.get(poke.itemId || poke.item);
  if (!item?.megaStone || typeof item.megaStone !== 'object') return null;
  const sp = Dex.species.get(poke.species);
  return item.megaStone[sp.name] || item.megaStone[sp.baseSpecies] || null;
}

function getPokemonBaseTypes(poke, speciesOverride = null) {
  if (speciesOverride) {
    const sp = Dex.species.get(speciesOverride);
    if (sp?.exists && sp.types?.length) return sp.types;
  }
  if (poke?.typesOverride?.length) return poke.typesOverride;
  const sp = Dex.species.get(poke?.transformedSpecies || poke?.species);
  return sp?.exists && sp.types?.length ? sp.types : ['Normal'];
}

function getEffectiveTypes(poke, { teraTypeOverride = null, megaSpeciesOverride = null } = {}) {
  if (teraTypeOverride) return [teraTypeOverride];
  if (poke?.terastallized && poke.teraType && poke.teraType !== 'Stellar') {
    return [poke.teraType];
  }
  return getPokemonBaseTypes(poke, megaSpeciesOverride);
}

function typeChartMult(atkType, defTypes) {
  if (!atkType || !defTypes?.length) return 1;
  let mult = 1;
  for (const dt of defTypes) {
    if (!Dex.getImmunity(atkType, dt)) return 0;
    const eff = Dex.getEffectiveness(atkType, dt);
    if (eff > 0) mult *= 2 ** eff;
    else if (eff < 0) mult /= 2 ** (-eff);
  }
  return mult;
}

function isGrounded(poke, field, knownAbil, speciesOverride = null) {
  if (field?.gravity) return true;
  if (poke?.itemId === 'ironball') return true;
  if (poke?.volatiles?.has('ingrain') || poke?.volatiles?.has('smackdown') || poke?.volatiles?.has('roost')) {
    return true;
  }
  const types = getEffectiveTypes(poke, { megaSpeciesOverride: speciesOverride });
  if (types.includes('Flying')) return false;
  if (knownAbil === 'levitate') return false;
  if (poke?.itemId === 'airballoon' && !poke?.itemConsumed) return false;
  if (poke?.volatiles?.has('magnetrise') || poke?.volatiles?.has('telekinesis')) return false;
  return true;
}

function isSnowOrHail(weatherId) {
  return weatherId === 'snow' || weatherId === 'snowscape' || weatherId === 'hail';
}

function isSun(weatherId) {
  return weatherId === 'sunnyday' || weatherId === 'desolateland';
}

function isRain(weatherId) {
  return weatherId === 'raindance' || weatherId === 'primordialsea';
}

export class SmartBotAI extends BattleStreams.BattlePlayer {
  constructor(playerStream, options = {}, debug = false) {
    super(playerStream, debug);
    this.difficulty = options.difficulty === 'normal' ? 'normal' : 'smart';
    this.sideId = options.sideId || 'p2';
    this.state = new BattleState(this.sideId);
    this._lastRequest = null;
    this._retryCount = 0;
    this._turnsOnField = new Map();
    this._protectStreak = new Map();
    this._lastMyMove = new Map();
    this._failedMoveStreak = new Map();
    this._foeLastMove = new Map();
    this._brokenForms = new Set();
    this._consecutiveSwitches = 0;
    this._rng = typeof options.random === 'function' ? options.random : Math.random;
    this._pendingChoiceSent = false;
    this.stats = {
      voluntarySwitches: 0,
      forcedSwitches: 0,
      megaUsed: 0,
      teraUsed: 0,
      retries: 0,
      movesChosen: 0,
    };
  }

  _pokeKey(pokeOrIdent) {
    if (!pokeOrIdent) return '';
    if (typeof pokeOrIdent === 'string') {
      const p = parseIdent(pokeOrIdent);
      return `${p.side}|${p.name}`;
    }
    return `${pokeOrIdent.side}|${pokeOrIdent.name || pokeOrIdent.speciesId}`;
  }

  receiveLine(line) {
    if (this.debug) console.log('[SmartBotAI]', line);
    if (!line || !line.startsWith('|')) return;
    const [cmd, rest] = splitFirst(line.slice(1), '|');
    if (cmd === 'request') {
      try {
        const req = JSON.parse(rest);
        this._handleRequest(req);
      } catch (err) {
        if (this.debug) console.error('[SmartBotAI] request parse error', err);
      }
      return;
    }
    if (cmd === 'error') {
      this.receiveError(new Error(rest));
      return;
    }

    if (cmd === 'turn') {
      for (const entry of this._lastMyMove.values()) {
        if (entry && !entry.failed) {
          this._failedMoveStreak.delete(`${entry.pokeKey}|${entry.mvId}`);
        }
      }
      for (const p of this.state.getMySide().active) {
        if (p && !p.fainted) {
          const k = this._pokeKey(p);
          this._turnsOnField.set(k, (this._turnsOnField.get(k) || 0) + 1);
        }
      }
    } else if (cmd === 'switch' || cmd === 'drag' || cmd === 'replace') {
      const parts = rest.split('|');
      const ident = parts[0] || '';
      const p = parseIdent(ident);
      if (p.side === this.sideId) {
        const pKey = `${p.side}|${p.name}`;
        this._turnsOnField.set(pKey, 0);
        this._protectStreak.set(p.slotIndex, 0);
        this._lastMyMove.delete(p.slotIndex);
        for (const k of this._failedMoveStreak.keys()) {
          if (k.startsWith(`${pKey}|`)) this._failedMoveStreak.delete(k);
        }
      } else {
        this._foeLastMove.delete(`${p.side}|${p.name}`);
        this._failedMoveStreak.clear();
      }
    } else if (cmd === 'move') {
      const parts = rest.split('|');
      const ident = parts[0] || '';
      const moveName = parts[1] || '';
      const p = parseIdent(ident);
      const mvId = normalizeMoveId(moveName);
      if (p.side === this.sideId) {
        this._lastMyMove.set(p.slotIndex, {
          pokeKey: `${p.side}|${p.name}`,
          mvId,
          failed: false,
          turn: this.state.turn,
        });
        if (PROTECT_MOVES.has(mvId)) {
          this._protectStreak.set(p.slotIndex, (this._protectStreak.get(p.slotIndex) || 0) + 1);
        } else {
          this._protectStreak.set(p.slotIndex, 0);
        }
      } else {
        const dexMv = Dex.moves.get(mvId);
        this._foeLastMove.set(`${p.side}|${p.name}`, {
          mvId,
          category: dexMv?.category || 'Physical',
          isSetup: Boolean(BOOST_MOVES[mvId]),
          isStatus: dexMv?.category === 'Status',
          priority: Number(dexMv?.priority) || 0,
          turn: this.state.turn,
        });
      }
    } else if (cmd === '-fail' || cmd === '-notarget') {
      const parts = rest.split('|');
      const ident = parts[0] || '';
      const p = parseIdent(ident);
      if (p.side === this.sideId) {
        const last = this._lastMyMove.get(p.slotIndex);
        if (last) {
          last.failed = true;
          const fk = `${last.pokeKey}|${last.mvId}`;
          this._failedMoveStreak.set(fk, (this._failedMoveStreak.get(fk) || 0) + 1);
        }
      }
    } else if (cmd === '-activate') {
      const parts = rest.split('|');
      const p = parseIdent(parts[0] || '');
      const effect = String(parts[1] || '').toLowerCase();
      if (effect.includes('disguise') || effect.includes('ice face')) {
        this._brokenForms.add(`${p.side}|${p.name}`);
      }
    } else if (cmd === '-formechange' || cmd === 'detailschange') {
      const parts = rest.split('|');
      const p = parseIdent(parts[0] || '');
      const details = String(parts[1] || '').toLowerCase();
      if (details.includes('mimikyu-busted') || details.includes('eiscue-noice')) {
        this._brokenForms.add(`${p.side}|${p.name}`);
      }
    }

    try {
      this.state.applyLine(line);
      this.state.consumeAnimEvents();
    } catch (err) {
      if (this.debug) console.warn('[SmartBotAI] state applyLine warning', cmd, err);
    }
  }

  receiveError(error) {
    const msg = String(error?.message || error || '');
    if (this.debug) console.warn('[SmartBotAI] error:', msg);
    if (msg.startsWith('[Unavailable choice]') || msg.startsWith('[Invalid choice]')) {
      this._retryCount += 1;
      this.stats.retries += 1;
      if (this._retryCount === 1 && this._lastRequest) {
        const safe = this._buildSafeFallbackChoice(this._lastRequest);
        if (safe) {
          this.choose(safe);
          return;
        }
      }
      if (this._retryCount >= 2) {
        this.choose('default');
        return;
      }
      this.choose('default');
      return;
    }

    if (this.debug) console.error('[SmartBotAI] unhandled error:', msg);
  }

  _handleRequest(req) {
    this._lastRequest = req;
    this._retryCount = 0;

    try {
      this.state._syncFromRequest(req);
    } catch (err) {
      if (this.debug) console.warn('[SmartBotAI] _syncFromRequest warning', err);
    }

    if (!req || req.wait) return;

    try {
      if (req.teamPreview) {
        this.choose(this._chooseTeamPreview(req));
      } else if (req.forceSwitch) {
        this.choose(this._chooseForceSwitch(req));
      } else if (req.active) {
        this.choose(this._chooseActiveTurn(req));
      }
    } catch (err) {
      if (this.debug) console.error('[SmartBotAI] decision error, falling back:', err);
      const safe = this._buildSafeFallbackChoice(req);
      this.choose(safe || 'default');
    }
  }

  _buildSafeFallbackChoice(req) {
    if (!req || req.wait) return null;
    if (req.teamPreview) {
      const pickSize = req.maxChosenTeamSize || req.maxTeamSize || this.state.pickedTeamSize || req.side?.pokemon?.length || 6;
      const n = Math.min(pickSize, req.side?.pokemon?.length || 6);
      return `team ${Array.from({ length: n }, (_, i) => i + 1).join('')}`;
    }
    const pokemon = req.side?.pokemon || [];
    if (req.forceSwitch) {
      const used = new Set();
      const activeCount = req.forceSwitch.length;
      const parts = req.forceSwitch.map((must, i) => {
        if (!must) return 'pass';
        const reviving = Boolean(pokemon[i]?.reviving);
        for (let j = 1; j <= pokemon.length; j++) {
          const p = pokemon[j - 1];
          if (!p || used.has(j)) continue;
          if (!reviving && j <= activeCount) continue;
          const isFnt = String(p.condition || '').endsWith(' fnt');
          if (!reviving && isFnt) continue;
          if (reviving && !isFnt) continue;
          used.add(j);
          return `switch ${j}`;
        }
        return 'pass';
      });
      return parts.join(', ');
    }
    if (req.active) {
      const isDoubles = req.active.length >= 2;
      const foeActive = this.state.getFoeSide().active;
      const parts = req.active.map((act, i) => {
        const p = pokemon[i];
        if (!act || !p || String(p.condition || '').endsWith(' fnt') || p.commanding) {
          return 'pass';
        }
        const moves = act.moves || [];
        const usable = [];
        for (let m = 0; m < moves.length; m++) {
          const mv = moves[m];
          if (!mv || mv.disabled) continue;
          if (mv.pp === 0 && mv.id !== 'struggle') continue;
          usable.push({ idx: m + 1, mv });
        }
        if (!usable.length) return 'move 1';
        if (isDoubles) {
          for (const pick of usable) {
            if (!this._moveNeedsTarget(pick.mv.target)) return `move ${pick.idx}`;
            if (pick.mv.target === 'adjacentAlly' || pick.mv.target === 'adjacentAllyOrSelf') {
              const allySlot = this._firstLegalAllyTarget(i, pick.mv.target === 'adjacentAllyOrSelf');
              if (allySlot !== null) return `move ${pick.idx} ${allySlot}`;
              continue;
            }
            const t = this._firstLegalFoeTarget(foeActive);
            return t ? `move ${pick.idx} ${t}` : `move ${pick.idx}`;
          }
          return `move ${usable[0].idx}`;
        }
        return `move ${usable[0].idx}`;
      });
      return parts.join(', ');
    }
    return 'default';
  }

  _firstLegalFoeTarget(foeActive) {
    for (let j = 0; j < foeActive.length; j++) {
      const fp = foeActive[j];
      if (fp && !fp.fainted && !fp.commanding) return j + 1;
    }
    return 1;
  }

  _firstLegalAllyTarget(mySlot, allowSelf = false) {
    const myActive = this.state.getMySide().active;
    for (let j = 0; j < myActive.length; j++) {
      if (j === mySlot) continue;
      const ap = myActive[j];
      if (ap && !ap.fainted && !ap.commanding) return -(j + 1);
    }
    return allowSelf ? -(mySlot + 1) : null;
  }

  _moveNeedsTarget(target) {
    return target === 'normal' || target === 'any' || target === 'adjacentFoe' || target === 'adjacentAlly' || target === 'adjacentAllyOrSelf';
  }

  _isDoubles() {
    return this.state.isDoubles() || (this._lastRequest?.active?.length || 0) >= 2 || (this._lastRequest?.forceSwitch?.length || 0) >= 2;
  }

  _fieldSnapshot() {
    return {
      weather: this.state.weather?.id || '',
      terrain: this.state.terrain?.id || '',
      gravity: Boolean(this.state.pseudoWeather?.has('gravity')),
      trickroom: Boolean(this.state.pseudoWeather?.has('trickroom')),
    };
  }

  _jitter(amount = null) {
    const spread = amount ?? (this.difficulty === 'normal' ? 18 : 3);
    return (this._rng() * 2 - 1) * spread;
  }

  getKnownAbility(poke, isSelf, speciesOverride = null) {
    if (!poke) return '';
    if (speciesOverride) {
      const uniq = getUniqueSpeciesAbilities(speciesOverride);
      if (uniq.length === 1) return uniq[0];
    }
    if (isSelf) {
      return toID(poke.abilityId || poke.ability || poke.baseAbility || '');
    }
    if (poke.abilityId) return toID(poke.abilityId);
    if (poke.ability) return toID(poke.ability);
    const uniq = getUniqueSpeciesAbilities(poke.transformedSpecies || poke.species);
    return uniq.length === 1 ? uniq[0] : '';
  }

  getKnownItem(poke, isSelf) {
    if (!poke || poke.itemConsumed) return '';
    if (isSelf) return toID(poke.itemId || poke.item || '');
    return toID(poke.itemId || poke.item || '');
  }

  _getEffectiveMoveType(mv, attacker, isSelfAttacker, { teraTypeOverride = null, megaSpeciesOverride = null } = {}) {
    let type = mv.type || 'Normal';
    const id = mv.id;
    const abil = this.getKnownAbility(attacker, isSelfAttacker, megaSpeciesOverride);
    const isTera = Boolean(teraTypeOverride || (attacker?.terastallized && attacker.teraType && attacker.teraType !== 'Stellar'));
    const teraType = teraTypeOverride || attacker?.teraType;

    if (id === 'terablast' && isTera && teraType && teraType !== 'Stellar') {
      type = teraType;
    } else if (id === 'weatherball' && WEATHER_BALL_TYPE[this.state.weather?.id]) {
      type = WEATHER_BALL_TYPE[this.state.weather.id];
    } else if (id === 'revelationdance') {
      type = getEffectiveTypes(attacker, { teraTypeOverride, megaSpeciesOverride })[0] || type;
    } else if (type === 'Normal' && TYPE_ATE_ABILITIES[abil]) {
      type = TYPE_ATE_ABILITIES[abil];
    } else if (abil === 'normalize') {
      type = 'Normal';
    }
    return type;
  }

  getTypeEffectiveness(mv, attacker, defender, {
    isSelfAttacker = true,
    isSelfDefender = false,
    teraTypeOverride = null,
    megaSpeciesOverride = null,
    defTeraOverride = null,
    defMegaOverride = null,
  } = {}) {
    const field = this._fieldSnapshot();
    const moveType = this._getEffectiveMoveType(mv, attacker, isSelfAttacker, { teraTypeOverride, megaSpeciesOverride });
    const defTypes = getEffectiveTypes(defender, { teraTypeOverride: defTeraOverride, megaSpeciesOverride: defMegaOverride });
    const atkAbil = this.getKnownAbility(attacker, isSelfAttacker, megaSpeciesOverride);
    const defAbil = this.getKnownAbility(defender, isSelfDefender, defMegaOverride);
    const defItem = this.getKnownItem(defender, isSelfDefender);
    const ignoreAbil = MOLD_BREAKER_ABILITIES.has(atkAbil) || IGNORE_ABILITY_MOVES.has(mv.id);

    if (mv.priority > 0 && field.terrain === 'psychicterrain' && isGrounded(defender, field, ignoreAbil ? '' : defAbil, defMegaOverride)) {
      return { mult: 0, moveType, immuneReason: 'psychicterrain' };
    }

    if (mv.category === 'Status') {
      if (!ignoreAbil && defAbil === 'goodasgold') {
        return { mult: 0, moveType, immuneReason: 'goodasgold' };
      }
      if (mv.id === 'thunderwave' && defTypes.includes('Ground')) {
        return { mult: 0, moveType, immuneReason: 'type' };
      }
      if ((mv.id === 'spore' || mv.id === 'sleeppowder' || mv.id === 'stunspore' || mv.id === 'poisonpowder' || mv.id === 'leechseed') && defTypes.includes('Grass')) {
        return { mult: 0, moveType, immuneReason: 'type' };
      }
      if ((mv.id === 'spore' || mv.id === 'sleeppowder' || mv.id === 'stunspore' || mv.id === 'poisonpowder') && !ignoreAbil && defAbil === 'overcoat') {
        return { mult: 0, moveType, immuneReason: 'overcoat' };
      }
      if (mv.id === 'willowisp' && defTypes.includes('Fire')) {
        return { mult: 0, moveType, immuneReason: 'type' };
      }
      if ((mv.id === 'toxic' || mv.id === 'poisongas') && (defTypes.includes('Poison') || defTypes.includes('Steel')) && atkAbil !== 'corrosion') {
        return { mult: 0, moveType, immuneReason: 'type' };
      }
    }

    let mult = 1;
    if (mv.id === 'flyingpress') {
      mult = typeChartMult('Fighting', defTypes) * typeChartMult('Flying', defTypes);
    } else if (mv.id === 'freezedry') {
      for (const dt of defTypes) {
        if (dt === 'Water') mult *= 2;
        else mult *= typeChartMult('Ice', [dt]);
      }
    } else if (mv.id === 'thousandarrows') {
      for (const dt of defTypes) {
        if (dt === 'Flying') mult *= 1;
        else mult *= typeChartMult('Ground', [dt]);
      }
    } else {
      mult = typeChartMult(moveType, defTypes);
    }

    if (mult === 0 && (moveType === 'Normal' || moveType === 'Fighting') && (atkAbil === 'scrappy' || atkAbil === 'mindseye')) {
      const nonGhost = defTypes.filter((t) => t !== 'Ghost');
      mult = nonGhost.length ? typeChartMult(moveType, nonGhost) : 1;
    }

    if (mult === 0) return { mult: 0, moveType, immuneReason: 'type' };

    if (!ignoreAbil && mv.category !== 'Status') {
      if (moveType === 'Ground' && mv.id !== 'thousandarrows' && !field.gravity) {
        if (defAbil === 'levitate' || defItem === 'airballoon' || defAbil === 'eartheater') {
          return { mult: 0, moveType, immuneReason: defAbil || defItem };
        }
      }
      if (moveType === 'Water' && (defAbil === 'waterabsorb' || defAbil === 'stormdrain' || defAbil === 'dryskin')) {
        return { mult: 0, moveType, immuneReason: defAbil };
      }
      if (moveType === 'Electric' && (defAbil === 'voltabsorb' || defAbil === 'lightningrod' || defAbil === 'motordrive')) {
        return { mult: 0, moveType, immuneReason: defAbil };
      }
      if (moveType === 'Fire' && (defAbil === 'flashfire' || defAbil === 'wellbakedbody')) {
        return { mult: 0, moveType, immuneReason: defAbil };
      }
      if (moveType === 'Grass' && defAbil === 'sapsipper') {
        return { mult: 0, moveType, immuneReason: defAbil };
      }
      if (mv.flags?.bullet && defAbil === 'bulletproof') {
        return { mult: 0, moveType, immuneReason: 'bulletproof' };
      }
      if (mv.flags?.sound && defAbil === 'soundproof') {
        return { mult: 0, moveType, immuneReason: 'soundproof' };
      }
      if (defAbil === 'wonderguard' && mult <= 1) {
        return { mult: 0, moveType, immuneReason: 'wonderguard' };
      }
    }

    if (mv.category !== 'Status') {
      if (!ignoreAbil) {
        if (defAbil === 'thickfat' && (moveType === 'Fire' || moveType === 'Ice')) mult *= 0.5;
        if ((defAbil === 'heatproof' || defAbil === 'waterbubble') && moveType === 'Fire') mult *= 0.5;
        if (defAbil === 'purifyingsalt' && moveType === 'Ghost') mult *= 0.5;
        if (defAbil === 'fluffy') {
          if (moveType === 'Fire') mult *= 2;
          if (mv.flags?.contact) mult *= 0.5;
        }
        if ((defAbil === 'filter' || defAbil === 'solidrock' || defAbil === 'prismarmor') && mult > 1) {
          mult *= 0.75;
        }
        if (defAbil === 'dryskin' && moveType === 'Fire') mult *= 1.25;
      }
      if (atkAbil === 'tintedlens' && mult < 1) mult *= 2;
    }

    return { mult, moveType, immuneReason: null };
  }

  estimateStats(poke, isSelf, speciesOverride = null) {
    const sp = Dex.species.get(speciesOverride || poke?.transformedSpecies || poke?.species);
    const base = sp?.exists && sp.baseStats ? sp.baseStats : { hp: 80, atk: 80, def: 80, spa: 80, spd: 80, spe: 80 };
    const lv = poke?.level || 100;
    const calcBaseStat = (b, ev = 84, iv = 31) => Math.floor(((2 * b + iv + Math.floor(ev / 4)) * lv) / 100) + 5;
    const calcMaxHp = (b, ev = 84, iv = 31) => (b === 1 ? 1 : Math.floor(((2 * b + iv + Math.floor(ev / 4)) * lv) / 100) + lv + 10);

    let atk; let def; let spa; let spd; let spe; let maxhp;
    if (isSelf && poke?.stats) {
      atk = poke.stats.atk;
      def = poke.stats.def;
      spa = poke.stats.spa;
      spd = poke.stats.spd;
      spe = poke.stats.spe;
      maxhp = poke.maxhp > 1 ? poke.maxhp : calcMaxHp(base.hp);
      if (speciesOverride && poke.species) {
        const orig = Dex.species.get(poke.species)?.baseStats;
        if (orig) {
          atk = Math.max(1, Math.round(atk * (base.atk / Math.max(1, orig.atk))));
          def = Math.max(1, Math.round(def * (base.def / Math.max(1, orig.def))));
          spa = Math.max(1, Math.round(spa * (base.spa / Math.max(1, orig.spa))));
          spd = Math.max(1, Math.round(spd * (base.spd / Math.max(1, orig.spd))));
          spe = Math.max(1, Math.round(spe * (base.spe / Math.max(1, orig.spe))));
        }
      }
    } else {
      atk = calcBaseStat(base.atk);
      def = calcBaseStat(base.def);
      spa = calcBaseStat(base.spa);
      spd = calcBaseStat(base.spd);
      spe = calcBaseStat(base.spe);
      maxhp = calcMaxHp(base.hp);
    }

    const boosts = poke?.boosts || {};
    atk *= boostMult(boosts.atk);
    def *= boostMult(boosts.def);
    spa *= boostMult(boosts.spa);
    spd *= boostMult(boosts.spd);
    spe *= boostMult(boosts.spe);

    const abil = this.getKnownAbility(poke, isSelf, speciesOverride);
    const item = this.getKnownItem(poke, isSelf);
    const field = this._fieldSnapshot();
    const weather = field.weather;
    const side = poke?.side ? this.state._getSide(poke.side) : null;
    const types = getEffectiveTypes(poke, { megaSpeciesOverride: speciesOverride });

    if (poke?.status === 'brn' && abil !== 'guts') atk *= 0.5;
    if (poke?.status === 'par' && abil !== 'quickfeet') spe *= 0.5;

    if (abil === 'guts' && poke?.status) atk *= 1.5;
    if (abil === 'hugepower' || abil === 'purepower') atk *= 2;
    if (abil === 'hustle' || abil === 'gorillatactics') atk *= 1.5;
    if (abil === 'orichalcumpulse' && isSun(weather)) atk *= 1.333;
    if (abil === 'hadronengine' && field.terrain === 'electricterrain') spa *= 1.333;
    if (abil === 'supremeoverlord' && side?.pokemon) {
      const faintedCount = Math.min(5, side.pokemon.filter((p) => p?.fainted).length);
      if (faintedCount > 0) {
        const mult = 1 + 0.1 * faintedCount;
        atk *= mult;
        spa *= mult;
      }
    }
    if (abil === 'quickfeet' && poke?.status) spe *= 1.5;
    if (abil === 'chlorophyll' && isSun(weather)) spe *= 2;
    if (abil === 'swiftswim' && isRain(weather)) spe *= 2;
    if (abil === 'sandrush' && weather === 'sandstorm') spe *= 2;
    if (abil === 'slushrush' && isSnowOrHail(weather)) spe *= 2;
    if (abil === 'unburden' && poke?.itemConsumed) spe *= 2;

    if (weather === 'sandstorm' && types.includes('Rock')) spd *= 1.5;
    if (isSnowOrHail(weather) && types.includes('Ice')) def *= 1.5;

    if (item === 'choiceband') atk *= 1.5;
    if (item === 'choicespecs') spa *= 1.5;
    if (item === 'choicescarf') spe *= 1.5;
    if (item === 'assaultvest') spd *= 1.5;
    if (item === 'eviolite') { def *= 1.5; spd *= 1.5; }

    if (side?.conditions?.tailwind) spe *= 2;

    return {
      hp: maxhp,
      atk: Math.max(1, atk),
      def: Math.max(1, def),
      spa: Math.max(1, spa),
      spd: Math.max(1, spd),
      spe: Math.max(1, spe),
    };
  }

  _estimateMultiHit(mv, atkAbil, atkItem) {
    if (!mv.multihit) return 1;
    if (Array.isArray(mv.multihit)) {
      if (mv.multihit[0] === 2 && mv.multihit[1] === 5) {
        if (atkAbil === 'skilllink') return 5;
        if (atkItem === 'loadeddice') return 4.5;
        return 3.1;
      }
      return (mv.multihit[0] + mv.multihit[1]) / 2;
    }
    return Number(mv.multihit) || 1;
  }

  estimateDamagePct(attacker, defender, mv, {
    isDoubles = false,
    isSelfAttacker = true,
    isSelfDefender = false,
    teraTypeOverride = null,
    megaSpeciesOverride = null,
    defTeraOverride = null,
    defMegaOverride = null,
  } = {}) {
    if (!mv || mv.category === 'Status') return { pct: 0, koRatio: 0, mult: 1, acc: 1 };

    const acc = mv.accuracy === true ? 1 : clamp((Number(mv.accuracy) || 100) / 100, 0.2, 1);
    const { mult, moveType, immuneReason } = this.getTypeEffectiveness(mv, attacker, defender, {
      isSelfAttacker, isSelfDefender, teraTypeOverride, megaSpeciesOverride, defTeraOverride, defMegaOverride,
    });
    if (mult === 0) return { pct: 0, koRatio: 0, mult: 0, acc, immuneReason };

    const defStats = this.estimateStats(defender, isSelfDefender, defMegaOverride);
    const defHpPct = defender?.hpPercent ?? 100;

    if (mv.id === 'seismictoss' || mv.id === 'nightshade') {
      const pct = ((attacker?.level || 100) / defStats.hp) * 100;
      return { pct, koRatio: pct / Math.max(1, defHpPct), mult: 1, acc };
    }
    if (mv.id === 'superfang' || mv.id === 'ruination' || mv.id === 'naturesmadness') {
      const pct = defHpPct * 0.5;
      return { pct, koRatio: 0.5, mult: 1, acc };
    }
    if (mv.id === 'endeavor') {
      const atkStats = this.estimateStats(attacker, isSelfAttacker, megaSpeciesOverride);
      const curAtk = atkStats.hp * ((attacker?.hpPercent ?? 100) / 100);
      const curDef = defStats.hp * (defHpPct / 100);
      const pct = Math.max(0, ((curDef - curAtk) / defStats.hp) * 100);
      return { pct, koRatio: pct / Math.max(1, defHpPct), mult: 1, acc };
    }

    let bp = Number(mv.basePower) || 0;
    if (mv.id === 'acrobatics') {
      const item = this.getKnownItem(attacker, isSelfAttacker);
      bp = item ? 55 : 110;
    } else if (mv.id === 'weatherball' && WEATHER_BALL_TYPE[this.state.weather?.id]) {
      bp = 100;
    } else if (mv.id === 'facade' && attacker?.status) {
      bp = 140;
    } else if (mv.id === 'hex' && defender?.status) {
      bp = 130;
    } else if (mv.id === 'venoshock' && (defender?.status === 'psn' || defender?.status === 'tox')) {
      bp = 130;
    } else if (mv.id === 'brine' && defHpPct <= 50) {
      bp = 130;
    } else if (mv.id === 'knockoff' && this.getKnownItem(defender, isSelfDefender)) {
      bp = Math.round(bp * 1.5);
    } else if (mv.id === 'gyroball' || mv.id === 'electroball' || mv.id === 'heavyslam' || mv.id === 'heatcrash' || mv.id === 'lowkick' || mv.id === 'grassknot') {
      bp = Math.max(bp, 75);
    } else if (mv.id === 'eruption' || mv.id === 'waterspout' || mv.id === 'dragonenergy') {
      bp = Math.max(1, Math.round(150 * ((attacker?.hpPercent ?? 100) / 100)));
    } else if (mv.id === 'storedpower' || mv.id === 'powertrip') {
      const b = attacker?.boosts || {};
      const sum = Math.max(0, b.atk || 0) + Math.max(0, b.def || 0) + Math.max(0, b.spa || 0) + Math.max(0, b.spd || 0) + Math.max(0, b.spe || 0);
      bp = 20 + 20 * sum;
    } else if (mv.id === 'bodypress' || mv.id === 'foulplay') {
      bp = Number(mv.basePower) || 80;
    } else if (mv.id === 'terablast') {
      bp = (teraTypeOverride === 'Stellar' || attacker?.teraType === 'Stellar') && (teraTypeOverride || attacker?.terastallized) ? 100 : 80;
    } else if (bp === 0 && mv.id === 'struggle') {
      bp = 50;
    } else if (bp === 0) {
      bp = 60;
    }

    const atkAbil = this.getKnownAbility(attacker, isSelfAttacker, megaSpeciesOverride);
    const atkItem = this.getKnownItem(attacker, isSelfAttacker);
    const atkStats = this.estimateStats(attacker, isSelfAttacker, megaSpeciesOverride);

    let atkVal = mv.category === 'Physical' ? atkStats.atk : atkStats.spa;
    let defVal = mv.category === 'Physical' ? defStats.def : defStats.spd;
    if (mv.id === 'bodypress') atkVal = atkStats.def;
    if (mv.id === 'foulplay') atkVal = defStats.atk;
    if (mv.id === 'psyshock' || mv.id === 'psystrike' || mv.id === 'secretsword') defVal = defStats.def;
    if (mv.id === 'terablast' && (teraTypeOverride || attacker?.terastallized) && atkStats.atk > atkStats.spa) {
      atkVal = atkStats.atk;
      defVal = defStats.def;
    }
    if (mv.id === 'photongeyser' && atkStats.atk > atkStats.spa) {
      atkVal = atkStats.atk;
      defVal = defStats.def;
    }

    if (mv.id === 'poltergeist' && defender?.itemConsumed) {
      return { pct: 0, koRatio: 0, mult: 0, acc, immuneReason: 'noitem' };
    }

    const hits = this._estimateMultiHit(mv, atkAbil, atkItem);

    if (mv.type === 'Normal' && mv.id !== 'weatherball' && TYPE_ATE_ABILITIES[atkAbil]) bp = Math.round(bp * 1.2);

    if (atkAbil === 'technician' && bp <= 60) bp = Math.round(bp * 1.5);
    if (atkAbil === 'toughclaws' && mv.flags?.contact) bp = Math.round(bp * 1.3);
    if (atkAbil === 'sharpness' && mv.flags?.slicing) bp = Math.round(bp * 1.5);
    if (atkAbil === 'strongjaw' && mv.flags?.bite) bp = Math.round(bp * 1.5);
    if (atkAbil === 'ironfist' && mv.flags?.punch) bp = Math.round(bp * 1.2);
    if (atkAbil === 'sheerforce' && (mv.secondary || mv.secondaries)) bp = Math.round(bp * 1.3);

    const defAbil = this.getKnownAbility(defender, isSelfDefender, defMegaOverride);
    const ignoreAbil = MOLD_BREAKER_ABILITIES.has(atkAbil) || IGNORE_ABILITY_MOVES.has(mv.id);
    if (!ignoreAbil && defAbil === 'unaware') {
      const ab = attacker?.boosts || {};
      if (mv.category === 'Physical' && mv.id !== 'bodypress' && mv.id !== 'foulplay' && (ab.atk || 0) !== 0) {
        atkVal /= boostMult(ab.atk);
      } else if (mv.category === 'Special' && (ab.spa || 0) !== 0) {
        atkVal /= boostMult(ab.spa);
      }
    }
    if (atkAbil === 'unaware') {
      const db = defender?.boosts || {};
      if (mv.category === 'Physical' && (db.def || 0) !== 0) defVal /= boostMult(db.def);
      else if (mv.category === 'Special' && (db.spd || 0) !== 0) defVal /= boostMult(db.spd);
    }
    const activeFieldAbils = new Set();
    for (const ap of [...this.state.getMySide().active, ...this.state.getFoeSide().active]) {
      if (ap && !ap.fainted && !ap.commanding) {
        const ab = this.getKnownAbility(ap, ap.side === this.sideId);
        if (ab) activeFieldAbils.add(ab);
      }
    }
    if (mv.category === 'Physical') {
      if ((atkAbil === 'swordofruin' || activeFieldAbils.has('swordofruin')) && defAbil !== 'swordofruin') {
        defVal = Math.max(1, defVal * 0.75);
      }
      if ((defAbil === 'tabletsofruin' || activeFieldAbils.has('tabletsofruin')) && atkAbil !== 'tabletsofruin') {
        atkVal = Math.max(1, atkVal * 0.75);
      }
    } else if (mv.category === 'Special') {
      if ((atkAbil === 'beadsofruin' || activeFieldAbils.has('beadsofruin')) && defAbil !== 'beadsofruin') {
        defVal = Math.max(1, defVal * 0.75);
      }
      if ((defAbil === 'vesselofruin' || activeFieldAbils.has('vesselofruin')) && atkAbil !== 'vesselofruin') {
        atkVal = Math.max(1, atkVal * 0.75);
      }
    }

    const lv = attacker?.level || 100;
    let dmg = (((2 * lv) / 5 + 2) * bp * (atkVal / Math.max(1, defVal))) / 50 + 2;

    const baseTypes = getPokemonBaseTypes(attacker, megaSpeciesOverride);
    const teraType = teraTypeOverride || (attacker?.terastallized ? attacker.teraType : null);
    let stab = 1;
    if (teraType && teraType !== 'Stellar') {
      if (moveType === teraType && baseTypes.includes(moveType)) {
        stab = atkAbil === 'adaptability' ? 2.25 : 2.0;
      } else if (moveType === teraType || baseTypes.includes(moveType)) {
        stab = atkAbil === 'adaptability' ? 2.0 : 1.5;
      }
    } else if (baseTypes.includes(moveType)) {
      stab = atkAbil === 'adaptability' ? 2.0 : 1.5;
    }
    let effMult = mult;
    if (!ignoreAbil && defAbil === 'terashell' && defHpPct >= 99.5 && mult > 0) {
      effMult = 0.5;
    }
    dmg *= stab;
    dmg *= effMult;

    const isSpread = mv.target === 'allAdjacentFoes' || mv.target === 'allAdjacent';
    if (isDoubles && isSpread) {
      const liveFoes = this.state.getFoeSide().active.filter((p) => p && !p.fainted && !p.commanding).length;
      if (liveFoes >= 2 || mv.target === 'allAdjacent') dmg *= 0.75;
    }

    const field = this._fieldSnapshot();
    if (isSun(field.weather)) {
      if (moveType === 'Fire') dmg *= 1.5;
      if (moveType === 'Water') dmg *= 0.5;
    } else if (isRain(field?.weather)) {
      if (moveType === 'Water') dmg *= 1.5;
      if (moveType === 'Fire') dmg *= 0.5;
    }

    const atkGrounded = isGrounded(attacker, field, atkAbil, megaSpeciesOverride);
    const defGrounded = isGrounded(defender, field, this.getKnownAbility(defender, isSelfDefender, defMegaOverride), defMegaOverride);
    if (field?.terrain === 'electricterrain' && atkGrounded && moveType === 'Electric') dmg *= 1.3;
    if (field?.terrain === 'grassyterrain' && atkGrounded && moveType === 'Grass') dmg *= 1.3;
    if (field?.terrain === 'psychicterrain' && atkGrounded && moveType === 'Psychic') dmg *= 1.3;
    if (field?.terrain === 'mistyterrain' && defGrounded && moveType === 'Dragon') dmg *= 0.5;
    if (field?.terrain === 'grassyterrain' && defGrounded && (mv.id === 'earthquake' || mv.id === 'bulldoze' || mv.id === 'magnitude')) dmg *= 0.5;

    const defSide = defender?.side ? this.state._getSide(defender.side) : null;
    if (defSide && !mv.infiltrates && atkAbil !== 'infiltrator' && mv.id !== 'brickbreak' && mv.id !== 'psychicfangs') {
      const screenMult = isDoubles ? 0.66 : 0.5;
      if (defSide.conditions?.auroraveil) dmg *= screenMult;
      else if (mv.category === 'Physical' && defSide.conditions?.reflect) dmg *= screenMult;
      else if (mv.category === 'Special' && defSide.conditions?.lightscreen) dmg *= screenMult;
    }

    if (atkItem === 'lifeorb') dmg *= 1.3;
    if (atkItem === 'expertbelt' && effMult > 1) dmg *= 1.2;
    if (!ignoreAbil && (defAbil === 'multiscale' || defAbil === 'shadowshield') && defHpPct >= 99.5) {
      dmg *= 0.5;
    }

    dmg *= 0.925 * hits;

    const pct = clamp((dmg / Math.max(1, defStats.hp)) * 100, 0, 250);
    const defItem = this.getKnownItem(defender, isSelfDefender);
    const defKey = this._pokeKey(defender);
    const hasDisguise = !ignoreAbil && defAbil === 'disguise' && !this._brokenForms.has(defKey);
    const hasIceFace = !ignoreAbil && defAbil === 'iceface' && mv.category === 'Physical' && !this._brokenForms.has(defKey);
    const hasSurvival = defHpPct >= 99.5 && ((!ignoreAbil && defAbil === 'sturdy') || defItem === 'focussash');
    let koRatio = pct / Math.max(1, defHpPct);
    if ((hasSurvival || hasDisguise || hasIceFace) && hits <= 1 && koRatio >= 0.95) {
      koRatio = 0.92;
    }
    return {
      pct,
      koRatio,
      mult: effMult,
      acc,
      moveType,
      hits,
      hasSurvival,
      hasBarrier: hasDisguise || hasIceFace,
    };
  }

  _outspeeds(a, aIsSelf, b, bIsSelf, { aMega = null, bMega = null } = {}) {
    const aSpe = this.estimateStats(a, aIsSelf, aMega).spe;
    const bSpe = this.estimateStats(b, bIsSelf, bMega).spe;
    const trickRoom = this._fieldSnapshot().trickroom;
    return trickRoom ? aSpe < bSpe : aSpe > bSpe;
  }

  estimateFoeMaxThreatPct(myPoke, foes, { isDoubles = false, teraTypeOverride = null, megaSpeciesOverride = null } = {}) {
    let maxThreat = 0;
    let fasterThreat = false;
    const defProxy = { ...myPoke };
    for (const foe of foes) {
      if (!foe || foe.fainted || foe.commanding) continue;
      let foeBest = 0;
      const revealed = Array.isArray(foe.moves) ? foe.moves : [];
      for (const rm of revealed) {
        const mv = Dex.moves.get(rm.id || rm.name);
        if (!mv?.exists || mv.category === 'Status') continue;
        const est = this.estimateDamagePct(foe, defProxy, mv, {
          isDoubles,
          isSelfAttacker: false,
          isSelfDefender: true,
          defTeraOverride: teraTypeOverride,
          defMegaOverride: megaSpeciesOverride,
        });
        foeBest = Math.max(foeBest, est.pct * est.acc);
      }

      if (revealed.length < 4) {
        const foeTypes = getEffectiveTypes(foe);
        const foeStats = this.estimateStats(foe, false);
        const cat = foeStats.atk >= foeStats.spa ? 'Physical' : 'Special';
        for (const t of foeTypes) {
          const hypo = { id: 'hypostab', type: t, category: cat, basePower: 85, accuracy: 100, priority: 0, target: 'normal', flags: {} };
          const est = this.estimateDamagePct(foe, defProxy, hypo, {
            isDoubles,
            isSelfAttacker: false,
            isSelfDefender: true,
            defTeraOverride: teraTypeOverride,
            defMegaOverride: megaSpeciesOverride,
          });

          foeBest = Math.max(foeBest, est.pct * 0.92);
        }
      }

      if (foeBest > maxThreat) {
        maxThreat = foeBest;
        fasterThreat = this._outspeeds(foe, false, myPoke, true, { bMega: megaSpeciesOverride });
      }
    }
    return { maxThreat, fasterThreat };
  }

  _estimateHazardDamagePct(poke) {
    const conds = this.state.getMySide().conditions || {};
    const abil = this.getKnownAbility(poke, true);
    const item = this.getKnownItem(poke, true);
    if (item === 'heavydutyboots' || abil === 'magicguard') return { dmgPct: 0, toxicPoison: false, stickyWeb: false };

    let dmgPct = 0;
    const types = getEffectiveTypes(poke);
    if (conds.stealthrock) {
      dmgPct += 12.5 * typeChartMult('Rock', types);
    }
    const grounded = isGrounded(poke, this._fieldSnapshot(), abil);
    if (grounded) {
      const spikesLayers = conds.spikes?.layers || 0;
      if (spikesLayers === 1) dmgPct += 12.5;
      else if (spikesLayers === 2) dmgPct += 16.67;
      else if (spikesLayers >= 3) dmgPct += 25;
    }
    const toxicPoison = Boolean(grounded && conds.toxicspikes && !poke.status && !types.includes('Poison') && !types.includes('Steel'));
    const stickyWeb = Boolean(grounded && conds.stickyweb && abil !== 'clearbody' && abil !== 'defiant' && abil !== 'competitive');
    return { dmgPct, toxicPoison, stickyWeb };
  }

  _countAlive(side) {
    return (side?.pokemon || []).filter((p) => p && !p.fainted).length;
  }

  _sideHasHazards(side) {
    const c = side?.conditions || {};
    return Boolean(c.stealthrock || c.spikes?.layers || c.toxicspikes?.layers || c.stickyweb);
  }

  _scoreSwitchCandidate(benchPoke, foes, isDoubles) {
    if (!benchPoke || benchPoke.fainted) return -999;
    const hz = this._estimateHazardDamagePct(benchPoke);
    const curHp = benchPoke.hpPercent ?? 100;
    if (hz.dmgPct >= curHp - 1) return -999;

    let score = 0;
    const hpAfterHazards = curHp - hz.dmgPct;
    score -= hz.dmgPct * 1.4;
    if (hz.toxicPoison) score -= 18;
    if (hz.stickyWeb) score -= 10;

    const { maxThreat, fasterThreat } = this.estimateFoeMaxThreatPct(
      { ...benchPoke, hpPercent: hpAfterHazards },
      foes,
      { isDoubles },
    );
    score -= maxThreat * (this.difficulty === 'smart' ? 0.9 : 0.65);
    if (maxThreat >= hpAfterHazards && fasterThreat) score -= 60;

    let bestReturn = 0;
    let canKO = false;
    for (const foe of foes) {
      if (!foe || foe.fainted || foe.commanding) continue;
      for (const mObj of benchPoke.moves || []) {
        const mv = Dex.moves.get(mObj.id || mObj.name);
        if (!mv?.exists || mv.category === 'Status') continue;
        const est = this.estimateDamagePct(benchPoke, foe, mv, { isDoubles, isSelfAttacker: true });
        if (est.pct > bestReturn) bestReturn = est.pct;
        if (est.koRatio >= 0.95 && est.acc >= 0.75) {
          if (this._outspeeds(benchPoke, true, foe, false) || mv.priority > 0) canKO = true;
        }
      }
    }
    score += bestReturn * 0.8;
    if (canKO) score += 28;

    const liveFoes = foes.filter((f) => f && !f.fainted && !f.commanding);
    if (liveFoes.length && liveFoes.every((f) => this._outspeeds(benchPoke, true, f, false))) {
      score += 12;
    }

    score += (hpAfterHazards - 50) * 0.28;
    if (benchPoke.status === 'brn' || benchPoke.status === 'par' || benchPoke.status === 'tox') score -= 10;
    if (benchPoke.status === 'slp') score -= 24;

    return score + this._jitter(this.difficulty === 'normal' ? 10 : 2);
  }

  _scoreSingleMove(myPoke, mySlot, mvData, activeReq, foes, allies, isDoubles, { teraTypeOverride = null, megaSpeciesOverride = null, reservedKOTargets = null } = {}) {
    const mv = Dex.moves.get(normalizeMoveId(mvData.id || mvData.move));
    if (!mv?.exists) return { score: -999, target: null, isAttack: false };

    const reqTarget = mvData.target || mv.target;
    const isPivot = PIVOT_MOVES.has(mv.id);
    const hasBench = this._countAlive(this.state.getMySide()) > this.state.getMySide().active.filter((p) => p && !p.fainted).length;
    const liveFoes = foes.filter((f) => f && !f.fainted && !f.commanding);
    const liveAllies = allies.filter((p) => p && !p.fainted && !p.commanding);
    const myHpPct = myPoke.hpPercent ?? 100;
    const turnsHere = this._turnsOnField.get(this._pokeKey(myPoke)) || 0;
    const { maxThreat, fasterThreat } = this.estimateFoeMaxThreatPct(myPoke, liveFoes, {
      isDoubles, teraTypeOverride, megaSpeciesOverride,
    });
    const inDanger = maxThreat >= myHpPct * 0.85;
    const myItem = this.getKnownItem(myPoke, true);
    const isChoiceUser = CHOICE_ITEMS.has(myItem);
    const failStreak = this._failedMoveStreak.get(`${this._pokeKey(myPoke)}|${mv.id}`) || 0;
    const foeBoostSum = (f) => {
      const b = f?.boosts || {};
      return Math.max(0, b.atk || 0) + Math.max(0, b.spa || 0) + Math.max(0, b.spe || 0) + Math.max(0, b.def || 0) + Math.max(0, b.spd || 0);
    };
    const foeSettingUp = liveFoes.some((f) => foeBoostSum(f) >= 2 || this._foeLastMove.get(this._pokeKey(f))?.isSetup);
    const failPenalty = failStreak >= 2 ? 150 : failStreak === 1 ? 75 : 0;

    if (FAKE_OUT_MOVES.has(mv.id) && turnsHere > 0) {
      return { score: -999, target: null, isAttack: false };
    }

    if (mv.category === 'Status') {
      const targetSlot = this._pickStatusTarget(mv, reqTarget, mySlot, foes, allies, isDoubles);
      if (this._moveNeedsTarget(reqTarget) && targetSlot === null) {
        return { score: -999, target: null, isAttack: false };
      }

      if (isChoiceUser && mv.id !== 'trick' && mv.id !== 'switcheroo' && !SELF_KO_MOVES.has(mv.id) && !isPivot) {
        return { score: -125, target: targetSlot, isAttack: false };
      }

      if (mv.id === 'trick' || mv.id === 'switcheroo') {
        if (isChoiceUser) {
          return { score: foeSettingUp ? 85 : 62, target: targetSlot, isAttack: false };
        }
        return { score: -40, target: targetSlot, isAttack: false };
      }

      if (mv.id === 'haze' || mv.id === 'whirlwind' || mv.id === 'roar' || mv.id === 'topsyturvy') {
        const maxBoost = liveFoes.reduce((mx, f) => Math.max(mx, foeBoostSum(f)), 0);
        if (maxBoost >= 2) {
          return { score: 96 + maxBoost * 8 - failPenalty, target: targetSlot, isAttack: false };
        }
        return { score: -65, target: targetSlot, isAttack: false };
      }

      if (PROTECT_MOVES.has(mv.id)) {
        const streak = this._protectStreak.get(mySlot) || 0;
        if (streak > 0) return { score: -140, target: null, isAttack: false };
        if (isDoubles) {
          if (inDanger && liveAllies.length > 0) return { score: this.difficulty === 'smart' ? 74 : 46, target: null, isAttack: false };
          if (myHpPct < 45) return { score: 42, target: null, isAttack: false };
          return { score: 16, target: null, isAttack: false };
        }
        const foePoisonOrBurn = liveFoes.some((f) => f.status === 'tox' || f.status === 'brn' || f.status === 'psn');
        const hasLefties = this.getKnownItem(myPoke, true) === 'leftovers';
        if (foePoisonOrBurn || (hasLefties && myHpPct < 80)) return { score: 38, target: null, isAttack: false };
        return { score: -12, target: null, isAttack: false };
      }

      if (RECOVERY_MOVES.has(mv.id)) {
        if (myHpPct > 82) return { score: -65, target: null, isAttack: false };
        if (mv.id === 'rest' && myPoke.status === 'slp') return { score: -100, target: null, isAttack: false };
        if (maxThreat >= myHpPct && fasterThreat && myHpPct < 45) return { score: -45, target: null, isAttack: false };
        let s = (85 - myHpPct) * 1.45;
        if (mv.id === 'strengthsap') s += 18;
        if (mv.id === 'rest' && !myPoke.status) s -= 20;
        return { score: s, target: null, isAttack: false };
      }

      if (HAZARD_MOVES.has(mv.id)) {
        const foeSide = this.state.getFoeSide();
        const foeConds = foeSide.conditions || {};
        const foeAlive = this._countAlive(foeSide);
        const foeMagicBounce = liveFoes.some((f) => this.getKnownAbility(f, false) === 'magicbounce');
        if (foeMagicBounce) return { score: -120, target: null, isAttack: false };
        if (foeAlive <= 1) return { score: -100, target: null, isAttack: false };
        if (mv.id === 'stealthrock' && foeConds.stealthrock) return { score: -100, target: null, isAttack: false };
        if (mv.id === 'spikes' && (foeConds.spikes?.layers || 0) >= 3) return { score: -100, target: null, isAttack: false };
        if (mv.id === 'toxicspikes' && (foeConds.toxicspikes?.layers || 0) >= 2) return { score: -100, target: null, isAttack: false };
        if (mv.id === 'stickyweb' && foeConds.stickyweb) return { score: -100, target: null, isAttack: false };
        if (isDoubles) return { score: foeAlive >= 4 ? 32 : -15, target: null, isAttack: false };
        let s = mv.id === 'stealthrock' ? 72 : mv.id === 'stickyweb' ? 68 : 54;
        if (foeAlive >= 4) s += 18;
        if (inDanger && fasterThreat) s -= 45;
        if (foeSettingUp) s -= 40;
        return { score: s - failPenalty, target: null, isAttack: false };
      }

      if (REMOVAL_MOVES.has(mv.id)) {
        const myHaz = this._sideHasHazards(this.state.getMySide());
        if (mv.id === 'tidyup') {
          const boostS = myHpPct >= 60 ? 58 : 20;
          return { score: myHaz && hasBench ? boostS + 32 : boostS, target: null, isAttack: false };
        }
        if (myHaz && hasBench) return { score: 66, target: targetSlot, isAttack: false };
        return { score: -60, target: targetSlot, isAttack: false };
      }

      if (mv.id === 'tailwind') {
        if (this.state.getMySide().conditions?.tailwind) return { score: -100, target: null, isAttack: false };
        return { score: isDoubles ? (inDanger ? 55 : 82) : 48, target: null, isAttack: false };
      }
      if (mv.id === 'trickroom') {
        const activeTR = this._fieldSnapshot().trickroom;
        const mySpe = this.estimateStats(myPoke, true, megaSpeciesOverride).spe;
        const foeAvgSpe = liveFoes.length ? liveFoes.reduce((acc, f) => acc + this.estimateStats(f, false).spe, 0) / liveFoes.length : 100;
        const wantTR = mySpe < foeAvgSpe - 10;
        if (activeTR && wantTR) return { score: -120, target: null, isAttack: false };
        if (!activeTR && wantTR) return { score: isDoubles ? 86 : 64, target: null, isAttack: false };
        return { score: -85, target: null, isAttack: false };
      }

      if (SCREEN_MOVES.has(mv.id)) {
        const myConds = this.state.getMySide().conditions || {};
        if (myConds[mv.id]) return { score: -100, target: null, isAttack: false };
        if (mv.id === 'auroraveil') {
          if (!isSnowOrHail(this._fieldSnapshot().weather)) return { score: -100, target: null, isAttack: false };
          return { score: isDoubles ? 78 : 70, target: null, isAttack: false };
        }
        return { score: isDoubles ? 64 : 58, target: null, isAttack: false };
      }

      if (WEATHER_SETTERS[mv.id]) {
        if (this._fieldSnapshot().weather === WEATHER_SETTERS[mv.id]) return { score: -100, target: null, isAttack: false };
        return { score: 42, target: null, isAttack: false };
      }
      if (TERRAIN_SETTERS[mv.id]) {
        if (this._fieldSnapshot().terrain === TERRAIN_SETTERS[mv.id]) return { score: -100, target: null, isAttack: false };
        return { score: 44, target: null, isAttack: false };
      }

      if (BOOST_MOVES[mv.id]) {
        const bInfo = BOOST_MOVES[mv.id];
        const bCur = myPoke.boosts || {};
        const primaryKey = Object.keys(bInfo)[0];
        if ((bCur[primaryKey] || 0) >= 3) return { score: -85, target: null, isAttack: false };
        if (mv.id === 'bellydrum' && myHpPct <= 55) return { score: -120, target: null, isAttack: false };
        if (myHpPct < 50 || (inDanger && fasterThreat)) return { score: -75, target: null, isAttack: false };
        let s = isDoubles ? 44 : 66;
        if (myHpPct >= 80 && !inDanger) s += 20;
        if (Object.keys(bInfo).length >= 2) s += 12;
        if ((bCur[primaryKey] || 0) === 0) s += 8;
        return { score: s, target: null, isAttack: false };
      }

      if (STATUS_MOVES_MAP[mv.id]) {
        const desired = STATUS_MOVES_MAP[mv.id];
        const foe = targetSlot && targetSlot > 0 ? foes[targetSlot - 1] : liveFoes[0];
        if (!foe || foe.fainted || foe.commanding) return { score: -100, target: targetSlot, isAttack: false };
        if (foe.status || foe.volatiles?.has('substitute')) return { score: -105, target: targetSlot, isAttack: false };
        const eff = this.getTypeEffectiveness(mv, myPoke, foe, { isSelfAttacker: true, megaSpeciesOverride });
        if (eff.mult === 0) return { score: -110, target: targetSlot, isAttack: false };
        const foeAbil = this.getKnownAbility(foe, false);
        if (foeAbil === 'purifyingsalt' || foeAbil === 'magicbounce' || foeAbil === 'comatose' || foeAbil === 'goodasgold') {
          return { score: -110, target: targetSlot, isAttack: false };
        }
        const fieldSnap = this._fieldSnapshot();
        if (fieldSnap.terrain === 'mistyterrain' && isGrounded(foe, fieldSnap, foeAbil)) {
          return { score: -105, target: targetSlot, isAttack: false };
        }
        if (desired === 'slp' && fieldSnap.terrain === 'electricterrain' && isGrounded(foe, fieldSnap, foeAbil)) {
          return { score: -105, target: targetSlot, isAttack: false };
        }
        if (desired === 'slp') return { score: mv.id === 'spore' ? 88 : 58, target: targetSlot, isAttack: false };
        if (desired === 'brn') {
          const fs = this.estimateStats(foe, false);
          return { score: fs.atk >= fs.spa ? 68 : 26, target: targetSlot, isAttack: false };
        }
        if (desired === 'par') {
          const faster = this._outspeeds(foe, false, myPoke, true, { bMega: megaSpeciesOverride });
          return { score: faster ? 66 : 36, target: targetSlot, isAttack: false };
        }
        if (desired === 'tox' || desired === 'psn') {
          return { score: isDoubles ? 28 : 58, target: targetSlot, isAttack: false };
        }
      }

      if (REDIRECT_MOVES.has(mv.id)) {
        if (!isDoubles || !liveAllies.length) return { score: -90, target: null, isAttack: false };
        return { score: myHpPct > 55 ? 58 : 28, target: null, isAttack: false };
      }

      if (ALLY_SUPPORT_MOVES.has(mv.id)) {
        if (!isDoubles || !liveAllies.length) return { score: -95, target: null, isAttack: false };
        if (mv.id === 'healpulse') {
          const ally = targetSlot && targetSlot < 0 ? allies[-targetSlot - 1] : liveAllies[0];
          return { score: ally && ally.hpPercent < 55 ? 62 : -30, target: targetSlot, isAttack: false };
        }
        return { score: 40, target: targetSlot, isAttack: false };
      }

      if (mv.id === 'taunt' || mv.id === 'encore') {
        const foe = targetSlot && targetSlot > 0 ? foes[targetSlot - 1] : liveFoes[0];
        if (!foe || foe.volatiles?.has(mv.id)) return { score: -100, target: targetSlot, isAttack: false };
        const foeLast = this._foeLastMove.get(this._pokeKey(foe));
        const isSetupOrStatus = Boolean(foeLast?.isSetup || foeLast?.isStatus || foeBoostSum(foe) >= 2);
        let sc = isDoubles ? 42 : 48;
        if (mv.id === 'encore' && (foeLast?.isSetup || foeLast?.isStatus)) sc = 92;
        else if (mv.id === 'taunt' && isSetupOrStatus) sc = 84;
        return { score: sc - failPenalty, target: targetSlot, isAttack: false };
      }

      if (isPivot && hasBench) {
        return { score: (inDanger ? 62 : 34) - failPenalty, target: targetSlot, isAttack: false };
      }

      return { score: 15 - failPenalty, target: targetSlot, isAttack: false };
    }

    const isSpreadFoes = mv.target === 'allAdjacentFoes';
    const isSpreadAll = mv.target === 'allAdjacent';
    const isSelfKO = SELF_KO_MOVES.has(mv.id);

    const evalTarget = (foe) => {
      const est = this.estimateDamagePct(myPoke, foe, mv, {
        isDoubles, isSelfAttacker: true, teraTypeOverride, megaSpeciesOverride,
      });
      if (est.mult === 0) return -180;
      const foeLast = this._foeLastMove.get(this._pokeKey(foe));
      const isCondPrio = CONDITIONAL_PRIORITY_MOVES.has(mv.id);
      const foeMoves = Array.isArray(foe.moves) ? foe.moves : [];
      const foeRevealedSetup = foeMoves.some((m) => Boolean(BOOST_MOVES[normalizeMoveId(m.id || m.name)]));
      const foeRevealedPrio = foeMoves.some((m) => (Number(Dex.moves.get(normalizeMoveId(m.id || m.name))?.priority) || 0) > 0);
      const condReliability = isCondPrio
        ? (foeRevealedSetup ? 0.60 : 0.78)
        : 1;
      let val = est.pct * est.acc * 1.15 * condReliability;
      const faster = this._outspeeds(myPoke, true, foe, false, { aMega: megaSpeciesOverride }) || (mv.priority > 0);
      if (est.koRatio >= 1.0 && est.acc >= 0.65) {
        val += (faster ? 65 : 40) * est.acc * condReliability;
      } else if (est.koRatio >= 0.5 && est.acc >= 0.75) {
        val += 14 * est.acc * condReliability;
      }
      if (est.hasSurvival && est.hits >= 2) val += 32;
      if (est.hasBarrier && est.hits >= 2) val += 26;
      const defAbilEval = this.getKnownAbility(foe, false);
      const defItemEval = this.getKnownItem(foe, false);
      if (mv.flags?.contact && (defItemEval === 'rockyhelmet' || defAbilEval === 'roughskin' || defAbilEval === 'ironbarbs')) {
        val -= myHpPct <= 30 ? 48 : 14;
      }
      const blocksDrops = defItemEval === 'clearamulet' || defAbilEval === 'clearbody' || defAbilEval === 'whitesmoke' || defAbilEval === 'fullmetalbody';
      if (reservedKOTargets && reservedKOTargets.has(this._pokeKey(foe))) {
        val -= 55;
      }
      const prioBonusAllowed = !isCondPrio || (failStreak === 0 && !foeLast?.isStatus && !foeLast?.isSetup && !foeRevealedSetup);
      if (prioBonusAllowed) {
        if (mv.priority > 0 && inDanger && est.koRatio >= 0.9) val += 36;
        if (mv.priority > 0 && inDanger && fasterThreat) val += 22;
      }
      if (isCondPrio) {
        if (mv.id === 'upperhand' && !(foeLast?.priority > 0) && !foeRevealedPrio) {
          val -= 95;
        }
        if (foeLast?.isSetup) val -= 85;
        else if (foeLast?.isStatus) val -= 55;
        if (failStreak >= 1) val -= 85 * failStreak;
      }
      if (ANTI_SETUP_MOVES.has(mv.id) && foeBoostSum(foe) >= 2 && est.mult > 0) {
        val += 65;
      }
      if (failPenalty > 0) val -= failPenalty;
      if (FAKE_OUT_MOVES.has(mv.id) && turnsHere === 0 && est.mult > 0) {
        if (mv.id === 'fakeout' && (defAbilEval === 'innerfocus' || defAbilEval === 'shielddust' || defItemEval === 'covertcloak')) {
          val -= 160;
        } else {
          val += mv.id === 'fakeout' ? (isDoubles ? 56 : 36) : 32;
        }
      }
      if (isPivot && hasBench) {
        val += inDanger ? 42 : 16;
      }
      if (mv.id === 'rapidspin' && this._sideHasHazards(this.state.getMySide()) && hasBench) {
        val += 48;
      }
      if (mv.id === 'nuzzle' && !foe.status && est.mult > 0) val += 32;
      if ((mv.id === 'icywind' || mv.id === 'electroweb') && !blocksDrops) val += isDoubles ? 26 : 12;
      if (mv.id === 'snarl' && isDoubles && !blocksDrops) val += 22;
      if (isSelfKO) {
        const foeLeft = this._countAlive(this.state.getFoeSide());
        const myLeft = this._countAlive(this.state.getMySide());
        if (myHpPct > 30 && !(foeLeft === 1 && myLeft >= 2 && est.koRatio >= 0.9)) {
          val -= 115;
        } else {
          val += 15;
        }
      }
      return val;
    };

    if (isSpreadFoes || isSpreadAll) {
      if (!liveFoes.length) return { score: -100, target: null, isAttack: true };
      let total = 0;
      for (const foe of liveFoes) {
        total += evalTarget(foe);
      }

      if (isSpreadAll && isDoubles && liveAllies.length) {
        for (const ally of liveAllies) {
          const allyEst = this.estimateDamagePct(myPoke, ally, mv, {
            isDoubles: true, isSelfAttacker: true, isSelfDefender: true, teraTypeOverride, megaSpeciesOverride,
          });
          const allyAbil = this.getKnownAbility(ally, true);
          if (allyEst.mult > 0 && allyAbil !== 'telepathy') {
            total -= allyEst.pct * 1.45;
            if (allyEst.koRatio >= 0.95) total -= 120;
          }
        }
      }
      return { score: total, target: null, isAttack: true };
    }

    if (!this._moveNeedsTarget(reqTarget)) {
      if (!liveFoes.length) return { score: -100, target: null, isAttack: true };
      return { score: evalTarget(liveFoes[0]), target: null, isAttack: true };
    }

    let bestTarget = null;
    let bestScore = -9999;
    for (let j = 0; j < foes.length; j++) {
      const foe = foes[j];
      if (!foe || foe.fainted || foe.commanding) continue;
      const s = evalTarget(foe);
      if (s > bestScore) {
        bestScore = s;
        bestTarget = j + 1;
      }
    }
    return { score: bestTarget !== null ? bestScore : -999, target: bestTarget, isAttack: true };
  }

  _pickStatusTarget(mv, reqTarget, mySlot, foes, allies, isDoubles) {
    if (!isDoubles || !this._moveNeedsTarget(reqTarget)) return null;
    if (reqTarget === 'adjacentAlly' || reqTarget === 'adjacentAllyOrSelf') {
      const myActive = this.state.getMySide().active;
      let best = null;
      let bestScore = -999;
      for (let j = 0; j < myActive.length; j++) {
        if (j === mySlot && reqTarget === 'adjacentAlly') continue;
        const p = myActive[j];
        if (!p || p.fainted || p.commanding) continue;
        const sc = mv.id === 'healpulse' ? (100 - (p.hpPercent ?? 100)) : (p.hpPercent ?? 50);
        if (sc > bestScore) {
          bestScore = sc;
          best = -(j + 1);
        }
      }
      return best ?? (reqTarget === 'adjacentAllyOrSelf' ? -(mySlot + 1) : null);
    }

    let best = null;
    let bestScore = -999;
    for (let j = 0; j < foes.length; j++) {
      const foe = foes[j];
      if (!foe || foe.fainted || foe.commanding) continue;
      let sc = 50;
      if (STATUS_MOVES_MAP[mv.id]) {
        if (foe.status || foe.volatiles?.has('substitute')) sc -= 100;
        const fs = this.estimateStats(foe, false);
        if (mv.id === 'willowisp') sc += fs.atk > fs.spa ? 40 : 0;
        if (mv.id === 'thunderwave' || mv.id === 'glare') sc += fs.spe;
      }
      if (mv.id === 'taunt' && foe.volatiles?.has('taunt')) sc -= 100;
      if (sc > bestScore) {
        bestScore = sc;
        best = j + 1;
      }
    }
    return best;
  }

  _chooseTeamPreview(req) {
    const myList = this.state.getMySide().pokemon.length ? this.state.getMySide().pokemon : (req.side?.pokemon || []);
    const foePreview = this.state.getFoeSide().preview || [];
    const total = myList.length;
    const pickSize = req.maxChosenTeamSize || req.maxTeamSize || this.state.pickedTeamSize || total;
    const maxPick = Math.min(pickSize, total);
    const isDoubles = this.state.isDoubles() || maxPick === 4;

    if (this.difficulty === 'normal' || !foePreview.length || maxPick >= total) {
      return `team ${Array.from({ length: maxPick }, (_, i) => i + 1).join('')}`;
    }

    const hasDondozo = myList.some((p) => toID(p.species || p.details).startsWith('dondozo'));
    const hasTatsugiri = myList.some((p) => toID(p.species || p.details).startsWith('tatsugiri'));

    const scored = myList.map((p, idx) => {
      const spName = p.species || String(p.details || '').split(',')[0].trim();
      const sp = Dex.species.get(spName);
      const types = sp?.exists ? sp.types : ['Normal'];
      let score = 0;

      const bst = sp?.bst || 480;
      score += (bst - 450) * 0.08;

      for (const fp of foePreview) {
        const fTypes = getPokemonBaseTypes(fp);
        let bestOff = 1;
        for (const t of types) bestOff = Math.max(bestOff, typeChartMult(t, fTypes));
        let worstDef = 1;
        for (const t of fTypes) worstDef = Math.max(worstDef, typeChartMult(t, types));
        score += (bestOff - 1) * 14;
        score -= (worstDef - 1) * 9;
      }

      const abil = toID(p.ability || p.baseAbility || '');
      if (abil === 'intimidate') score += isDoubles ? 28 : 12;
      if (abil === 'drizzle' || abil === 'drought' || abil === 'sandstream' || abil === 'snowwarning' || abil === 'grassysurge' || abil === 'electricsurge' || abil === 'psychicsurge' || abil === 'mistysurge') {
        score += 18;
      }
      if (resolveMegaSpecies(p)) score += 26;
      if (isDoubles && hasDondozo && hasTatsugiri && (toID(spName).startsWith('dondozo') || toID(spName).startsWith('tatsugiri'))) {
        score += 30;
      }
      const moves = Array.isArray(p.moves) ? p.moves : [];
      for (const m of moves) {
        const mid = normalizeMoveId(m.id || m.name || m);
        if (isDoubles && DOUBLES_SUPPORT_MOVES.has(mid)) score += 7;
        if (mid === 'fakeout') score += 10;
      }

      return { slot: idx + 1, types, score: score + this._jitter(4) };
    });

    const picked = [];
    const remaining = [...scored];
    const typeCounts = new Map();
    while (picked.length < maxPick && remaining.length) {
      remaining.sort((a, b) => {
        const penA = a.types.reduce((s, t) => s + (typeCounts.get(t) || 0) * 10, 0);
        const penB = b.types.reduce((s, t) => s + (typeCounts.get(t) || 0) * 10, 0);
        return (b.score - penB) - (a.score - penA);
      });
      const top = remaining.shift();
      picked.push(top);
      for (const t of top.types) typeCounts.set(t, (typeCounts.get(t) || 0) + 1);
    }

    return `team ${picked.map((x) => x.slot).join('')}`;
  }

  _chooseForceSwitch(req) {
    const pokemon = req.side?.pokemon || [];
    const mySide = this.state.getMySide();
    const foes = this.state.getFoeSide().active;
    const isDoubles = this._isDoubles();
    const activeCount = req.forceSwitch.length;
    const used = new Set();

    const choices = req.forceSwitch.map((mustSwitch, i) => {
      if (!mustSwitch) return 'pass';
      const reviving = Boolean(pokemon[i]?.reviving);
      const candidates = [];
      for (let j = 1; j <= pokemon.length; j++) {
        const rp = pokemon[j - 1];
        if (!rp || used.has(j)) continue;
        if (!reviving && j <= activeCount) continue;
        const isFnt = String(rp.condition || '').endsWith(' fnt');
        if (!reviving && isFnt) continue;
        if (reviving && !isFnt) continue;
        candidates.push({ slot: j, poke: mySide.pokemon[j - 1] });
      }
      if (!candidates.length) return 'pass';
      let best = candidates[0];
      if (!reviving) {
        let bestScore = -9999;
        for (const c of candidates) {
          const s = this._scoreSwitchCandidate(c.poke, foes, isDoubles);
          if (s > bestScore) {
            bestScore = s;
            best = c;
          }
        }
      }
      used.add(best.slot);
      this.stats.forcedSwitches += 1;
      return `switch ${best.slot}`;
    });

    return choices.join(', ');
  }

  _isTrappedByFoeAbility(myPoke, foes) {
    const myTypes = getEffectiveTypes(myPoke);
    const myAbil = this.getKnownAbility(myPoke, true);
    if (myTypes.includes('Ghost') || this.getKnownItem(myPoke, true) === 'shedshell') return false;
    for (const f of foes) {
      if (!f || f.fainted || f.commanding) continue;
      const fa = this.getKnownAbility(f, false);
      if (fa === 'shadowtag' && myAbil !== 'shadowtag') return true;
      if (fa === 'arenatrap' && isGrounded(myPoke, this._fieldSnapshot(), myAbil)) return true;
      if (fa === 'magnetpull' && myTypes.includes('Steel')) return true;
    }
    return false;
  }

  _chooseActiveTurn(req) {
    const pokemon = req.side?.pokemon || [];
    const mySide = this.state.getMySide();
    const foes = this.state.getFoeSide().active;
    const isDoubles = req.active.length >= 2;
    const liveFoes = foes.filter((f) => f && !f.fainted && !f.commanding);
    const chosenSwitches = new Set();
    const reservedKOTargets = new Set();
    let usedMega = false;
    let usedTera = false;
    let didVoluntarySwitch = false;

    const switchMargin = this.difficulty === 'smart'
      ? (isDoubles ? 36 : 22)
      : (isDoubles ? 62 : 48);

    const choices = req.active.map((activeReq, i) => {
      const rp = pokemon[i];
      const myPoke = mySide.active[i] || mySide.pokemon[i];
      if (!activeReq || !rp || String(rp.condition || '').endsWith(' fnt') || rp.commanding || myPoke?.commanding) {
        return 'pass';
      }

      const usableMoves = (activeReq.moves || [])
        .map((m, idx) => ({ idx: idx + 1, mv: m }))
        .filter(({ mv }) => mv && !mv.disabled && (mv.pp !== 0 || mv.id === 'struggle'));

      if (!usableMoves.length) return 'move 1';

      const allies = mySide.active.filter((_, idx) => idx !== i);
      const canMega = Boolean(activeReq.canMegaEvo && !usedMega);
      const canTera = Boolean(activeReq.canTerastallize && !usedTera);
      const megaSpecies = canMega ? resolveMegaSpecies(myPoke) : null;
      const teraType = typeof activeReq.canTerastallize === 'string' ? activeReq.canTerastallize : null;

      let bestMove = null;
      for (const { idx, mv } of usableMoves) {
        const res = this._scoreSingleMove(myPoke, i, mv, activeReq, foes, allies, isDoubles, { reservedKOTargets });
        const total = res.score + this._jitter();
        if (!bestMove || total > bestMove.score) {
          bestMove = { idx, mv, target: res.target, score: total, rawScore: res.score, isAttack: res.isAttack };
        }
      }

      const trapped = Boolean(activeReq.trapped) || this._isTrappedByFoeAbility(myPoke, liveFoes);
      const isChoiceLocked = usableMoves.length === 1 && ['choiceband', 'choicespecs', 'choicescarf'].includes(this.getKnownItem(myPoke, true));
      let bestSwitch = null;

      if (!trapped && liveFoes.length > 0) {
        const { maxThreat, fasterThreat } = this.estimateFoeMaxThreatPct(myPoke, liveFoes, { isDoubles });
        const myHpPct = myPoke.hpPercent ?? 100;
        let stayScore = bestMove.rawScore;
        if (maxThreat >= myHpPct * 0.9 && fasterThreat) stayScore -= 52;
        else if (maxThreat >= 75) stayScore -= 24;
        if (isChoiceLocked && bestMove.rawScore < 0) stayScore -= 55;
        if ((myPoke.boosts?.atk || 0) <= -2 || (myPoke.boosts?.spa || 0) <= -2) {
          const st = this.estimateStats(myPoke, true);
          if ((st.atk >= st.spa && (myPoke.boosts?.atk || 0) <= -2) || (st.spa > st.atk && (myPoke.boosts?.spa || 0) <= -2)) {
            stayScore -= 30;
          }
        }

        const loopPenalty = this._consecutiveSwitches === 1 ? 35 : this._consecutiveSwitches >= 2 ? 95 : 0;

        for (let j = req.active.length + 1; j <= pokemon.length; j++) {
          if (chosenSwitches.has(j)) continue;
          const benchRp = pokemon[j - 1];
          if (!benchRp || String(benchRp.condition || '').endsWith(' fnt')) continue;
          const benchPoke = mySide.pokemon[j - 1];
          const swScore = this._scoreSwitchCandidate(benchPoke, foes, isDoubles);
          if (swScore > stayScore + switchMargin + loopPenalty) {
            if (!bestSwitch || swScore > bestSwitch.score) {
              bestSwitch = { slot: j, score: swScore };
            }
          }
        }
      }

      if (bestSwitch && !isChoiceLocked && bestMove.rawScore > 140) {

        bestSwitch = null;
      }
      if (bestSwitch) {
        chosenSwitches.add(bestSwitch.slot);
        didVoluntarySwitch = true;
        this.stats.voluntarySwitches += 1;
        this._protectStreak.set(i, 0);
        return `switch ${bestSwitch.slot}`;
      }

      let suffix = '';
      if (canMega) {
        let doMega = true;
        if (megaSpecies) {
          const baseThreat = this.estimateFoeMaxThreatPct(myPoke, liveFoes, { isDoubles });
          const megaThreat = this.estimateFoeMaxThreatPct(myPoke, liveFoes, { isDoubles, megaSpeciesOverride: megaSpecies });
          if (megaThreat.maxThreat >= (myPoke.hpPercent ?? 100) && baseThreat.maxThreat < (myPoke.hpPercent ?? 100) * 0.75) {
            doMega = false;
          }
        }
        if (doMega) {
          suffix = ' mega';
          usedMega = true;
          this.stats.megaUsed += 1;
        }
      } else if (canTera && teraType && bestMove.isAttack) {
        const baseRes = this._scoreSingleMove(myPoke, i, bestMove.mv, activeReq, foes, allies, isDoubles);
        const teraRes = this._scoreSingleMove(myPoke, i, bestMove.mv, activeReq, foes, allies, isDoubles, { teraTypeOverride: teraType });
        const baseThreat = this.estimateFoeMaxThreatPct(myPoke, liveFoes, { isDoubles });
        const teraThreat = this.estimateFoeMaxThreatPct(myPoke, liveFoes, { isDoubles, teraTypeOverride: teraType });
        const offGain = teraRes.score - baseRes.score;
        const savesFromKO = baseThreat.maxThreat >= (myPoke.hpPercent ?? 100) * 0.85 && teraThreat.maxThreat < (myPoke.hpPercent ?? 100) * 0.6;
        const myAlive = this._countAlive(mySide);
        const threshold = this.difficulty === 'smart' ? 28 : 48;
        if (savesFromKO || offGain >= threshold || (myAlive <= 2 && offGain >= 14)) {
          suffix = ' terastallize';
          usedTera = true;
          this.stats.teraUsed += 1;
          if (teraRes.target !== null) bestMove.target = teraRes.target;
        }
      }

      this.stats.movesChosen += 1;
      const mvId = normalizeMoveId(bestMove.mv.id || bestMove.mv.move);
      if (!PROTECT_MOVES.has(mvId)) {
        this._protectStreak.set(i, 0);
      }

      if (isDoubles && this._moveNeedsTarget(bestMove.mv.target) && bestMove.target !== null) {
        if (bestMove.isAttack && bestMove.target > 0) {
          const targetFoe = foes[bestMove.target - 1];
          const dexMv = Dex.moves.get(mvId);
          if (targetFoe && dexMv?.exists) {
            const estKO = this.estimateDamagePct(myPoke, targetFoe, dexMv, { isDoubles: true, isSelfAttacker: true });
            const fastOrPrio = this._outspeeds(myPoke, true, targetFoe, false) || ((dexMv.priority || 0) > 0 && !CONDITIONAL_PRIORITY_MOVES.has(dexMv.id));
            if (estKO.koRatio >= 1.05 && estKO.acc >= 0.85 && fastOrPrio) {
              reservedKOTargets.add(this._pokeKey(targetFoe));
            }
          }
        }
        return `move ${bestMove.idx} ${bestMove.target}${suffix}`;
      }
      return `move ${bestMove.idx}${suffix}`;
    });

    if (didVoluntarySwitch) {
      this._consecutiveSwitches += 1;
    } else {
      this._consecutiveSwitches = 0;
    }

    return choices.join(', ');
  }
}
