import { fieldTipAttrs } from '../i18n/fieldInfo.js';
import { Dex } from '@pkmn/sim';
import {
  STATUS_ES,
  STAT_SHORT_ES,
  WEATHER_ES,
  TERRAIN_ES,
} from '../i18n/SpanishDex.js';
import { spriteBounds } from './spriteBounds.js';
import { WeatherFx } from './WeatherFx.js';
import { CalloutStack } from './CalloutStack.js';
import { SHOWDOWN_FX_BASE, buildBackdropHtml, getScenario2DMeta, normalizeScenarioId } from './backdrops2d.js';
import { bindSpriteFallbacks, isBackSpriteUrl, resolveChainStart } from './spriteFallback.js';
import { formatVolatileChips } from '../engine/BattleState.js';
import { typeColor, typeIconSvg } from './typeIcons.js';
import { esc, genderBadgeHtml, hpColor } from './utils.js';

const VISUAL_HAZARD_IDS = new Set(['stealthrock', 'spikes', 'toxicspikes', 'stickyweb']);
const POKEBALL_SVG = `<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#2b2f3c" stroke="rgba(255,255,255,0.42)" stroke-width="1.6"/><path d="M2.5 12h19" stroke="rgba(255,255,255,0.48)" stroke-width="1.7"/><path d="M3.2 10.6a9.3 9.3 0 0 1 17.6 0z" fill="rgba(230,72,72,0.72)"/><circle cx="12" cy="12" r="3" fill="#181b24" stroke="rgba(255,255,255,0.65)" stroke-width="1.4"/></svg>`;

export function formatTurns(eff) {
  if (!eff || eff.minLeft == null) return '';
  return eff.minLeft === eff.maxLeft
    ? ` · ${eff.minLeft} t.`
    : ` · ${eff.minLeft}–${eff.maxLeft} t.`;
}

const HOVER_LIFT = { 'floette-mega': 0.85 };
const isHugeWide = (sp, nw, nh) => (sp?.heightm || 0) >= 5 && nw / nh >= 1.6;

const DRAIN_MOVES = new Set([
  'gigadrain', 'drainpunch', 'leechlife', 'hornleech', 'paraboliccharge',
  'bitterblade', 'matchagotcha', 'oblivionwing', 'megadrain', 'absorb', 'drainingkiss',
]);
const MULTI_PUNCH_MOVES = new Set([
  'closecombat', 'bulletpunch', 'machpunch', 'doubleironbash', 'triplearrows',
  'jetpunch', 'meteormash', 'dynamicpunch', 'superpower',
]);

export class Stage2D {
  constructor(container, dex, { scenarioId = 'meadow' } = {}) {
    this.container = container;
    this.dex = dex;
    this.scenarioId = normalizeScenarioId(scenarioId);
    this._spriteCache = new Map();
    this._spriteSizeCache = new Map();
    this._fxTimers = new Set();
    this.callouts = null;
    this._previewSelection = [];
    this._previewMaxPick = 0;
    this._reducedMotion = typeof window !== 'undefined' && window.matchMedia
      ? window.matchMedia('(prefers-reduced-motion: reduce)')
      : null;
    this._onBgError = (e) => {
      const img = e.target;
      if (img && img.tagName === 'IMG' && img.dataset.bgHide === '1') {
        img.style.display = 'none';
      }
    };
    this.container?.addEventListener('error', this._onBgError, true);
  }

  _computeSpriteDims(img, species, minBase = 38) {
    const nw = img.naturalWidth;
    const nh = img.naturalHeight;
    if (!nw || !nh) return null;
    const src = img.currentSrc || img.src || '';
    const sp = Dex.species.get(species);
    const heightm = sp?.heightm || (/mega/i.test(String(species || '')) ? 1.6 : 1);
    const isHomeOrArt = /\/(home|dex|official-artwork)\//i.test(src);
    const isGen5 = /\/gen5/i.test(src);
    const isPadded = isHomeOrArt || isGen5;
    if (!isPadded && (sp?.isMega || sp?.isPrimal || isHugeWide(sp, nw, nh))) return this._computeMegaDims(sp, nw, nh, src);
    const baseTarget = Math.max(Math.max(minBase, 54), Math.min(134, 46 + Math.sqrt(heightm) * 52));
    const padMul = isGen5 ? 1.24 : isHomeOrArt ? 1.18 : 1;
    const target = baseTarget * padMul;
    const refDim = Math.max(nw * 0.85, nh);
    const scale = target / Math.max(1, refDim);
    const w = nw * scale;
    const h = nh * scale;
    return { w: Math.round(w), h: Math.round(h), padded: isPadded };
  }

  _computeMegaDims(sp, nw, nh, src) {
    const box = spriteBounds(sp.spriteid, isBackSpriteUrl(src) ? 'back' : 'front', nw, nh);
    const cw = box.right - box.left;
    const ch = box.bottom - box.top;
    const heightm = Math.max(sp.heightm || 1, Dex.species.get(sp.baseSpecies).heightm || 1);
    const target = Math.max(54, Math.min(134, 46 + Math.sqrt(heightm) * 52));
    const scale = target / Math.sqrt(cw * ch);
    const ratio = (px) => (px / cw).toFixed(4);
    return {
      w: Math.round(nw * scale),
      h: Math.round(nh * scale),
      padded: false,
      fit: {
        '--fit-w': (cw * scale).toFixed(1),
        '--fit-h': (ch * scale).toFixed(1),
        '--fit-full': ratio(nw),
        '--fit-t': ratio(box.top),
        '--fit-r': ratio(nw - box.right),
        '--fit-b': ratio(nh - box.bottom),
        '--fit-l': ratio(box.left),
        '--fit-lift': ratio(ch * (HOVER_LIFT[sp.spriteid] || 0)),
      },
    };
  }

  setPreviewSelection(slots = [], maxPick = 0) {
    this._previewSelection = Array.isArray(slots) ? [...slots] : [];
    this._previewMaxPick = maxPick || 0;
    this._syncPreviewSelectionDom();
  }

  _syncPreviewSelectionDom() {
    const mons = this.container.querySelectorAll('.bt-tp-arena .bt-tpa-mon.self');
    if (!mons.length) return;
    const sel = this._previewSelection;
    const maxPick = this._previewMaxPick;
    mons.forEach((el) => {
      const slot = Number(el.dataset.pickIdx) || 0;
      const orderIdx = sel.indexOf(slot);
      const isPicked = orderIdx >= 0;
      const dimmed = maxPick > 0 && sel.length >= maxPick && !isPicked;
      el.classList.toggle('picked', isPicked);
      el.classList.toggle('dimmed', dimmed);
      let ordEl = el.querySelector('.bt-tpa-ord');
      if (isPicked) {
        if (!ordEl) {
          ordEl = document.createElement('span');
          ordEl.className = 'bt-tpa-ord';
          el.appendChild(ordEl);
        }
        ordEl.textContent = String(orderIdx + 1);
      } else if (ordEl) {
        ordEl.remove();
      }
    });
  }

  _renderTeamPreviewArena(el, mySide, foeSide, inTeamPreview) {
    if (!el) return;
    if (!inTeamPreview) {
      el.hidden = true;
      if (el.dataset.tpkey) {
        el.dataset.tpkey = '';
        el.innerHTML = '';
      }
      return;
    }
    el.hidden = false;
    const myList = (mySide.pokemon.length ? mySide.pokemon : mySide.preview).slice(0, 6);
    const foeList = (foeSide.preview || []).slice(0, 6);
    const keyPart = (list) => list.map((p) => `${p.speciesId}|${p.shiny ? 1 : 0}|${p.level || 50}`).join(',');
    const tpKey = `${mySide.name}|${foeSide.name}|${keyPart(myList)}::${keyPart(foeList)}`;
    if (el.dataset.tpkey === tpKey) {
      this._syncPreviewSelectionDom();
      return;
    }
    el.dataset.tpkey = tpKey;

    const buildCard = (p, idx) => {
      const key = `ui|${p.species}|${p.shiny ? 1 : 0}`;
      const { src, rest } = resolveChainStart(this.dex.staticSpriteChain(p.species, { shiny: p.shiny }), key, this._spriteCache);
      const name = this.dex.speciesName(p.species);
      const typesHtml = (Dex.species.get(p.species).types || []).map((t) => {
        const [tn] = this.dex.typeInfo(t);
        return `<span class="bt-ticn" style="--tc:${typeColor(t)}" role="img" aria-label="${esc(tn)}" title="${esc(tn)}">${typeIconSvg(t, 18)}</span>`;
      }).join('');
      return `
        <div class="bt-tpa-mon foe" tabindex="0" data-tip-kind="pokemon" data-tip-side="${foeSide.id}" data-tip-preview="${idx}">
          <img src="${esc(src)}" alt="${esc(name)}" data-skey="${esc(key)}" data-sfb="${esc(rest)}" draggable="false">
          ${genderBadgeHtml(p.gender)}
          <span class="bt-tpa-types">${typesHtml}</span>
        </div>
      `;
    };

    el.innerHTML = `
      <div class="bt-tpa-side foe">
        <div class="bt-tpa-hd foe"><span>${esc(foeSide.name || 'Rival')}</span></div>
        <div class="bt-tpa-grid foe">${foeList.map(buildCard).join('')}</div>
      </div>
    `;

    bindSpriteFallbacks(el, this._spriteCache);

    this._syncPreviewSelectionDom();
  }

  setScenario(scenarioId) {
    this.scenarioId = normalizeScenarioId(scenarioId);
    if (this.scenarioId === 'random') this.scenarioId = 'meadow';
    const bgEl = this.container.querySelector('.bt-arena-backdrop');
    if (bgEl) bgEl.innerHTML = buildBackdropHtml(this.scenarioId);
    const tagEl = this.container.querySelector('.bt-scenario-tag');
    if (tagEl) {
      const meta = getScenario2DMeta(this.scenarioId);
      tagEl.textContent = `${meta.icon} ${meta.name}`;
    }
    const arena = this.container.querySelector('.bt-arena');
    if (arena) arena.dataset.scenario = this.scenarioId;
  }

  _buildTeamBalls(side) {
    const total = side.totalPokemon || 6;
    const icons = [];
    for (let i = 0; i < total; i++) {
      const p = side.pokemon[i];
      if (!p) {
        icons.push(`<span class="bt-ticon unknown" role="img" aria-label="Sin revelar" title="Pokémon sin revelar">${POKEBALL_SVG}</span>`);
      } else {
        const cls = p.fainted ? 'fnt' : p.status ? 'sts' : p.active ? 'act' : 'ok';
        const title = this.dex.speciesName(p.species);
        const st = STATUS_ES[p.status];
        const key = `mini|${p.speciesId}`;
        const urls = this.dex.miniIconUrl(p.species);
        const { src, rest } = resolveChainStart(urls.chain, key, this._spriteCache);
        icons.push(
          `<span class="bt-ticon ${cls}" tabindex="0" data-tip-kind="pokemon" data-tip-side="${side.id}" data-tip-slot="${i}" title="${esc(title)}">` +
          `<img src="${esc(src)}" alt="${esc(title)}" data-skey="${esc(key)}" data-sfb="${esc(rest)}" loading="lazy">` +
          `${p.fainted ? '<em class="bt-ticon-x" aria-hidden="true">×</em>' : ''}` +
          `${!p.fainted && st ? `<i class="bt-ticon-st" style="background:${st.color}" aria-hidden="true"></i>` : ''}` +
          `</span>`
        );
      }
    }
    return icons.join('');
  }

  _bindMiniIconFallbacks(ballsEl) {
    bindSpriteFallbacks(ballsEl, this._spriteCache);
  }

  _buildHazards2D(side, isFoe = false) {
    const conds = side?.conditions || {};
    const sr = conds.stealthrock ? 1 : 0;
    const spk = conds.spikes ? Math.min(3, conds.spikes.layers || 1) : 0;
    const tspk = conds.toxicspikes ? Math.min(2, conds.toxicspikes.layers || 1) : 0;
    const web = conds.stickyweb ? 1 : 0;
    const ref = conds.reflect ? 1 : 0;
    const ls = conds.lightscreen ? 1 : 0;
    const av = conds.auroraveil ? 1 : 0;
    const sg = conds.safeguard ? 1 : 0;
    const mst = conds.mist ? 1 : 0;
    const key = `${isFoe ? 'f' : 's'}|sr${sr}|sp${spk}|ts${tspk}|w${web}|r${ref}|l${ls}|a${av}|g${sg}|m${mst}`;
    if (!sr && !spk && !tspk && !web && !ref && !ls && !av && !sg && !mst) return { key, html: '' };

    const parts = [];
    if (web) {
      parts.push(`<img class="bt-hz-img hz-web" src="${SHOWDOWN_FX_BASE}/web.png" alt="" draggable="false" loading="eager">`);
    }
    if (tspk > 0) {
      const coords = tspk > 1
        ? [[20, 74, 0.9], [36, 86, 1.0], [52, 82, 0.96], [68, 86, 1.0], [82, 74, 0.9]]
        : [[28, 82, 0.95], [50, 86, 1.02], [72, 82, 0.95]];
      for (const [x, y, s] of coords) {
        parts.push(`<img class="bt-hz-img hz-tspike" src="${SHOWDOWN_FX_BASE}/poisoncaltrop.png" alt="" draggable="false" loading="eager" style="left:${x}%;top:${y}%;--hz-s:${s}">`);
      }
    }
    if (spk > 0) {
      const coords = spk >= 3
        ? [[14, 78, 0.88], [26, 88, 0.98], [38, 74, 0.9], [50, 90, 1.06], [62, 74, 0.9], [74, 88, 0.98], [86, 78, 0.88]]
        : spk === 2
          ? [[22, 82, 0.94], [36, 89, 1.0], [50, 78, 0.92], [64, 89, 1.0], [78, 82, 0.94]]
          : [[30, 85, 0.98], [50, 89, 1.04], [70, 85, 0.98]];
      for (const [x, y, s] of coords) {
        parts.push(`<img class="bt-hz-img hz-spike" src="${SHOWDOWN_FX_BASE}/caltrop.png" alt="" draggable="false" loading="eager" style="left:${x}%;top:${y}%;--hz-s:${s}">`);
      }
    }
    if (sr) {
      const rocks = [
        [14, 56, 1.05],
        [36, 44, 0.88],
        [64, 46, 0.92],
        [84, 58, 1.08],
      ];
      for (const [x, y, s] of rocks) {
        parts.push(`<img class="bt-hz-img hz-rock" src="${SHOWDOWN_FX_BASE}/rocks.png" alt="" draggable="false" loading="eager" style="left:${x}%;top:${y}%;--hz-s:${s}">`);
      }
    }
    if (ref) parts.push('<span class="bt-hz-screen reflect" aria-hidden="true"></span>');
    if (ls) parts.push('<span class="bt-hz-screen lightscreen" aria-hidden="true"></span>');
    if (av) parts.push('<span class="bt-hz-screen auroraveil" aria-hidden="true"></span>');
    if (sg) parts.push('<span class="bt-hz-screen safeguard" aria-hidden="true"></span>');
    if (mst) parts.push('<span class="bt-hz-screen mist" aria-hidden="true"></span>');

    return {
      key,
      html: parts.join(''),
    };
  }

  _patchHazards2D(el, side, isFoe = false) {
    if (!el) return;
    const { key, html } = this._buildHazards2D(side, isFoe);
    if (el.dataset.hkey === key) return;
    el.dataset.hkey = key;
    el.innerHTML = html;
  }

  _buildConditions(side) {
    const entries = Object.values(side.conditions || {}).filter((c) => !VISUAL_HAZARD_IDS.has(c.id));
    if (!entries.length) return '';
    return `<div class="bt-conds">${entries.map((c) => {
      const lbl = this.dex.conditionName(c.id || c.name);
      const layers = c.layers > 1 && c.minLeft == null ? ` ×${c.layers}` : '';
      const turns = formatTurns(c);
      return `<span class="bt-cond" ${fieldTipAttrs(c.id, side.id)}>${esc(lbl)}${layers}${esc(turns)}</span>`;
    }).join('')}</div>`;
  }

  _buildUnitPlate(poke, isSelf) {
    if (!poke || poke.fainted) return '';
    const name = this.dex.speciesName(poke.species);
    const st = STATUS_ES[poke.status];
    const hpText = isSelf && poke.hpExact
      ? `${poke.hp}/${poke.maxhp}`
      : `${Math.round(poke.hpPercent)}%`;
    const boosts = Object.entries(poke.boosts)
      .filter(([, v]) => v !== 0)
      .map(([k, v]) => `<span class="bt-bchip ${v > 0 ? 'up' : 'dn'}">${esc(STAT_SHORT_ES[k] || k)} ${v > 0 ? '+' : '−'}${Math.abs(v)}</span>`)
      .join('');
    const volChips = formatVolatileChips(poke, this.dex);
    const chipHtml = boosts + volChips;
    const mega = poke.isMega
      ? '<span class="bt-mega-badge">✦ Mega</span>'
      : '';
    const tera = poke.terastallized && poke.teraType
      ? (() => {
          const [tn, tc] = this.dex.typeInfo(poke.teraType);
          return `<span class="bt-tera-badge" style="--tc:${tc}">✦ ${esc(tn)}</span>`;
        })()
      : '';
    const isCmd = Boolean(poke.commanding);
    const isCmdHost = Boolean(poke.commanded);
    const cmdBadge = isCmd
      ? `<span class="bt-cmd-badge">En ${esc(this.dex.speciesName(poke.commandedTarget || 'Dondozo'))}</span>`
      : '';
    const cmdHostBadge = isCmdHost
      ? '<span class="bt-cmd-host-badge">Comandar</span>'
      : '';
    const gender = poke.gender === 'M' ? '<em style="color:#8fbcff">♂</em>' : poke.gender === 'F' ? '<em style="color:#ff9fc0">♀</em>' : '';

    const iconKey = `plate|${poke.speciesId}|${poke.shiny ? 1 : 0}`;
    const { src: iconSrc, rest: iconRest } = resolveChainStart(
      this.dex.staticSpriteChain(poke.species, { shiny: poke.shiny }), iconKey, this._spriteCache,
    );

    return `
      <div class="bt-plate ${isSelf ? 'self' : 'foe'}${isCmd ? ' is-commanding' : ''}" data-tip-kind="pokemon" data-tip-side="${esc(poke.side)}" data-tip-species="${esc(poke.species)}">
        <span class="bt-plate-bg" aria-hidden="true"></span>
        <img class="bt-plate-ic" src="${esc(iconSrc)}" data-skey="${esc(iconKey)}" data-sfb="${esc(iconRest)}" alt="">
        <div class="bt-plate-top">
          <b>${esc(name)}</b> ${gender}
          <span class="bt-lvl">Nv.${poke.level}</span>
          ${st ? `<span class="bt-st" style="--stc:${st.color}">${esc(st.short)}</span>` : ''}
          ${mega}
          ${tera}
          ${cmdBadge}
          ${cmdHostBadge}
        </div>
        <div class="bt-hp-row">
          <div class="bt-hpb"><span class="bt-hp-trail" style="width:${poke.hpPercent}%"></span><i style="width:${poke.hpPercent}%;background:${hpColor(poke.hpPercent)}"></i></div>
          <span class="bt-hptx">${esc(hpText)}</span>
        </div>
        ${isCmd ? '<div class="bt-cmd-note">Intocable · No se puede atacar</div>' : ''}
        ${chipHtml ? `<div class="bt-bchips">${chipHtml}</div>` : ''}
      </div>
    `;
  }

  _buildSprite(poke, isSelf, slot = 0) {
    if (!poke) return '';
    const displaySpecies = poke.transformedSpecies || poke.species;
    const displayId = (poke.transformedSpecies ? Dex.species.get(poke.transformedSpecies).id : null) || poke.speciesId;
    const side = isSelf ? 'back' : 'front';
    const key = `${displayId}|${side}|${poke.shiny ? 1 : 0}`;
    const urls = this.dex.spriteUrl(displaySpecies, { side, shiny: poke.shiny });
    const { src, rest } = resolveChainStart(urls.chain, key, this._spriteCache);
    const alt = esc(this.dex.speciesName(displaySpecies));
    const frontFallback = isSelf && !isBackSpriteUrl(src);

    const cachedDims = this._spriteSizeCache.get(key);
    const styles = [];
    if (poke.terastallized) styles.push(`--tc:${this.dex.typeInfo(poke.teraType)[1]}`);
    if (cachedDims) styles.push(`--nat-w:${cachedDims.w}`, `--nat-h:${cachedDims.h}`);
    if (cachedDims?.fit) styles.push(...Object.entries(cachedDims.fit).map(([k, v]) => `${k}:${v}`));

    return `
      <div class="bt-unit ${isSelf ? 'self' : 'foe'}${poke.fainted ? ' fnt' : ''}${poke.commanding ? ' commanding' : ''}" tabindex="0" data-side="${poke.side}" data-tip-kind="pokemon" data-tip-side="${poke.side}" data-tip-species="${esc(poke.species)}" data-tip-active="${slot}">
        <div class="bt-pad"></div>
        <div class="bt-sprite-mask">
          <img class="bt-sprite${poke.terastallized ? ' tera-glow' : ''}${cachedDims ? ' is-sized' : ''}${cachedDims?.padded ? ' is-padded-sprite' : ''}${cachedDims?.fit ? ' is-fit' : ''}${frontFallback ? ' is-front-fallback' : ''}"
               src="${esc(src)}"
               alt="${alt}"
               data-species="${esc(displaySpecies)}"
               data-skey="${esc(key)}"
               data-sfb="${esc(rest)}"
               style="${styles.join(';')}">
        </div>
      </div>
    `;
  }

  render(state) {
    const mySide = state.getMySide();
    const foeSide = state.getFoeSide();
    const myActive = state.getMyActive(0);
    const foeActive = state.getFoeActive(0);

    const fieldPills = [];
    if (state.weather) {
      const w = WEATHER_ES[state.weather.id] || { name: state.weather.name, icon: '🌤️', color: '#ccc' };
      fieldPills.push(`<span class="bt-fpill" ${fieldTipAttrs(state.weather.id)} style="--fc:${w.color}">${w.icon} ${esc(w.name)}${esc(formatTurns(state.weather))}</span>`);
    }
    if (state.terrain) {
      const t = TERRAIN_ES[state.terrain.id] || { name: state.terrain.name, icon: '🌿', color: '#65c458' };
      fieldPills.push(`<span class="bt-fpill" ${fieldTipAttrs(state.terrain.id)} style="--fc:${t.color}">${t.icon} ${esc(t.name)}${esc(formatTurns(state.terrain))}</span>`);
    }
    for (const pw of state.pseudoWeather.values()) {
      fieldPills.push(`<span class="bt-fpill" ${fieldTipAttrs(pw.id)} style="--fc:#b18cff">${esc(this.dex.conditionName(pw.id || pw.name))}${esc(formatTurns(pw))}</span>`);
    }

    const weatherCls = state.weather ? `w-${state.weather.id}` : '';
    const terrainCls = state.terrain ? `t-${state.terrain.id}` : '';

    let shell = this.container.querySelector('.bt-stage');
    if (!shell) {
      const meta = getScenario2DMeta(this.scenarioId);
      this.container.innerHTML = `
        <div class="bt-stage bt-stage-2d">
          <div class="bt-arena bt-arena-2d" data-scenario="${esc(this.scenarioId)}">
            <div class="bt-arena-backdrop">${buildBackdropHtml(this.scenarioId)}</div>
            <div class="bt-arena-weather" aria-hidden="true"><canvas></canvas></div>
            <div class="bt-hud-bar">
              <div class="bt-hud-pill bt-team-strip self">
                <div class="bt-team-meta">
                  <span class="bt-side-nm"></span>
                  <span class="bt-side-cnt"></span>
                </div>
                <div class="bt-balls"></div>
              </div>
              <div class="bt-hud-pill bt-center-hud">
                <span class="bt-turn-pill"></span>
                <span class="bt-hud-sep" aria-hidden="true" hidden>·</span>
                <div class="bt-fields"></div>
              </div>
              <div class="bt-hud-pill bt-team-strip foe">
                <div class="bt-team-meta">
                  <span class="bt-side-nm"></span>
                  <span class="bt-side-cnt"></span>
                </div>
                <div class="bt-balls"></div>
              </div>
            </div>
            <div class="bt-hazards-2d foe" aria-hidden="true"></div>
            <div class="bt-hazards-2d self" aria-hidden="true"></div>
            <div class="bt-field-row">
              <canvas class="bt-wx-front" aria-hidden="true"></canvas>
              <div class="bt-battler self" data-slot="0">
                <div class="bt-slot-self-hud" data-slot="0"></div>
                <div class="bt-slot-self-sprite" data-slot="0"></div>
              </div>
              <div class="bt-battler self slot-extra" data-slot="1" hidden>
                <div class="bt-slot-self-hud" data-slot="1"></div>
                <div class="bt-slot-self-sprite" data-slot="1"></div>
              </div>
              <div class="bt-battler foe" data-slot="0">
                <div class="bt-slot-foe-hud" data-slot="0"></div>
                <div class="bt-slot-foe-sprite" data-slot="0"></div>
              </div>
              <div class="bt-battler foe slot-extra" data-slot="1" hidden>
                <div class="bt-slot-foe-hud" data-slot="1"></div>
                <div class="bt-slot-foe-sprite" data-slot="1"></div>
              </div>
            </div>
            <div class="bt-tp-arena" hidden></div>
            <div class="bt-fx-layer" aria-hidden="true"></div>
            <div class="bt-scenario-tag" title="Fondo activo">${meta.icon} ${esc(meta.name)}</div>
            <div class="bt-callouts" aria-live="polite"></div>
          </div>
        </div>
      `;
      shell = this.container.querySelector('.bt-stage');
      this.callouts = new CalloutStack(shell.querySelector('.bt-callouts'));
      this.weatherFx?.destroy();
      this.weatherFx = new WeatherFx(
        shell.querySelector('.bt-arena-weather canvas'),
        shell.querySelector('.bt-wx-front'),
        {
          still: () => Boolean(this._reducedMotion?.matches) || document.documentElement.classList.contains('no-gl'),
        },
      );
    }

    const aliveText = (side) => {
      const total = side.totalPokemon || 6;
      const fainted = (side.pokemon || []).filter((p) => p?.fainted).length;
      return `${Math.max(0, total - fainted)}/${total}`;
    };
    shell.querySelector('.bt-team-strip.self .bt-side-nm').textContent = mySide.name || 'Tú';
    const selfCntEl = shell.querySelector('.bt-team-strip.self .bt-side-cnt');
    if (selfCntEl) selfCntEl.textContent = aliveText(mySide);
    const ballsKey = (side) => `${side.totalPokemon || 6}|${(side.pokemon || []).map((p) => (p ? `${p.speciesId}:${p.fainted ? 1 : 0}:${p.status || ''}:${p.active ? 1 : 0}` : '_')).join(',')}`;
    const selfBallsEl = shell.querySelector('.bt-team-strip.self .bt-balls');
    const selfBkey = ballsKey(mySide);
    if (selfBallsEl && selfBallsEl.dataset.bkey !== selfBkey) {
      selfBallsEl.dataset.bkey = selfBkey;
      selfBallsEl.innerHTML = this._buildTeamBalls(mySide);
      this._bindMiniIconFallbacks(selfBallsEl);
    }
    shell.querySelector('.bt-team-strip.foe .bt-side-nm').textContent = foeSide.name || 'Rival';
    const foeCntEl = shell.querySelector('.bt-team-strip.foe .bt-side-cnt');
    if (foeCntEl) foeCntEl.textContent = aliveText(foeSide);
    const foeBallsEl = shell.querySelector('.bt-team-strip.foe .bt-balls');
    const foeBkey = ballsKey(foeSide);
    if (foeBallsEl && foeBallsEl.dataset.bkey !== foeBkey) {
      foeBallsEl.dataset.bkey = foeBkey;
      foeBallsEl.innerHTML = this._buildTeamBalls(foeSide);
      this._bindMiniIconFallbacks(foeBallsEl);
    }
    const inTeamPreview = Boolean(
      !state.started && (state.request?.teamPreview || (mySide.preview.length > 0 && foeSide.preview.length > 0))
    );
    shell.querySelector('.bt-turn-pill').textContent = state.turn > 0
      ? `Turno ${state.turn}`
      : inTeamPreview
        ? 'Vista previa'
        : 'Inicio';
    const hudSep = shell.querySelector('.bt-hud-sep');
    if (hudSep) hudSep.hidden = fieldPills.length === 0;
    const fieldsEl = shell.querySelector('.bt-fields');
    if (fieldsEl) {
      const fkey = fieldPills.join('');
      if (fieldsEl.dataset.fkey !== fkey) {
        fieldsEl.dataset.fkey = fkey;
        fieldsEl.innerHTML = fkey;
        fieldsEl.classList.toggle('empty', fieldPills.length === 0);
      }
    }

    const isDoubles = state.gametype === 'doubles';
    const arena = shell.querySelector('.bt-arena');
    arena.className = `bt-arena bt-arena-2d ${isDoubles ? 'is-doubles' : ''} ${inTeamPreview ? 'in-teampreview' : ''} ${weatherCls} ${terrainCls}`.trim();
    arena.dataset.scenario = this.scenarioId;
    this.weatherFx.set(inTeamPreview ? '' : state.weather?.id);

    this._renderTeamPreviewArena(shell.querySelector('.bt-tp-arena'), mySide, foeSide, inTeamPreview);

    this._patchHazards2D(shell.querySelector('.bt-hazards-2d.self'), mySide, false);
    this._patchHazards2D(shell.querySelector('.bt-hazards-2d.foe'), foeSide, true);

    const activeCount = isDoubles ? 2 : 1;
    for (let i = 0; i < 2; i++) {
      const show = i < activeCount;
      const selfWrap = shell.querySelector(`.bt-battler.self[data-slot="${i}"]`);
      const foeWrap = shell.querySelector(`.bt-battler.foe[data-slot="${i}"]`);
      if (selfWrap) selfWrap.hidden = !show;
      if (foeWrap) foeWrap.hidden = !show;
      if (!show) continue;
      const sAct = state.getMyActive(i);
      const fAct = state.getFoeActive(i);
      this._patchSlot(shell.querySelector(`.bt-slot-foe-hud[data-slot="${i}"]`), this._buildUnitPlate(fAct, false) + (i === 0 ? this._buildConditions(foeSide) : ''), fAct);
      this._patchSlot(shell.querySelector(`.bt-slot-self-hud[data-slot="${i}"]`), this._buildUnitPlate(sAct, true) + (i === 0 ? this._buildConditions(mySide) : ''), sAct);
      this._patchSprite(shell.querySelector(`.bt-slot-foe-sprite[data-slot="${i}"]`), fAct, false, i);
      this._patchSprite(shell.querySelector(`.bt-slot-self-sprite[data-slot="${i}"]`), sAct, true, i);
    }
  }

  _patchSlot(slotEl, html, poke) {
    const prevSpecies = slotEl.dataset.species;
    const nextSpecies = poke && !poke.fainted ? poke.speciesId : '';
    if (prevSpecies && prevSpecies === nextSpecies && slotEl.querySelector('.bt-hpb i') && poke && !poke.fainted) {
      const bar = slotEl.querySelector('.bt-hpb i');
      const trail = slotEl.querySelector('.bt-hp-trail');
      const hpText = slotEl.querySelector('.bt-hptx');
      const isSelf = slotEl.classList.contains('bt-slot-self-hud');
      if (bar) {
        bar.style.width = `${poke.hpPercent}%`;
        bar.style.background = hpColor(poke.hpPercent);
      }
      if (trail) {
        trail.style.width = `${poke.hpPercent}%`;
      }
      if (hpText) {
        hpText.textContent = isSelf && poke.hpExact ? `${poke.hp}/${poke.maxhp}` : `${Math.round(poke.hpPercent)}%`;
      }
      if (slotEl.dataset.hkey === html) return;
      slotEl.dataset.hkey = html;
      const tmp = document.createElement('div');
      tmp.innerHTML = html;
      const newTop = tmp.querySelector('.bt-plate-top');
      const oldTop = slotEl.querySelector('.bt-plate-top');
      if (newTop && oldTop && newTop.innerHTML !== oldTop.innerHTML) oldTop.innerHTML = newTop.innerHTML;

      const newBoosts = tmp.querySelector('.bt-bchips');
      const oldBoosts = slotEl.querySelector('.bt-bchips');
      const plate = slotEl.querySelector('.bt-plate');
      if (plate) plate.classList.toggle('is-commanding', Boolean(poke.commanding));

      const newCmdNote = tmp.querySelector('.bt-cmd-note');
      const oldCmdNote = slotEl.querySelector('.bt-cmd-note');
      const hpRow = slotEl.querySelector('.bt-hp-row');
      if (newCmdNote && oldCmdNote) oldCmdNote.innerHTML = newCmdNote.innerHTML;
      else if (newCmdNote && hpRow) hpRow.insertAdjacentElement('afterend', newCmdNote);
      else if (newCmdNote && plate) plate.appendChild(newCmdNote);
      else if (oldCmdNote) oldCmdNote.remove();

      if (newBoosts && oldBoosts) oldBoosts.innerHTML = newBoosts.innerHTML;
      else if (newBoosts && plate) plate.appendChild(newBoosts);
      else if (oldBoosts) oldBoosts.remove();

      const newConds = tmp.querySelector('.bt-conds');
      const oldConds = slotEl.querySelector('.bt-conds');
      if (newConds && oldConds) oldConds.innerHTML = newConds.innerHTML;
      else if (newConds) slotEl.appendChild(newConds);
      else if (oldConds) oldConds.remove();
      return;
    }
    slotEl.dataset.species = nextSpecies;
    slotEl.dataset.hkey = html;
    slotEl.innerHTML = html;
    bindSpriteFallbacks(slotEl, this._spriteCache);
  }

  _patchSprite(slotEl, poke, isSelf, slot = 0) {
    const nextKey = poke
      ? `${poke.speciesId}|${poke.transformedSpecies || ''}|${poke.shiny ? 1 : 0}|${poke.terastallized ? 1 : 0}|${poke.teraType || ''}|${poke.isMega ? 1 : 0}`
      : '';
    if (poke?.fainted) {
      const existing = slotEl.querySelector('.bt-unit');
      if (existing) {
        existing.classList.add('fnt');
        existing.classList.toggle('commanding', Boolean(poke.commanding));
        slotEl.dataset.key = nextKey;
        return;
      }
      slotEl.dataset.key = nextKey;
      slotEl.innerHTML = '';
      return;
    }
    if (slotEl.dataset.key === nextKey) {
      const existing = slotEl.querySelector('.bt-unit');
      if (existing && poke) {
        existing.classList.toggle('fnt', Boolean(poke.fainted));
        existing.classList.toggle('commanding', Boolean(poke.commanding));
        if (!poke.fainted) existing.classList.remove('anim-fnt');
      }
      return;
    }
    slotEl.dataset.key = nextKey;
    slotEl.innerHTML = this._buildSprite(poke, isSelf, slot);

    bindSpriteFallbacks(slotEl, this._spriteCache, {
      onLoad: (img, url) => {
        if (isSelf) {
          img.classList.toggle('is-front-fallback', !isBackSpriteUrl(url));
        }
        const dims = this._computeSpriteDims(img, img.dataset.species || poke?.species, 38);
        if (!dims) return;
        if (img.dataset.skey) this._spriteSizeCache.set(img.dataset.skey, dims);
        img.style.setProperty('--nat-w', String(dims.w));
        img.style.setProperty('--nat-h', String(dims.h));
        img.classList.add('is-sized');
        img.classList.toggle('is-padded-sprite', Boolean(dims.padded));
        img.classList.toggle('is-fit', Boolean(dims.fit));
        Object.entries(dims.fit || {}).forEach(([k, v]) => img.style.setProperty(k, v));
      },
    });
  }

  pushCallout(text, tone = '') {
    this.callouts?.push(text, tone);
  }

  clearCallouts() {
    this.callouts?.clear();
  }

  _fxTimeout(fn, ms) {
    const id = setTimeout(() => {
      this._fxTimers.delete(id);
      fn();
    }, ms);
    this._fxTimers.add(id);
    return id;
  }

  _spawnAttackFx(ev, mySide) {
    if (this._reducedMotion?.matches || (typeof document !== 'undefined' && document.documentElement?.classList.contains('no-gl'))) return;
    const arena = this.container.querySelector('.bt-arena');
    const fxLayer = this.container.querySelector('.bt-fx-layer');
    if (!arena || !fxLayer) return;

    const arenaRect = arena.getBoundingClientRect();
    const centerOf = (side, slot = 0) => {
      const slotSel = `[data-slot="${slot === 1 ? 1 : 0}"]`;
      const sel = side === mySide ? `.bt-slot-self-sprite${slotSel} .bt-sprite` : `.bt-slot-foe-sprite${slotSel} .bt-sprite`;
      const fallbackSel = side === mySide ? `.bt-slot-self-sprite${slotSel}` : `.bt-slot-foe-sprite${slotSel}`;
      const img = this.container.querySelector(sel) || this.container.querySelector(fallbackSel);
      if (!img) return null;
      const r = img.getBoundingClientRect();
      return {
        x: r.left - arenaRect.left + r.width / 2,
        y: r.top - arenaRect.top + r.height / 2,
      };
    };

    const spawn = (cls, styleVars, ttl = 760, innerHtml = '') => {
      const el = document.createElement('span');
      el.className = cls;
      el.style.cssText = styleVars;
      if (innerHtml) el.innerHTML = innerHtml;
      fxLayer.appendChild(el);
      this._fxTimeout(() => el.remove(), ttl);
    };

    if (ev.kind === 'switch') {
      const c = centerOf(ev.side, ev.slot || 0);
      if (c) spawn('bt-fx-aura pop', `--x:${c.x}px;--y:${c.y}px;--fc:#ffffff;`, 560);
      return;
    }

    if (ev.kind === 'boost' || ev.kind === 'unboost') {
      const c = centerOf(ev.side, ev.slot || 0);
      if (c) {
        spawn(
          `bt-fx-aura ${ev.kind === 'boost' ? 'up' : 'dn'}`,
          `--x:${c.x}px;--y:${c.y}px;--fc:${ev.kind === 'boost' ? '#62f5a8' : '#ff7b73'};`,
          680
        );
      }
      return;
    }

    if (ev.kind === 'heal') {
      const c = centerOf(ev.side, ev.slot || 0);
      if (c) spawn('bt-fx-aura heal', `--x:${c.x}px;--y:${c.y}px;--fc:#4fd17a;`, 760);
      return;
    }

    if (ev.kind === 'mega') {
      const c = centerOf(ev.side, ev.slot || 0);
      if (c) {
        spawn('bt-fx-aura mega', `--x:${c.x}px;--y:${c.y}px;--fc:#5ce1e6;`, 920);
        spawn('bt-fx-aura mega-ring', `--x:${c.x}px;--y:${c.y}px;--fc:#ff5ec4;`, 880);
      }
      return;
    }

    if (ev.kind === 'tera') {
      const c = centerOf(ev.side, ev.slot || 0);
      const col = this.dex.typeInfo(ev.teraType || 'normal')[1];
      if (c) spawn('bt-fx-aura tera', `--x:${c.x}px;--y:${c.y}px;--fc:${col};`, 820);
      return;
    }

    const from = centerOf(ev.side, ev.slot || 0);
    if (!from) return;

    const targetSide = ev.targetSide || (ev.side === mySide ? (mySide === 'p1' ? 'p2' : 'p1') : mySide);
    const targetSlot = ev.targetSlot || 0;
    const color = ev.moveType ? this.dex.typeInfo(ev.moveType)[1] : '#4fd17a';
    const cat = String(ev.category || 'Physical').toLowerCase();
    const isSelfOrField = ['self', 'allySide', 'allyTeam', 'all'].includes(ev.moveTarget) || (targetSide === ev.side && targetSlot === (ev.slot || 0));

    if (isSelfOrField && (cat === 'status' || (targetSide === ev.side && targetSlot === (ev.slot || 0)))) {
      if (ev.isHeal) spawn('bt-fx-aura heal', `--x:${from.x}px;--y:${from.y}px;--fc:#4fd17a;`, 760);
      else if (ev.isProtect) spawn('bt-fx-aura shield', `--x:${from.x}px;--y:${from.y}px;--fc:#7ce8ff;`, 680);
      else if (ev.moveTarget === 'all') spawn('bt-fx-aura field', `--x:${from.x}px;--y:${from.y}px;--fc:${color};`, 820);
      else spawn('bt-fx-aura up', `--x:${from.x}px;--y:${from.y}px;--fc:${color};`, 700);
      return;
    }

    const to = centerOf(targetSide, targetSlot);
    if (!to) return;

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const id = String(ev.moveId || '').toLowerCase();
    const type = String(ev.moveType || 'normal').toLowerCase();

    if (DRAIN_MOVES.has(id)) {
      for (let i = 0; i < 6; i++) {
        this._fxTimeout(() => {
          if (!fxLayer.isConnected) return;
          spawn(
            'bt-fx-orb',
            `--x1:${to.x}px;--y1:${to.y}px;--dx:${-dx + (Math.random() - 0.5) * 40}px;--dy:${-dy + (Math.random() - 0.5) * 30}px;--fc:#69f08a;--dur:520ms;`,
            600
          );
        }, i * 55);
      }
      return;
    }

    if (type === 'electric' && cat !== 'status') {
      const boltSvg = `<svg viewBox="0 0 100 100" preserveAspectRatio="none"><polyline points="0,50 18,32 34,64 52,24 68,68 84,36 100,50" fill="none" stroke="#fff9c4" stroke-width="5" stroke-linejoin="round"/><polyline points="0,50 18,32 34,64 52,24 68,68 84,36 100,50" fill="none" stroke="#ffea00" stroke-width="9" stroke-linejoin="round" opacity="0.65"/></svg>`;
      spawn('bt-fx-bolt', `--x1:${from.x}px;--y1:${from.y}px;--len:${len}px;--ang:${ang}deg;`, 460, boltSvg);
      spawn('bt-fx-impact special', `--x:${to.x}px;--y:${to.y}px;--fc:#ffea47;`, 520);
      return;
    }

    if (type === 'fire' && cat !== 'status') {
      for (let i = 0; i < 8; i++) {
        this._fxTimeout(() => {
          if (!fxLayer.isConnected) return;
          const jx = (Math.random() - 0.5) * 28;
          const jy = (Math.random() - 0.5) * 24;
          spawn(
            'bt-fx-orb flame',
            `--x1:${from.x}px;--y1:${from.y}px;--dx:${dx + jx}px;--dy:${dy + jy}px;--fc:${i % 2 === 0 ? '#ff9b29' : '#ff451a'};--dur:460ms;`,
            520
          );
        }, i * 40);
      }
      this._fxTimeout(() => {
        if (fxLayer.isConnected) spawn('bt-fx-impact special', `--x:${to.x}px;--y:${to.y}px;--fc:#ff6a1a;`, 520);
      }, 280);
      return;
    }

    if (type === 'water' && cat !== 'status') {
      spawn('bt-fx-beam', `--x1:${from.x}px;--y1:${from.y}px;--len:${len}px;--ang:${ang}deg;--fc:#4aa8ff;`, 540);
      for (let i = 0; i < 6; i++) {
        this._fxTimeout(() => {
          if (!fxLayer.isConnected) return;
          spawn(
            'bt-fx-orb',
            `--x1:${from.x}px;--y1:${from.y}px;--dx:${dx + (Math.random() - 0.5) * 32}px;--dy:${dy + (Math.random() - 0.5) * 28}px;--fc:#99dcff;--dur:480ms;`,
            540
          );
        }, i * 42);
      }
      this._fxTimeout(() => {
        if (fxLayer.isConnected) spawn('bt-fx-impact special', `--x:${to.x}px;--y:${to.y}px;--fc:#5cc2ff;`, 520);
      }, 280);
      return;
    }

    if (type === 'ground' && cat !== 'status') {
      arena.classList.remove('fx-shake');
      void arena.offsetWidth;
      arena.classList.add('fx-shake');
      spawn('bt-fx-impact physical', `--x:${to.x}px;--y:${to.y + 18}px;--fc:#c49f66;`, 560);
      return;
    }

    if (MULTI_PUNCH_MOVES.has(id) || (cat === 'physical' && type === 'fighting')) {
      for (let i = 0; i < 4; i++) {
        this._fxTimeout(() => {
          if (!fxLayer.isConnected) return;
          spawn(
            'bt-fx-impact physical',
            `--x:${to.x + (Math.random() - 0.5) * 44}px;--y:${to.y + (Math.random() - 0.5) * 34}px;--fc:${color};`,
            380
          );
        }, 140 + i * 75);
      }
      return;
    }

    if (cat === 'physical') {
      spawn(
        'bt-fx-proj physical',
        `--x1:${from.x}px;--y1:${from.y}px;--dx:${dx}px;--dy:${dy}px;--ang:${ang}deg;--fc:${color};--dur:380ms;`,
        480
      );
      this._fxTimeout(() => {
        if (!fxLayer.isConnected) return;
        spawn('bt-fx-slash', `--x:${to.x}px;--y:${to.y}px;--fc:${color};`, 420);
      }, 210);
      return;
    }

    const isSpecial = cat === 'special';
    const travelMs = isSpecial ? 520 : 540;
    spawn(
      `bt-fx-proj ${isSpecial ? 'special' : 'status'}`,
      `--x1:${from.x}px;--y1:${from.y}px;--dx:${dx}px;--dy:${dy}px;--ang:${ang}deg;--fc:${color};--dur:${travelMs}ms;`,
      travelMs + 140
    );
    if (isSpecial) {
      spawn('bt-fx-beam', `--x1:${from.x}px;--y1:${from.y}px;--len:${len}px;--ang:${ang}deg;--fc:${color};`, 540);
    }
    this._fxTimeout(() => {
      if (fxLayer.isConnected) {
        spawn(`bt-fx-impact ${isSpecial ? 'special' : 'status'}`, `--x:${to.x}px;--y:${to.y}px;--fc:${color};`, 540);
      }
    }, Math.max(220, travelMs - 110));
  }

  triggerAnimations(events, mySide) {
    const list = events || [];
    if (!list.length) return;
    const targets = list.map((ev) => {
      const slot = ev.slot || 0;
      const cls = ev.side === mySide
        ? `.bt-slot-self-sprite[data-slot="${slot}"] .bt-unit`
        : `.bt-slot-foe-sprite[data-slot="${slot}"] .bt-unit`;
      const el = this.container.querySelector(cls);
      const isStatusAttack = ev.kind === 'attack' && String(ev.category || '').toLowerCase() === 'status';
      const animCls = ev.kind === 'attack' ? (isStatusAttack ? '' : 'anim-atk')
        : ev.kind === 'damage' ? 'anim-hit'
          : ev.kind === 'switch' ? 'anim-in'
            : ev.kind === 'faint' ? 'anim-fnt'
              : ev.kind === 'mega' ? 'anim-mega'
                : ev.kind === 'tera' ? 'anim-tera' : '';
      return { ev, el, animCls };
    });

    for (const { el, animCls } of targets) {
      if (!el || !animCls) continue;
      if (el.classList.contains('fnt') && animCls !== 'anim-in' && animCls !== 'anim-fnt') continue;
      el.classList.remove('anim-atk', 'anim-hit', 'anim-in', 'anim-fnt', 'anim-mega', 'anim-tera');
    }
    if (targets.some((t) => t.el && t.animCls)) {
      void this.container.offsetWidth;
    }
    for (const { el, animCls } of targets) {
      if (!el || !animCls) continue;
      if (el.classList.contains('fnt') && animCls !== 'anim-in' && animCls !== 'anim-fnt') continue;
      el.classList.add(animCls);
    }
    for (const { ev } of targets) {
      if (['attack', 'heal', 'switch', 'boost', 'unboost', 'mega', 'tera'].includes(ev.kind)) {
        this._spawnAttackFx(ev, mySide);
      }
    }
  }

  destroy() {
    for (const id of this._fxTimers) clearTimeout(id);
    this._fxTimers.clear();
    if (this._onBgError) {
      this.container?.removeEventListener('error', this._onBgError, true);
      this._onBgError = null;
    }
    this.callouts?.destroy();
    this.weatherFx?.destroy();
    this.weatherFx = null;
    this._spriteCache.clear();
    this._spriteSizeCache.clear();
    const fxLayer = this.container.querySelector('.bt-fx-layer');
    if (fxLayer) fxLayer.innerHTML = '';
    this.container.innerHTML = '';
  }
}
