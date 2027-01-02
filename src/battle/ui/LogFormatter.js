import { Dex } from '@pkmn/sim';
import { CAT_ES, STATUS_ES, STAT_NAME_ES, WEATHER_ES, TERRAIN_ES } from '../i18n/SpanishDex.js';
import { typeColor, typeIconSvg } from './typeIcons.js';
import { esc, hpColor, itemIconHtml } from './utils.js';

function pokeToken(ref, dex, mySide, withArticle = false) {
  if (!ref) return 'Pokémon';
  const name = dex.speciesName(ref.species || ref.name);
  const sideCls = ref.side === mySide ? 'log-self' : 'log-foe';
  const prefix = withArticle && ref.side !== mySide ? 'el ' : '';
  return `${prefix}<span class="log-tok ${sideCls}" tabindex="0" data-tip-kind="pokemon" data-tip-side="${esc(ref.side)}" data-tip-species="${esc(ref.species)}" data-tip-slot="${ref.slot ?? ''}">${esc(name)}</span>`;
}

function moveToken(moveId, moveName, dex) {
  const es = dex.moveName(moveName || moveId);
  return `<span class="log-tok log-mv" tabindex="0" data-tip-kind="move" data-tip-id="${esc(moveId)}">${esc(es)}</span>`;
}

function abToken(abId, abName, dex) {
  const es = dex.abilityName(abName || abId);
  return `<span class="log-tok log-ab" tabindex="0" data-tip-kind="ability" data-tip-id="${esc(abId)}">${esc(es)}</span>`;
}

function itemToken(itemId, itemName, dex) {
  const es = dex.itemName(itemName || itemId);
  return `<span class="log-tok log-it" tabindex="0" data-tip-kind="item" data-tip-id="${esc(itemId)}">${esc(es)}</span>`;
}

function boostWord(amount, up) {
  const a = Math.abs(amount);
  if (a >= 3) return up ? 'subió muchísimo' : 'bajó muchísimo';
  if (a === 2) return up ? 'subió mucho' : 'bajó mucho';
  return up ? 'subió' : 'bajó';
}

export function formatEvent(ev, dex, mySide) {
  const p = (ref) => pokeToken(ref, dex, mySide, false);
  const pArt = (ref) => pokeToken(ref, dex, mySide, true);
  const pCap = (ref) => {
    const s = pArt(ref);
    return s.startsWith('el ') ? 'El ' + s.slice(3) : s;
  };
  const fromSuffix = ev.from ? ` <span class="log-muted">(${esc(dex.fromLabel(ev.from))})</span>` : '';

  switch (ev.type) {
    case 'switch':
      return {
        cls: 'ev-switch',
        html: `${ev.side === mySide ? 'Sacaste a' : 'El rival sacó a'} ${p(ev.pokemon)}.`,
      };
    case 'drag':
      return {
        cls: 'ev-switch',
        html: `${pCap(ev.pokemon)} fue obligado a entrar al combate.`,
      };
    case 'move':
      return {
        cls: 'ev-move',
        html: `${pCap(ev.pokemon)} usó ${moveToken(ev.moveId, ev.moveName, dex)}.`,
      };
    case 'damage':
      return {
        cls: 'ev-dmg',
        html: `${pCap(ev.pokemon)} perdió un <b>${ev.delta}%</b> de PS${fromSuffix}.`,
      };
    case 'heal':
      return {
        cls: 'ev-heal',
        html: `${pCap(ev.pokemon)} recuperó un <b>${ev.delta}%</b> de PS${fromSuffix}.`,
      };
    case 'faint':
      return {
        cls: 'ev-faint',
        html: `¡${pCap(ev.pokemon)} se debilitó!`,
      };
    case 'status': {
      const st = STATUS_ES[ev.status] || { name: ev.status };
      return {
        cls: 'ev-status',
        html: `${pCap(ev.pokemon)} ahora está <b>${esc(st.name.toLowerCase())}</b>${fromSuffix}.`,
      };
    }
    case 'curestatus':
      return {
        cls: 'ev-heal',
        html: `${pCap(ev.pokemon)} se curó de su problema de estado${fromSuffix}.`,
      };
    case 'cureteam':
      return {
        cls: 'ev-heal',
        html: `El equipo ${ev.side === mySide ? 'propio' : 'rival'} se curó de los problemas de estado${fromSuffix}.`,
      };
    case 'boost':
      return {
        cls: 'ev-boost',
        html: `${pCap(ev.pokemon)} ${boostWord(ev.amount, true)} su <b>${esc(STAT_NAME_ES[ev.stat] || ev.stat)}</b> (+${ev.amount})${fromSuffix}.`,
      };
    case 'unboost':
      return {
        cls: 'ev-unboost',
        html: `${pCap(ev.pokemon)} ${boostWord(ev.amount, false)} su <b>${esc(STAT_NAME_ES[ev.stat] || ev.stat)}</b> (−${ev.amount})${fromSuffix}.`,
      };
    case 'setboost':
      return {
        cls: 'ev-boost',
        html: `${pCap(ev.pokemon)} fijó su <b>${esc(STAT_NAME_ES[ev.stat] || ev.stat)}</b> en ${ev.amount > 0 ? '+' : ''}${ev.amount}${fromSuffix}.`,
      };
    case 'clearboost':
      return { cls: 'ev-meta', html: `Se restablecieron los cambios de estado de ${pArt(ev.pokemon)}.` };
    case 'clearallboost':
      return { cls: 'ev-meta', html: 'Se restablecieron todos los cambios de estadísticas del campo.' };
    case 'clearpositiveboost':
      return { cls: 'ev-meta', html: `Se eliminaron las subidas de estadísticas de ${pArt(ev.pokemon)}.` };
    case 'clearnegativeboost':
      return { cls: 'ev-meta', html: `Se eliminaron las bajadas de estadísticas de ${pArt(ev.pokemon)}.` };
    case 'copyboost':
      return { cls: 'ev-meta', html: `${pCap(ev.pokemon)} copió los cambios de estadísticas de ${pArt(ev.source)}.` };
    case 'invertboost':
      return { cls: 'ev-meta', html: `Se invirtieron los cambios de estadísticas de ${pArt(ev.pokemon)}.` };
    case 'weather': {
      const w = WEATHER_ES[ev.id] || { name: dex.conditionName(ev.name), icon: '🌤️' };
      return { cls: 'ev-field', html: `${w.icon} Clima: <b>${esc(w.name)}</b>${fromSuffix}.` };
    }
    case 'weather_end':
      return { cls: 'ev-meta', html: 'El clima volvió a la normalidad.' };
    case 'fieldstart': {
      const t = TERRAIN_ES[ev.id];
      const lbl = t ? `${t.icon} ${t.name}` : dex.conditionName(ev.name);
      return { cls: 'ev-field', html: `Comenzó <b>${esc(lbl)}</b>${fromSuffix}.` };
    }
    case 'fieldend':
      return { cls: 'ev-meta', html: `Terminó <b>${esc(dex.conditionName(ev.name))}</b>.` };
    case 'sidestart': {
      const sideLabel = ev.side === mySide ? 'tu lado' : 'el lado rival';
      const layers = ev.layers > 1 ? ` (capa ${ev.layers})` : '';
      return { cls: 'ev-field', html: `Se colocó <b>${esc(dex.conditionName(ev.name))}</b> en ${sideLabel}${layers}.` };
    }
    case 'sideend': {
      const sideLabel = ev.side === mySide ? 'tu lado' : 'el lado rival';
      return { cls: 'ev-meta', html: `Desapareció <b>${esc(dex.conditionName(ev.name))}</b> en ${sideLabel}.` };
    }
    case 'ability':
      return {
        cls: 'ev-meta',
        html: `${p(ev.pokemon)} activó ${abToken(ev.abilityId, ev.abilityName, dex)}${fromSuffix}.`,
      };
    case 'item':
      return {
        cls: 'ev-meta',
        html: `${p(ev.pokemon)} reveló ${itemToken(ev.itemId, ev.itemName, dex)}${fromSuffix}.`,
      };
    case 'enditem':
      return {
        cls: 'ev-meta',
        html: `${p(ev.pokemon)} ${ev.eat ? 'consumió' : 'perdió'} ${itemToken(ev.itemId, ev.itemName, dex)}${fromSuffix}.`,
      };
    case 'mega': {
      const stone = ev.itemName ? ` con ${itemToken(ev.itemId, ev.itemName, dex)}` : '';
      return {
        cls: 'ev-tera ev-mega',
        html: `✦ ¡${p(ev.pokemon)} ha megaevolucionado${stone}!`,
      };
    }
    case 'tera': {
      const [tName, tColor] = dex.typeInfo(ev.teraType);
      return {
        cls: 'ev-tera',
        html: `✦ ${p(ev.pokemon)} se teracristalizó a tipo <b style="color:${tColor}">${esc(tName)}</b>.`,
      };
    }
    case 'forme':
      return { cls: 'ev-meta', html: `${p(ev.pokemon)} cambió de forma.` };
    case 'transform':
      return { cls: 'ev-meta', html: `${p(ev.pokemon)} se transformó en ${p(ev.target)}.` };
    case 'start': {
      const boosted = String(ev.effectName || '').toLowerCase().replace(/[^a-z]/g, '').match(/^(?:protosynthesis|quarkdrive)(atk|def|spa|spd|spe)$/);
      if (boosted) {
        const stat = { atk: 'el Ataque', def: 'la Defensa', spa: 'el Ataque Especial', spd: 'la Defensa Especial', spe: 'la Velocidad' }[boosted[1]];
        return { cls: 'ev-meta', html: `¡${pCap(ev.pokemon)} ha potenciado <b>${stat}</b>!` };
      }
      return {
        cls: 'ev-meta',
        html: `${p(ev.pokemon)} quedó bajo <b>${esc(dex.conditionName(ev.effectName))}</b>${fromSuffix}.`,
      };
    }
    case 'end':
      if (ev.isTrap) {
        return {
          cls: 'ev-meta',
          html: `${p(ev.pokemon)} se liberó de <b>${esc(dex.conditionName(ev.effectName))}</b>.`,
        };
      }
      return {
        cls: 'ev-meta',
        html: `${p(ev.pokemon)} ya no está bajo <b>${esc(dex.conditionName(ev.effectName))}</b>.`,
      };
    case 'crit':
      return { cls: 'ev-crit', html: '¡Un golpe crítico!' };
    case 'supereffective':
      return { cls: 'ev-super', html: '¡Es supereficaz!' };
    case 'resisted':
      return { cls: 'ev-res', html: 'No es muy eficaz…' };
    case 'immune':
      return { cls: 'ev-imm', html: `No afecta a ${p(ev.pokemon)}${fromSuffix}.` };
    case 'miss':
      return {
        cls: 'ev-miss',
        html: ev.target
          ? `¡${pCap(ev.target)} evitó el ataque!`
          : ev.pokemon
            ? `${pCap(ev.pokemon)} falló el ataque.`
            : '¡El ataque falló!',
      };
    case 'fail':
      return { cls: 'ev-miss', html: '¡Pero falló!' };
    case 'hitcount':
      return { cls: 'ev-meta', html: `Golpeó <b>${ev.count}</b> ${ev.count === 1 ? 'vez' : 'veces'}.` };
    case 'cant': {
      const reasonMap = {
        par: 'está paralizado y no se pudo mover',
        slp: 'está profundamente dormido',
        frz: 'está congelado',
        flinch: 'retrocedió y no pudo atacar',
        recharge: 'necesita recargar energía',
        truant: 'está holgazaneando',
        nopp: 'se quedó sin PP',
        attract: 'está enamorado y no pudo atacar',
      };
      const reason = reasonMap[ev.reason] || `no pudo moverse (${ev.reason})`;
      return { cls: 'ev-status', html: `${p(ev.pokemon)} ${esc(reason)}.` };
    }
    case 'activate':
      if (ev.effectId === 'commander') {
        return {
          cls: 'ev-meta',
          html: `${p(ev.pokemon)} se metió dentro de ${ev.target ? p(ev.target) : 'Dondozo'} (<b>Comandar</b>) y no puede ser atacado.`,
        };
      }
      if (ev.isTrap) {
        return {
          cls: 'ev-meta',
          html: `${p(ev.pokemon)} quedó atrapado en <b>${esc(dex.conditionName(ev.effectName))}</b>.`,
        };
      }
      return {
        cls: 'ev-meta',
        html: `${p(ev.pokemon)} activó <b>${esc(dex.conditionName(ev.effectName))}</b>.`,
      };
    case 'win':
      return {
        cls: 'ev-win',
        html: ev.isSelf
          ? '<b>¡Victoria!</b> Has ganado el combate.'
          : `<b>Derrota.</b> ${esc(ev.winner)} ha ganado el combate.`,
      };
    case 'tie':
      return { cls: 'ev-win', html: '<b>Empate.</b> El combate terminó sin ganador.' };
    case 'error':
      return { cls: 'ev-dmg', html: `Aviso: ${esc(ev.text)}` };
    default:
      return null;
  }
}

const HIT_TAGS = {
  crit: ['crit', 'Crítico'],
  supereffective: ['super', 'Supereficaz'],
  resisted: ['res', 'Poco eficaz'],
};

const refKey = (ref) => (ref ? `${ref.side}|${ref.slot ?? ''}|${ref.name}` : '');

function collectHitTags(events) {
  const byDamage = new Map();
  const used = new Set();
  events.forEach((ev, i) => {
    if (!HIT_TAGS[ev.type] || !ev.pokemon) return;
    for (let j = i + 1; j < events.length && events[j].type !== 'move'; j++) {
      const next = events[j];
      if (next.type !== 'damage' || next.from || refKey(next.pokemon) !== refKey(ev.pokemon)) continue;
      byDamage.set(j, [...(byDamage.get(j) || []), ev.type]);
      used.add(i);
      break;
    }
  });
  return { byDamage, used };
}

const tagHtml = (type) => `<span class="bt-log-tag ${HIT_TAGS[type][0]}">${HIT_TAGS[type][1]}</span>`;

function moveRow(ev, dex, mySide, sprite) {
  const mv = Dex.moves.get(ev.moveId || ev.moveName);
  const [typeName] = dex.typeInfo(mv.type);
  const single = !['allAdjacent', 'allAdjacentFoes', 'all', 'self', 'allySide', 'foeSide', 'allyTeam'].includes(mv.target);
  const target = single && ev.target && refKey(ev.target) !== refKey(ev.pokemon) ? ev.target : null;
  const info = mv.exists
    ? `<span class="bt-log-type" style="--tc:${typeColor(mv.type)}">${typeIconSvg(mv.type, 18)}${esc(typeName)}</span><span class="bt-log-cat">${esc(CAT_ES[mv.category] || mv.category)}</span>`
    : '';
  return `
    ${sprite(ev.pokemon)}
    <div class="bt-log-main">
      <div class="bt-log-who">${pokeToken(ev.pokemon, dex, mySide)} usó</div>
      <div class="bt-log-move">${moveToken(ev.moveId, ev.moveName, dex)}</div>
      <div class="bt-log-info">${info}</div>
    </div>
    ${target ? `<span class="bt-log-to" role="img" aria-label="${esc(`contra ${dex.speciesName(target.species || target.name)}`)}"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>${sprite(target)}</span>` : ''}`;
}

function hpRow(ev, dex, mySide, sprite, tags) {
  const heal = ev.type === 'heal';
  const pct = Math.max(0, Math.min(100, Number(ev.hpPercent) || 0));
  return `
    ${sprite(ev.pokemon)}
    <div class="bt-log-main">
      <div class="bt-log-top"><span>${pokeToken(ev.pokemon, dex, mySide)}</span><b class="bt-log-num">${heal ? '+' : '−'}${ev.delta}%</b></div>
      <div class="bt-log-hp" role="img" aria-label="Le queda un ${pct}% de PS"><i style="width:${pct}%;background:${hpColor(pct)}"></i></div>
      ${tags.length || ev.from ? `<div class="bt-log-info">${tags.map(tagHtml).join('')}${ev.from ? `<span class="log-muted">${esc(dex.fromLabel(ev.from))}</span>` : ''}</div>` : ''}
    </div>`;
}

const isBoost = (ev) => (ev?.type === 'boost' || ev?.type === 'unboost') && Boolean(ev.amount && ev.pokemon);

function boostRow(group, dex, mySide, sprite) {
  const stats = group.map((ev) => {
    const up = ev.type === 'boost';
    const amount = Math.abs(ev.amount);
    return `<span class="bt-log-stat ${up ? 'up' : 'down'}">${(up ? '▲' : '▼').repeat(Math.min(3, amount))} ${esc(STAT_NAME_ES[ev.stat] || ev.stat)} ${up ? '+' : '−'}${amount}</span>`;
  }).join('');
  const from = group[0].from ? `<span class="log-muted">${esc(dex.fromLabel(group[0].from))}</span>` : '';
  return `
    ${sprite(group[0].pokemon)}
    <div class="bt-log-main">
      <div>${pokeToken(group[0].pokemon, dex, mySide)}</div>
      <div class="bt-log-info">${stats}${from}</div>
    </div>`;
}

export function formatTurnLog(events, dex, mySide, spriteHtml) {
  const { byDamage, used } = collectHitTags(events);
  const sprite = (ref) => (ref
    ? `<span class="bt-log-spr ${ref.side === mySide ? 'self' : 'foe'}">${spriteHtml(ref.species || ref.name)}</span>`
    : '');
  return events.map((ev, i) => {
    if (used.has(i)) return '';
    const sameBoost = (a, b) => isBoost(a) && isBoost(b) && refKey(a.pokemon) === refKey(b.pokemon) && a.from === b.from;
    if (sameBoost(events[i - 1], ev)) return '';
    const line = formatEvent(ev, dex, mySide);
    if (!line) return '';
    const subject = (ev.type === 'miss' && ev.target) || ev.pokemon;
    const side = subject ? (subject.side === mySide ? 'self' : 'foe') : 'none';
    let body;
    if (ev.type === 'move' && ev.pokemon) body = moveRow(ev, dex, mySide, sprite);
    else if ((ev.type === 'damage' || ev.type === 'heal') && ev.pokemon) body = hpRow(ev, dex, mySide, sprite, byDamage.get(i) || []);
    else if (isBoost(ev)) {
      let end = i + 1;
      while (sameBoost(ev, events[end])) end += 1;
      body = boostRow(events.slice(i, end), dex, mySide, sprite);
    }
    else if (HIT_TAGS[ev.type]) body = `${sprite(ev.pokemon)}<div class="bt-log-main">${tagHtml(ev.type)}</div>`;
    else {
      const icon = ev.type === 'item' || ev.type === 'enditem' ? itemIconHtml(ev.itemId || ev.itemName) : '';
      const st = ev.type === 'status' ? STATUS_ES[ev.status] : null;
      body = `${sprite(subject)}<div class="bt-log-main">${line.html}</div>${icon}${st ? `<span class="bt-st" style="--stc:${st.color}">${esc(st.short)}</span>` : ''}`;
    }
    return `<div class="bt-log-line ${line.cls} side-${side}">${body}</div>`;
  }).join('');
}
