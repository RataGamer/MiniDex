import {
  STATUS_ES,
  STAT_SHORT_ES,
  WEATHER_ES,
  TERRAIN_ES,
} from '../i18n/SpanishDex.js';
import { CalloutStack } from './CalloutStack.js';
import { buildBackdropSvg, getScenario2DMeta } from './backdrops2d.js';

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
    const balls = [];
    for (let i = 0; i < total; i++) {
      const p = side.pokemon[i];
      if (!p) {
        balls.push(`<span class="bt-ball unknown" aria-label="Sin revelar">?</span>`);
      } else {
        const cls = p.fainted ? 'fnt' : p.status ? 'sts' : p.active ? 'act' : 'ok';
        const title = this.dex.speciesName(p.species);
        balls.push(
          `<span class="bt-ball ${cls}" data-tip-kind="pokemon" data-tip-side="${side.id}" data-tip-slot="${i}" title="${esc(title)}">` +
          `<i style="background:${p.fainted ? '#444' : hpColor(p.hpPercent)}"></i></span>`
        );
      }
    }
    return balls.join('');
  }

  _buildConditions(side) {
    const entries = Object.values(side.conditions || {});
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
    const tera = poke.terastallized && poke.teraType
      ? (() => {
          const [tn, tc] = this.dex.typeInfo(poke.teraType);
          return `<span class="bt-tera-badge" style="--tc:${tc}">✦ ${esc(tn)}</span>`;
        })()
      : '';
    const gender = poke.gender === 'M' ? '<em style="color:#8fbcff">♂</em>' : poke.gender === 'F' ? '<em style="color:#ff9fc0">♀</em>' : '';

    return `
      <div class="bt-plate ${isSelf ? 'self' : 'foe'}" data-tip-kind="pokemon" data-tip-side="${poke.side}" data-tip-species="${esc(poke.species)}" data-tip-slot="${poke.slot ?? ''}">
        <div class="bt-plate-top">
          <b>${esc(name)}</b> ${gender}
          <span class="bt-lvl">Nv.${poke.level}</span>
          ${st ? `<span class="bt-st" style="--stc:${st.color}">${esc(st.short)}</span>` : ''}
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

  _buildSprite(poke, isSelf) {
    if (!poke || poke.fainted) return '';
    const side = isSelf ? 'back' : 'front';
    const key = `${poke.speciesId}|${side}|${poke.shiny ? 1 : 0}`;
    const urls = this.dex.spriteUrl(poke.species, { side, shiny: poke.shiny });
    const src = this._spriteCache.get(key) || urls.primary || urls.fallback || urls.artFallback;
    const alt = esc(this.dex.speciesName(poke.species));

    return `
      <div class="bt-unit ${isSelf ? 'self' : 'foe'}${poke.fainted ? ' fnt' : ''}" data-side="${poke.side}" data-tip-kind="pokemon" data-tip-side="${poke.side}" data-tip-species="${esc(poke.species)}" data-tip-slot="${poke.slot ?? ''}">
        <div class="bt-pad"></div>
        <img class="bt-sprite${poke.terastallized ? ' tera-glow' : ''}"
             src="${esc(src)}"
             alt="${alt}"
             data-key="${esc(key)}"
             data-fb1="${esc(urls.fallback)}"
             data-fb2="${esc(urls.artFallback)}"
             style="${poke.terastallized ? `--tc:${this.dex.typeInfo(poke.teraType)[1]}` : ''}">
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
              <div class="bt-battler self">
                <div class="bt-slot-self-hud"></div>
                <div class="bt-slot-self-sprite"></div>
              </div>
              <div class="bt-battler foe">
                <div class="bt-slot-foe-hud"></div>
                <div class="bt-slot-foe-sprite"></div>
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
    shell.querySelector('.bt-team-strip.self .bt-balls').innerHTML = this._buildTeamBalls(mySide);
    shell.querySelector('.bt-team-strip.foe .bt-side-nm').textContent = foeSide.name || 'Rival';
    shell.querySelector('.bt-team-strip.foe .bt-balls').innerHTML = this._buildTeamBalls(foeSide);
    shell.querySelector('.bt-turn-pill').textContent = state.turn > 0 ? `Turno ${state.turn}` : 'Inicio';
    shell.querySelector('.bt-fields').innerHTML = fieldPills.join('');

    const arena = shell.querySelector('.bt-arena');
    arena.className = `bt-arena bt-arena-2d ${weatherCls} ${terrainCls}`.trim();
    arena.dataset.scenario = this.scenarioId;

    this._patchSlot(shell.querySelector('.bt-slot-foe-hud'), this._buildUnitPlate(foeActive, false) + this._buildConditions(foeSide), foeActive);
    this._patchSlot(shell.querySelector('.bt-slot-self-hud'), this._buildUnitPlate(myActive, true) + this._buildConditions(mySide), myActive);
    this._patchSprite(shell.querySelector('.bt-slot-foe-sprite'), foeActive, false);
    this._patchSprite(shell.querySelector('.bt-slot-self-sprite'), myActive, true);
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

  _patchSprite(slotEl, poke, isSelf) {
    const nextKey = poke ? `${poke.speciesId}|${poke.shiny ? 1 : 0}|${poke.fainted ? 1 : 0}|${poke.terastallized ? 1 : 0}` : '';
    if (slotEl.dataset.key === nextKey) return;
    slotEl.dataset.key = nextKey;
    slotEl.innerHTML = this._buildSprite(poke, isSelf);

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
    const centerOf = (side) => {
      const sel = side === mySide ? '.bt-slot-self-sprite .bt-sprite' : '.bt-slot-foe-sprite .bt-sprite';
      const img = this.container.querySelector(sel) || this.container.querySelector(side === mySide ? '.bt-slot-self-sprite' : '.bt-slot-foe-sprite');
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
      const c = centerOf(ev.side);
      if (c) spawn('bt-fx-aura pop', `--x:${c.x}px;--y:${c.y}px;--fc:#ffffff;`, 560);
      return;
    }

    if (ev.kind === 'boost' || ev.kind === 'unboost') {
      const c = centerOf(ev.side);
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
      const c = centerOf(ev.side);
      if (c) spawn('bt-fx-aura heal', `--x:${c.x}px;--y:${c.y}px;--fc:#4fd17a;`, 760);
      return;
    }

    if (ev.kind === 'tera') {
      const c = centerOf(ev.side);
      const col = this.dex.typeInfo(ev.teraType || 'normal')[1];
      if (c) spawn('bt-fx-aura tera', `--x:${c.x}px;--y:${c.y}px;--fc:${col};`, 820);
      return;
    }

    const from = centerOf(ev.side);
    if (!from) return;

    const targetSide = ev.targetSide || (ev.side === mySide ? (mySide === 'p1' ? 'p2' : 'p1') : mySide);
    const color = ev.moveType ? this.dex.typeInfo(ev.moveType)[1] : '#4fd17a';

    if (targetSide === ev.side) {
      spawn('bt-fx-aura', `--x:${from.x}px;--y:${from.y}px;--fc:${color};`, 720);
      return;
    }

    const to = centerOf(targetSide);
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
      const cls = ev.side === mySide ? '.bt-slot-self-sprite .bt-unit' : '.bt-slot-foe-sprite .bt-unit';
      const el = this.container.querySelector(cls);
      if (el) {
        const animCls = ev.kind === 'attack' ? 'anim-atk'
          : ev.kind === 'damage' ? 'anim-hit'
            : ev.kind === 'switch' ? 'anim-in'
              : ev.kind === 'faint' ? 'anim-fnt'
                : ev.kind === 'tera' ? 'anim-tera' : '';
        if (animCls) {
          el.classList.remove('anim-atk', 'anim-hit', 'anim-in', 'anim-fnt', 'anim-tera');
          void el.offsetWidth;
          el.classList.add(animCls);
        }
      }
      if (['attack', 'heal', 'switch', 'boost', 'unboost', 'tera'].includes(ev.kind)) {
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
