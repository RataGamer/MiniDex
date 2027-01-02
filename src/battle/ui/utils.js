import { Dex } from '@pkmn/sim';

export function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  }[c]));
}

export function hpColor(pct) {
  if (pct > 50) return '#5cd47a';
  if (pct > 20) return '#f0c243';
  return '#eb5e55';
}

export function effInfo(mult) {
  if (mult === 0) return { cls: 'eff-0', sym: '✕', mul: '×0', text: 'No afecta' };
  if (mult >= 4) return { cls: 'eff-4', sym: '★', mul: '×4', text: 'Extra eficaz' };
  if (mult >= 2) return { cls: 'eff-2', sym: '◎', mul: '×2', text: 'Muy eficaz' };
  if (mult <= 0.25) return { cls: 'eff-q', sym: '▽', mul: '×¼', text: 'Casi no afecta' };
  if (mult <= 0.5) return { cls: 'eff-h', sym: '△', mul: '×½', text: 'Poco eficaz' };
  return { cls: '', sym: '', mul: '×1', text: 'Eficaz' };
}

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
const TERRAIN_TYPE = {
  electricterrain: 'Electric',
  grassyterrain: 'Grass',
  mistyterrain: 'Fairy',
  psychicterrain: 'Psychic',
};
const ATE_TYPE = {
  pixilate: 'Fairy',
  aerilate: 'Flying',
  refrigerate: 'Ice',
  galvanize: 'Electric',
  dragonize: 'Dragon',
};
const FIXED_TYPE_MOVES = new Set(['weatherball', 'terrainpulse', 'terablast', 'judgment', 'multiattack', 'technoblast', 'naturalgift', 'revelationdance', 'hiddenpower', 'struggle']);
const ABILITY_IMMUNITY = {
  levitate: 'Ground',
  eartheater: 'Ground',
  waterabsorb: 'Water',
  stormdrain: 'Water',
  dryskin: 'Water',
  voltabsorb: 'Electric',
  lightningrod: 'Electric',
  motordrive: 'Electric',
  flashfire: 'Fire',
  wellbakedbody: 'Fire',
  sapsipper: 'Grass',
};
const MOLD_BREAKERS = new Set(['moldbreaker', 'teravolt', 'turboblaze']);
const PIERCING_MOVES = new Set(['sunsteelstrike', 'moongeistbeam', 'photongeyser']);

function knownAbilityId(poke) {
  if (!poke || poke.volatiles?.has?.('gastroacid')) return '';
  const options = Object.values(Dex.species.get(poke.transformedSpecies || poke.species).abilities || {}).filter(Boolean);
  const only = options.length === 1 ? Dex.abilities.get(options[0]).id : '';
  if (poke.isMega && only) return only;
  return poke.abilityId || only;
}

export function liveMove(mv, attacker, state) {
  if (!mv?.exists || mv.category === 'Status') return mv;
  const ability = knownAbilityId(attacker);
  let type = mv.type || 'Normal';
  let basePower = mv.basePower;
  let typeAbility = '';
  if (mv.id === 'weatherball') {
    const byWeather = WEATHER_BALL_TYPE[state?.weather?.id];
    if (byWeather) {
      type = byWeather;
      basePower = 100;
    }
  } else if (mv.id === 'terrainpulse') {
    const grounded = !state?.getEffectiveTypes?.(attacker)?.includes('flying') && ability !== 'levitate';
    const byTerrain = grounded && TERRAIN_TYPE[state?.terrain?.id];
    if (byTerrain) {
      type = byTerrain;
      basePower = 100;
    }
  } else if (mv.id === 'terablast' && attacker?.terastallized && attacker.teraType) {
    type = attacker.teraType;
    if (type === 'Stellar') basePower = 100;
  } else if (mv.id === 'revelationdance') {
    const own = state?.getEffectiveTypes?.(attacker)?.[0];
    if (own) type = Dex.types.get(own).name || type;
  } else if (!FIXED_TYPE_MOVES.has(mv.id)) {
    if (ability === 'normalize') type = 'Normal';
    else if (ability === 'liquidvoice' && mv.flags?.sound) type = 'Water';
    else if (type === 'Normal' && Object.hasOwn(ATE_TYPE, ability)) type = ATE_TYPE[ability];
    if (type !== mv.type) typeAbility = ability;
  }
  if (type === mv.type && basePower === mv.basePower) return mv;
  return Object.create(mv, {
    type: { value: type, enumerable: true },
    basePower: { value: basePower, enumerable: true },
    typeAbility: { value: typeAbility, enumerable: true },
  });
}

export function moveMultiplier(mv, attacker, target, state, dex) {
  const live = liveMove(mv, attacker, state);
  const type = live.type === 'Stellar' ? 'Normal' : live.type;
  const ability = knownAbilityId(target);
  const pierces = MOLD_BREAKERS.has(knownAbilityId(attacker)) || PIERCING_MOVES.has(mv.id);
  if (!pierces && ABILITY_IMMUNITY[ability] === type) {
    const lifted = ability === 'levitate' && (mv.id === 'thousandarrows' || state.pseudoWeather?.has('gravity'));
    if (!lifted) return 0;
  }
  return dex.moveEffectiveness(live, state.getEffectiveTypes(target), attacker);
}

export function isDamagingMove(mv) {
  return Boolean(mv?.exists) && mv.category !== 'Status' && (mv.basePower > 0 || Boolean(mv.basePowerCallback));
}

export function moveMatchups(mv, attacker, state, dex) {
  if (!isDamagingMove(mv)) return [];
  const isDoubles = state.isDoubles();
  return (isDoubles ? [0, 1] : [0])
    .map((slot) => ({ slot, poke: state.getFoeActive(slot) }))
    .filter(({ poke }) => poke && !poke.fainted && !poke.commanding)
    .map(({ slot, poke }) => ({
      poke,
      label: slot === 0 ? 'Izq.' : 'Der.',
      name: dex.speciesName(poke.species),
      eff: effInfo(moveMultiplier(mv, attacker, poke, state, dex)),
    }));
}

export function moveEffHtml(mv, attacker, state, dex, { short = false } = {}) {
  const list = moveMatchups(mv, attacker, state, dex);
  if (!list.length) return '';
  const [a, b] = list;
  if (!b || a.eff.mul === b.eff.mul) {
    const e = a.eff;
    const text = short ? `${e.sym} ${e.mul}` : `${e.sym} ${e.text}${e.cls ? ` ${e.mul}` : ''}`;
    return `<span class="bt-mv-eff ${e.cls}" title="${esc(e.text)}">${text.trim()}</span>`;
  }
  return list.map(({ label, name, eff }) => `<span class="bt-mv-eff ${eff.cls}" title="${esc(`${eff.text} contra ${name}`)}">${label} ${eff.sym}${eff.mul}</span>`).join('');
}

export function nameWithoutGender(name) {
  return String(name).replace(/ \([♀♂]\)$/, '');
}

export function genderBadgeHtml(gender) {
  if (gender !== 'M' && gender !== 'F') return '';
  const label = gender === 'M' ? 'Macho' : 'Hembra';
  return `<i class="bt-gender ${gender === 'M' ? 'm' : 'f'}" role="img" aria-label="${label}"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="${gender === 'M' ? 'M13 11L18.5 5.5M13.5 5H19V10.5M14.2 14.2a4.7 4.7 0 11-9.4 0a4.7 4.7 0 019.4 0' : 'M12 14V21M8.6 17.7H15.4M17 9a5 5 0 11-10 0a5 5 0 0110 0'}"/></svg></i>`;
}

export function itemIconHtml(item) {
  const num = Dex.items.get(item || '').spritenum || 0;
  if (!num) return '';
  return `<i class="bt-item-ic" aria-hidden="true" style="background-position:${((num % 16) / 15) * 100}% ${(Math.floor(num / 16) / 47) * 100}%"></i>`;
}
