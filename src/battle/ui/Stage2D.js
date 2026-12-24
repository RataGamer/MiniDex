import {
  STATUS_ES,
  STAT_SHORT_ES,
  WEATHER_ES,
  TERRAIN_ES,
} from '../i18n/SpanishDex.js';
import { CalloutStack } from './CalloutStack.js';
import { buildBackdropSvg, getScenario2DMeta } from './backdrops2d.js';

const VISUAL_HAZARD_IDS = new Set(['stealthrock', 'spikes', 'toxicspikes', 'stickyweb']);
const POKEBALL_SVG = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="9.5" fill="#2b2f3c" stroke="rgba(255,255,255,0.42)" stroke-width="1.6"/><path d="M2.5 12h19" stroke="rgba(255,255,255,0.48)" stroke-width="1.7"/><path d="M3.2 10.6a9.3 9.3 0 0 1 17.6 0z" fill="rgba(230,72,72,0.72)"/><circle cx="12" cy="12" r="3" fill="#181b24" stroke="rgba(255,255,255,0.65)" stroke-width="1.4"/></svg>`;

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function hpColor(pct) {
  if (pct > 50) return '#4fd17a';
  if (pct > 20) return '#f2c94c';
  return '#ff6b5e';
}

function formatTurns(eff) {
  if (!eff || eff.minLeft == null) return '';
  return eff.minLeft === eff.maxLeft
    ? ` · ${eff.minLeft} t.`
    : ` · ${eff.minLeft}–${eff.maxLeft} t.`;
}

const DRAIN_MOVES = new Set([
  'gigadrain', 'drainpunch', 'leechlife', 'hornleech', 'paraboliccharge',
  'bitterblade', 'matchagotcha', 'oblivionwing', 'megadrain', 'absorb', 'drainingkiss',
]);
const MULTI_PUNCH_MOVES = new Set([
  'closecombat', 'bulletpunch', 'machpunch', 'doubleironbash', 'triplearrows',
  'jetpunch', 'meteormash', 'dynamicpunch', 'superpower',
]);

/**
 * 2D Arena Stage Renderer with Showdown-inspired illustrated SVG backdrops
 * and type-specific 2D battle effects.
 */
export class Stage2D {
  constructor(container, dex, { scenarioId = 'champions', effects2d = 'full' } = {}) {
    this.container = container;
    this.dex = dex;
    this.scenarioId = scenarioId || 'champions';
    this.effects2d = effects2d === 'simple' ? 'simple' : 'full';
    this._spriteCache = new Map();
    this.callouts = null;
  }

  setScenario(scenarioId) {
    this.scenarioId = scenarioId || 'champions';
    const bgEl = this.container.querySelector('.bt-arena-backdrop');
    if (bgEl) bgEl.innerHTML = buildBackdropSvg(this.scenarioId);
    const tagEl = this.container.querySelector('.bt-scenario-tag');
    if (tagEl) {
      const meta = getScenario2DMeta(this.scenarioId);
      tagEl.textContent = `${meta.icon} ${meta.name}`;
    }
    const arena = this.container.querySelector('.bt-arena');
    if (arena) arena.dataset.scenario = this.scenarioId;
  }

  setEffectsLevel(level) {
    this.effects2d = level === 'simple' ? 'simple' : 'full';
  }

  _buildTeamBalls(side) {
    const total = side.totalPokemon || 6;
    const icons = [];
    for (let i = 0; i < total; i++) {
      const p = side.pokemon[i];
      if (!p) {
        icons.push(`<span class="bt-ticon unknown" aria-label="Sin revelar" title="Pokémon sin revelar">${POKEBALL_SVG}</span>`);
      } else {
        const cls = p.fainted ? 'fnt' : p.status ? 'sts' : p.active ? 'act' : 'ok';
        const title = this.dex.speciesName(p.species);
        const st = STATUS_ES[p.status];
        const key = `mini|${p.speciesId}`;
        const urls = this.dex.miniIconUrl(p.species);
        const src = this._spriteCache.get(key) || urls.primary || urls.fallback || urls.artFallback;
        icons.push(
          `<span class="bt-ticon ${cls}" data-tip-kind="pokemon" data-tip-side="${side.id}" data-tip-slot="${i}" title="${esc(title)}">` +
          `<img src="${esc(src)}" alt="${esc(title)}" data-key="${esc(key)}" data-fb1="${esc(urls.fallback)}" data-fb2="${esc(urls.artFallback)}" loading="lazy">` +
          `${p.fainted ? '<em class="bt-ticon-x" aria-hidden="true">×</em>' : ''}` +
          `${!p.fainted && st ? `<i class="bt-ticon-st" style="background:${st.color}" aria-hidden="true"></i>` : ''}` +
          `</span>`
        );
      }
    }
    return icons.join('');
  }

  _bindMiniIconFallbacks(ballsEl) {
    if (!ballsEl) return;
    ballsEl.querySelectorAll('img[data-fb1]').forEach((img) => {
      img.addEventListener('error', () => {
        const fb1 = img.dataset.fb1;
        const fb2 = img.dataset.fb2;
        if (fb1 && img.src !== fb1 && img.dataset.step !== '1' && img.dataset.step !== '2') {
          img.dataset.step = '1';
          if (img.dataset.key) this._spriteCache.set(img.dataset.key, fb1);
          img.src = fb1;
        } else if (fb2 && img.src !== fb2 && img.dataset.step !== '2') {
          img.dataset.step = '2';
          if (img.dataset.key) this._spriteCache.set(img.dataset.key, fb2);
          img.src = fb2;
        } else {
          img.style.opacity = '0.3';
        }
      }, { once: false });
    });
  }

  _buildHazards2D(side) {
    const conds = side?.conditions || {};
    const sr = conds.stealthrock ? 1 : 0;
    const spk = conds.spikes ? Math.min(3, conds.spikes.layers || 1) : 0;
    const tspk = conds.toxicspikes ? Math.min(2, conds.toxicspikes.layers || 1) : 0;
    const web = conds.stickyweb ? 1 : 0;
    const ref = conds.reflect ? 1 : 0;
    const ls = conds.lightscreen ? 1 : 0;
    const av = conds.auroraveil ? 1 : 0;
    const key = `sr${sr}|sp${spk}|ts${tspk}|w${web}|r${ref}|l${ls}|a${av}`;
    if (!sr && !spk && !tspk && !web && !ref && !ls && !av) return { key, html: '' };

    const parts = [];
    if (web) {
      parts.push(`<g stroke="rgba(244,248,255,0.68)" stroke-width="1.3" fill="none">
        <ellipse cx="110" cy="84" rx="78" ry="19"/>
        <ellipse cx="110" cy="84" rx="52" ry="12.5"/>
        <ellipse cx="110" cy="84" rx="26" ry="6"/>
        <line x1="32" y1="84" x2="188" y2="84"/>
        <line x1="110" y1="65" x2="110" y2="103"/>
        <line x1="55" y1="71" x2="165" y2="97"/>
        <line x1="165" y1="71" x2="55" y2="97"/>
      </g>`);
    }
    const drawCaltrop = (x, y, s, hi, mid, dk) => `
      <g transform="translate(${x},${y}) scale(${s})">
        <polygon points="-2,0 -9,-3 -1,2" fill="${mid}" stroke="${dk}" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="2,0 9,-3 1,2" fill="${mid}" stroke="${dk}" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="0,1 -5,6 0,3 5,6" fill="${mid}" stroke="${dk}" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="0,-10 -2.6,1 0,2.5 2.6,1" fill="${hi}" stroke="${dk}" stroke-width="0.9" stroke-linejoin="round"/>
        <polygon points="0,-10 0,2.5 2.6,1" fill="${mid}" opacity="0.72"/>
      </g>`;
    if (tspk > 0) {
      parts.push(`<ellipse cx="110" cy="88" rx="${tspk > 1 ? 74 : 56}" ry="${tspk > 1 ? 13 : 9}" fill="rgba(168,79,212,0.22)"/>`);
      const coords = tspk > 1
        ? [[52, 92, 0.96], [78, 97, 1.05], [104, 99, 1.02], [130, 97, 1.05], [156, 92, 0.96], [174, 86, 0.88]]
        : [[64, 94, 1.04], [110, 98, 1.08], [156, 94, 1.04]];
      for (const [x, y, s] of coords) {
        parts.push(drawCaltrop(x, y, s, '#d384fa', '#8e32c2', '#3a0f52'));
      }
    }
    if (spk > 0) {
      const coords = spk >= 3
        ? [[40, 92, 0.92], [60, 97, 1.0], [82, 93, 0.96], [102, 100, 1.08], [122, 94, 0.98], [142, 99, 1.04], [162, 92, 0.95], [180, 87, 0.88], [92, 86, 0.86]]
        : spk === 2
          ? [[50, 93, 0.98], [76, 98, 1.04], [106, 99, 1.06], [136, 97, 1.02], [164, 92, 0.96], [118, 86, 0.86]]
          : [[68, 95, 1.05], [110, 99, 1.1], [152, 94, 1.05]];
      for (const [x, y, s] of coords) {
        parts.push(drawCaltrop(x, y, s, '#eaf0f8', '#98a5b8', '#3c4554'));
      }
    }
    if (sr) {
      const drawSpire = (x, y, h, w) => `
        <g transform="translate(${x},${y})">
          <polygon points="0,${-h} ${-w},0 ${w},0" fill="#9a876a" stroke="#534634" stroke-width="1.1" stroke-linejoin="round"/>
          <polygon points="0,${-h} ${-w},0 ${-w * 0.15},0" fill="#c9b89b" opacity="0.82"/>
          <polygon points="0,${-h} ${w * 0.25},0 ${w},0" fill="#63543f" opacity="0.72"/>
        </g>`;
      const spires = [
        [24, 94, 30, 9],
        [44, 99, 22, 7.5],
        [62, 101, 16, 6],
        [158, 101, 17, 6],
        [176, 98, 25, 8],
        [196, 93, 33, 9.5],
      ];
      for (const [x, y, h, w] of spires) {
        parts.push(drawSpire(x, y, h, w));
      }
    }
    if (ref || ls || av) {
      const col = av ? 'rgba(142,245,228,0.45)' : ls ? 'rgba(100,216,255,0.45)' : 'rgba(255,183,77,0.45)';
      const stroke = av ? '#8ef5e4' : ls ? '#64d8ff' : '#ffb74d';
      parts.push(`<path d="M18,22 Q110,4 202,22 L202,74 Q110,56 18,74 Z" fill="${col}" fill-opacity="0.22" stroke="${stroke}" stroke-opacity="0.6" stroke-width="1.5"/>`);
    }

    return {
      key,
      html: `<svg viewBox="0 0 220 110" preserveAspectRatio="xMidYMax meet">${parts.join('')}</svg>`,
    };
  }

  _patchHazards2D(el, side) {
    if (!el) return;
    const { key, html } = this._buildHazards2D(side);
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
      return `<span class="bt-cond">${esc(lbl)}${layers}${esc(turns)}</span>`;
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
    const mega = poke.isMega
      ? '<span class="bt-mega-badge">✦ Mega</span>'
      : '';
    const tera = poke.terastallized && poke.teraType
      ? (() => {
          const [tn, tc] = this.dex.typeInfo(poke.teraType);
          return `<span class="bt-tera-badge" style="--tc:${tc}">✦ ${esc(tn)}</span>`;
        })()
      : '';
    const gender = poke.gender === 'M' ? '<em style="color:#8fbcff">♂</em>' : poke.gender === 'F' ? '<em style="color:#ff9fc0">♀</em>' : '';

    return `
      <div class="bt-plate ${isSelf ? 'self' : 'foe'}">
        <div class="bt-plate-top">
          <b>${esc(name)}</b> ${gender}
          <span class="bt-lvl">Nv.${poke.level}</span>
          ${st ? `<span class="bt-st" style="--stc:${st.color}">${esc(st.short)}</span>` : ''}
          ${mega}
          ${tera}
        </div>
        <div class="bt-hp-row">
          <div class="bt-hpb"><i style="width:${poke.hpPercent}%;background:${hpColor(poke.hpPercent)}"></i></div>
          <span class="bt-hptx">${esc(hpText)}</span>
        </div>
        ${boosts ? `<div class="bt-bchips">${boosts}</div>` : ''}
      </div>
    `;
  }

  _buildSprite(poke, isSelf, slot = 0) {
    if (!poke) return '';
    const side = isSelf ? 'back' : 'front';
    const key = `${poke.speciesId}|${side}|${poke.shiny ? 1 : 0}`;
    const urls = this.dex.spriteUrl(poke.species, { side, shiny: poke.shiny });
    const src = this._spriteCache.get(key) || urls.primary || urls.fallback || urls.artFallback;
    const alt = esc(this.dex.speciesName(poke.species));

    return `
      <div class="bt-unit ${isSelf ? 'self' : 'foe'}${poke.fainted ? ' fnt' : ''}" data-side="${poke.side}" data-tip-kind="pokemon" data-tip-side="${poke.side}" data-tip-species="${esc(poke.species)}" data-tip-active="${slot}">
        <div class="bt-pad"></div>
        <div class="bt-sprite-mask">
          <img class="bt-sprite${poke.terastallized ? ' tera-glow' : ''}"
               src="${esc(src)}"
               alt="${alt}"
               data-key="${esc(key)}"
               data-fb1="${esc(urls.fallback)}"
               data-fb2="${esc(urls.artFallback)}"
               style="${poke.terastallized ? `--tc:${this.dex.typeInfo(poke.teraType)[1]}` : ''}">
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
      fieldPills.push(`<span class="bt-fpill" style="--fc:${w.color}">${w.icon} ${esc(w.name)}${esc(formatTurns(state.weather))}</span>`);
    }
    if (state.terrain) {
      const t = TERRAIN_ES[state.terrain.id] || { name: state.terrain.name, icon: '🌿', color: '#65c458' };
      fieldPills.push(`<span class="bt-fpill" style="--fc:${t.color}">${t.icon} ${esc(t.name)}${esc(formatTurns(state.terrain))}</span>`);
    }
    for (const pw of state.pseudoWeather.values()) {
      fieldPills.push(`<span class="bt-fpill" style="--fc:#b18cff">${esc(this.dex.conditionName(pw.id || pw.name))}${esc(formatTurns(pw))}</span>`);
    }

    const weatherCls = state.weather ? `w-${state.weather.id}` : '';
    const terrainCls = state.terrain ? `t-${state.terrain.id}` : '';

    let shell = this.container.querySelector('.bt-stage');
    if (!shell) {
      const meta = getScenario2DMeta(this.scenarioId);
      this.container.innerHTML = `
        <div class="bt-stage bt-stage-2d">
          <div class="bt-hud-bar">
            <div class="bt-team-strip self"><span class="bt-side-nm"></span><div class="bt-balls"></div></div>
            <div class="bt-center-hud"><span class="bt-turn-pill"></span><div class="bt-fields"></div></div>
            <div class="bt-team-strip foe"><div class="bt-balls"></div><span class="bt-side-nm"></span></div>
          </div>
          <div class="bt-arena bt-arena-2d" data-scenario="${esc(this.scenarioId)}">
            <div class="bt-arena-backdrop">${buildBackdropSvg(this.scenarioId)}</div>
            <div class="bt-arena-weather" aria-hidden="true"></div>
            <div class="bt-field-row">
              <div class="bt-battler self" data-slot="0">
                <div class="bt-slot-self-hud" data-slot="0"></div>
                <div class="bt-hazards-2d self" aria-hidden="true"></div>
                <div class="bt-slot-self-sprite" data-slot="0"></div>
              </div>
              <div class="bt-battler self slot-extra" data-slot="1" hidden>
                <div class="bt-slot-self-hud" data-slot="1"></div>
                <div class="bt-slot-self-sprite" data-slot="1"></div>
              </div>
              <div class="bt-battler foe" data-slot="0">
                <div class="bt-slot-foe-hud" data-slot="0"></div>
                <div class="bt-hazards-2d foe" aria-hidden="true"></div>
                <div class="bt-slot-foe-sprite" data-slot="0"></div>
              </div>
              <div class="bt-battler foe slot-extra" data-slot="1" hidden>
                <div class="bt-slot-foe-hud" data-slot="1"></div>
                <div class="bt-slot-foe-sprite" data-slot="1"></div>
              </div>
            </div>
            <div class="bt-fx-layer" aria-hidden="true"></div>
            <div class="bt-scenario-tag" title="Fondo activo">${meta.icon} ${esc(meta.name)}</div>
            <div class="bt-callouts" aria-live="polite"></div>
          </div>
        </div>
      `;
      shell = this.container.querySelector('.bt-stage');
      this.callouts = new CalloutStack(shell.querySelector('.bt-callouts'));
    }

    shell.querySelector('.bt-team-strip.self .bt-side-nm').textContent = mySide.name || 'Tú';
    const selfBallsEl = shell.querySelector('.bt-team-strip.self .bt-balls');
    selfBallsEl.innerHTML = this._buildTeamBalls(mySide);
    this._bindMiniIconFallbacks(selfBallsEl);
    shell.querySelector('.bt-team-strip.foe .bt-side-nm').textContent = foeSide.name || 'Rival';
    const foeBallsEl = shell.querySelector('.bt-team-strip.foe .bt-balls');
    foeBallsEl.innerHTML = this._buildTeamBalls(foeSide);
    this._bindMiniIconFallbacks(foeBallsEl);
    shell.querySelector('.bt-turn-pill').textContent = state.turn > 0 ? `Turno ${state.turn}` : 'Inicio';
    shell.querySelector('.bt-fields').innerHTML = fieldPills.join('');

    const isDoubles = state.gametype === 'doubles';
    const arena = shell.querySelector('.bt-arena');
    arena.className = `bt-arena bt-arena-2d ${isDoubles ? 'is-doubles' : ''} ${weatherCls} ${terrainCls}`.trim();
    arena.dataset.scenario = this.scenarioId;

    this._patchHazards2D(shell.querySelector('.bt-hazards-2d.self'), mySide);
    this._patchHazards2D(shell.querySelector('.bt-hazards-2d.foe'), foeSide);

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
      const hpText = slotEl.querySelector('.bt-hptx');
      const isSelf = slotEl.classList.contains('bt-slot-self-hud');
      if (bar) {
        bar.style.width = `${poke.hpPercent}%`;
        bar.style.background = hpColor(poke.hpPercent);
      }
      if (hpText) {
        hpText.textContent = isSelf && poke.hpExact ? `${poke.hp}/${poke.maxhp}` : `${Math.round(poke.hpPercent)}%`;
      }
      const tmp = document.createElement('div');
      tmp.innerHTML = html;
      const newTop = tmp.querySelector('.bt-plate-top');
      const oldTop = slotEl.querySelector('.bt-plate-top');
      if (newTop && oldTop && newTop.innerHTML !== oldTop.innerHTML) oldTop.innerHTML = newTop.innerHTML;

      const newBoosts = tmp.querySelector('.bt-bchips');
      const oldBoosts = slotEl.querySelector('.bt-bchips');
      const plate = slotEl.querySelector('.bt-plate');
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
    slotEl.innerHTML = html;
  }

  _patchSprite(slotEl, poke, isSelf, slot = 0) {
    const nextKey = poke ? `${poke.speciesId}|${poke.shiny ? 1 : 0}|${poke.terastallized ? 1 : 0}|${poke.isMega ? 1 : 0}` : '';
    if (slotEl.dataset.key === nextKey) {
      const existing = slotEl.querySelector('.bt-unit');
      if (existing && poke) {
        existing.classList.toggle('fnt', Boolean(poke.fainted));
        if (!poke.fainted) existing.classList.remove('anim-fnt');
      }
      return;
    }
    slotEl.dataset.key = nextKey;
    slotEl.innerHTML = this._buildSprite(poke, isSelf, slot);

    const img = slotEl.querySelector('img.bt-sprite');
    if (img) {
      img.addEventListener('error', () => {
        const fb1 = img.dataset.fb1;
        const fb2 = img.dataset.fb2;
        if (fb1 && img.src !== fb1 && img.dataset.step !== '1' && img.dataset.step !== '2') {
          img.dataset.step = '1';
          this._spriteCache.set(img.dataset.key, fb1);
          img.src = fb1;
        } else if (fb2 && img.src !== fb2 && img.dataset.step !== '2') {
          img.dataset.step = '2';
          this._spriteCache.set(img.dataset.key, fb2);
          img.src = fb2;
        } else {
          img.style.opacity = '0.25';
        }
      });
    }
  }

  pushCallout(text, tone = '') {
    this.callouts?.push(text, tone);
  }

  clearCallouts() {
    this.callouts?.clear();
  }

  setCallout(text) {
    if (!text) this.callouts?.clear();
    else this.callouts?.push(text);
  }

  _spawnAttackFx(ev, mySide) {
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
      setTimeout(() => el.remove(), ttl);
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

    if (targetSide === ev.side && targetSlot === (ev.slot || 0)) {
      spawn('bt-fx-aura', `--x:${from.x}px;--y:${from.y}px;--fc:${color};`, 720);
      return;
    }

    const to = centerOf(targetSide, targetSlot);
    if (!to) return;

    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const len = Math.hypot(dx, dy);
    const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
    const cat = String(ev.category || 'Physical').toLowerCase();
    const id = String(ev.moveId || '').toLowerCase();
    const type = String(ev.moveType || 'normal').toLowerCase();
    const full = this.effects2d === 'full';

    // Simple lightweight mode
    if (!full) {
      spawn(
        `bt-fx-proj ${cat === 'status' ? 'status' : cat === 'special' ? 'special' : 'physical'}`,
        `--x1:${from.x}px;--y1:${from.y}px;--dx:${dx}px;--dy:${dy}px;--ang:${ang}deg;--fc:${color};--dur:460ms;`,
        580
      );
      return;
    }

    // Full Showdown-style 2D move VFX
    if (DRAIN_MOVES.has(id)) {
      for (let i = 0; i < 6; i++) {
        setTimeout(() => {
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
        setTimeout(() => {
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
      setTimeout(() => {
        if (fxLayer.isConnected) spawn('bt-fx-impact special', `--x:${to.x}px;--y:${to.y}px;--fc:#ff6a1a;`, 520);
      }, 280);
      return;
    }

    if (type === 'water' && cat !== 'status') {
      spawn('bt-fx-beam', `--x1:${from.x}px;--y1:${from.y}px;--len:${len}px;--ang:${ang}deg;--fc:#4aa8ff;`, 540);
      for (let i = 0; i < 6; i++) {
        setTimeout(() => {
          if (!fxLayer.isConnected) return;
          spawn(
            'bt-fx-orb',
            `--x1:${from.x}px;--y1:${from.y}px;--dx:${dx + (Math.random() - 0.5) * 32}px;--dy:${dy + (Math.random() - 0.5) * 28}px;--fc:#99dcff;--dur:480ms;`,
            540
          );
        }, i * 42);
      }
      setTimeout(() => {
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
        setTimeout(() => {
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
      setTimeout(() => {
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
    setTimeout(() => {
      if (fxLayer.isConnected) {
        spawn(`bt-fx-impact ${isSpecial ? 'special' : 'status'}`, `--x:${to.x}px;--y:${to.y}px;--fc:${color};`, 540);
      }
    }, Math.max(220, travelMs - 110));
  }

  triggerAnimations(events, mySide) {
    for (const ev of events || []) {
      const slot = ev.slot || 0;
      const cls = ev.side === mySide
        ? `.bt-slot-self-sprite[data-slot="${slot}"] .bt-unit`
        : `.bt-slot-foe-sprite[data-slot="${slot}"] .bt-unit`;
      const el = this.container.querySelector(cls);
      if (el) {
        const animCls = ev.kind === 'attack' ? 'anim-atk'
          : ev.kind === 'damage' ? 'anim-hit'
            : ev.kind === 'switch' ? 'anim-in'
              : ev.kind === 'faint' ? 'anim-fnt'
                : ev.kind === 'mega' ? 'anim-mega'
                  : ev.kind === 'tera' ? 'anim-tera' : '';
        if (animCls) {
          el.classList.remove('anim-atk', 'anim-hit', 'anim-in', 'anim-fnt', 'anim-mega', 'anim-tera');
          void el.offsetWidth;
          el.classList.add(animCls);
        }
      }
      if (['attack', 'heal', 'switch', 'boost', 'unboost', 'mega', 'tera'].includes(ev.kind)) {
        this._spawnAttackFx(ev, mySide);
      }
    }
  }

  destroy() {
    this.callouts?.destroy();
    this._spriteCache.clear();
    const fxLayer = this.container.querySelector('.bt-fx-layer');
    if (fxLayer) fxLayer.innerHTML = '';
    this.container.innerHTML = '';
  }
}
