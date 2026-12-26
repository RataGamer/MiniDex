import { STATUS_ES, STAT_NAME_ES, WEATHER_ES, TERRAIN_ES } from '../i18n/SpanishDex.js';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function pokeToken(ref, dex, mySide, withArticle = false) {
  if (!ref) return 'Pokémon';
  const name = dex.speciesName(ref.species || ref.name);
  const sideCls = ref.side === mySide ? 'log-self' : 'log-foe';
  const prefix = withArticle && ref.side !== mySide ? 'el ' : '';
  return `${prefix}<span class="log-tok ${sideCls}" data-tip-kind="pokemon" data-tip-side="${esc(ref.side)}" data-tip-species="${esc(ref.species)}" data-tip-slot="${ref.slot ?? ''}">${esc(name)}</span>`;
}

function moveToken(moveId, moveName, dex) {
  const es = dex.moveName(moveName || moveId);
  return `<span class="log-tok log-mv" data-tip-kind="move" data-tip-id="${esc(moveId)}">${esc(es)}</span>`;
}

function abToken(abId, abName, dex) {
  const es = dex.abilityName(abName || abId);
  return `<span class="log-tok log-ab" data-tip-kind="ability" data-tip-id="${esc(abId)}">${esc(es)}</span>`;
}

function itemToken(itemId, itemName, dex) {
  const es = dex.itemName(itemName || itemId);
  return `<span class="log-tok log-it" data-tip-kind="item" data-tip-id="${esc(itemId)}">${esc(es)}</span>`;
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
    case 'start':
      return {
        cls: 'ev-meta',
        html: `${p(ev.pokemon)} quedó bajo <b>${esc(dex.conditionName(ev.effectName))}</b>${fromSuffix}.`,
      };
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
