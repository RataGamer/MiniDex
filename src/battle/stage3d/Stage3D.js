import * as THREE from 'three';
import {
  STATUS_ES,
  STAT_SHORT_ES,
  WEATHER_ES,
  TERRAIN_ES,
} from '../i18n/SpanishDex.js';
import {
  SELF_POS,
  FOE_POS,
  DOUBLES_SELF_POS,
  DOUBLES_FOE_POS,
  buildScenario,
  getScenarioMeta,
} from './scenarios.js';
import { BattleVFX3D } from './BattleVFX3D.js';
import { CalloutStack } from '../ui/CalloutStack.js';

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

export class Stage3D {
  constructor(container, dex, { scenarioId = 'champions', cameraMotion = true } = {}) {
    this.container = container;
    this.dex = dex;
    this.scenarioId = scenarioId;
    this.cameraMotion = cameraMotion;
    this.mySide = 'p1';
    this.isDoubles = false;
    this._spriteCache = new Map();
    this._disposed = false;
    this._raf = 0;
    this._lastTime = 0;
    this._elapsed = 0;
    this._tmpVec = new THREE.Vector3();
    this._width = 800;
    this._height = 400;
    this._lastState = null;

    this._buildDom();
    this._initThree();
    this.setScenario(scenarioId);

    this._ro = new ResizeObserver(() => this._resize());
    this._ro.observe(this.arenaEl);
    this._resize();

    this._lastTime = performance.now();
    this._loop(this._lastTime);
  }

  _buildDom() {
    this.container.innerHTML = `
      <div class="bt-stage bt-stage-3d">
        <div class="bt-hud-bar">
          <div class="bt-team-strip self"><span class="bt-side-nm"></span><div class="bt-balls"></div></div>
          <div class="bt-center-hud"><span class="bt-turn-pill"></span><div class="bt-fields"></div></div>
          <div class="bt-team-strip foe"><div class="bt-balls"></div><span class="bt-side-nm"></span></div>
        </div>
        <div class="bt-arena bt-arena-3d">
          <canvas class="bt-3d-canvas"></canvas>
          <div class="bt-3d-overlay">
            <div class="bt-3d-actor foe" data-side="foe" data-slot="0">
              <div class="bt-slot-foe-hud" data-slot="0"></div>
              <div class="bt-slot-foe-sprite" data-slot="0"></div>
            </div>
            <div class="bt-3d-actor foe" data-side="foe" data-slot="1" hidden>
              <div class="bt-slot-foe-hud" data-slot="1"></div>
              <div class="bt-slot-foe-sprite" data-slot="1"></div>
            </div>
            <div class="bt-3d-actor self" data-side="self" data-slot="0">
              <div class="bt-slot-self-hud" data-slot="0"></div>
              <div class="bt-slot-self-sprite" data-slot="0"></div>
            </div>
            <div class="bt-3d-actor self" data-side="self" data-slot="1" hidden>
              <div class="bt-slot-self-hud" data-slot="1"></div>
              <div class="bt-slot-self-sprite" data-slot="1"></div>
            </div>
          </div>
          <div class="bt-scenario-tag" title="Escenario activo"></div>
          <div class="bt-callouts" aria-live="polite"></div>
        </div>
      </div>
    `;

    this.shellEl = this.container.querySelector('.bt-stage');
    this.arenaEl = this.container.querySelector('.bt-arena-3d');
    this.canvasEl = this.container.querySelector('.bt-3d-canvas');
    this.foeActorEls = [
      this.container.querySelector('.bt-3d-actor.foe[data-slot="0"]'),
      this.container.querySelector('.bt-3d-actor.foe[data-slot="1"]'),
    ];
    this.selfActorEls = [
      this.container.querySelector('.bt-3d-actor.self[data-slot="0"]'),
      this.container.querySelector('.bt-3d-actor.self[data-slot="1"]'),
    ];
    this.foeActorEl = this.foeActorEls[0];
    this.selfActorEl = this.selfActorEls[0];
    this.scenarioTagEl = this.container.querySelector('.bt-scenario-tag');
    this.callouts = new CalloutStack(this.container.querySelector('.bt-callouts'));
  }

  _initThree() {
    const renderer = new THREE.WebGLRenderer({
      canvas: this.canvasEl,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(42, 16 / 9, 0.1, 120);
    this.cameraBasePos = new THREE.Vector3(-0.3, 4.9, 14.2);
    this.cameraBaseLook = new THREE.Vector3(0, 1.9, -0.2);
    this.camera.position.copy(this.cameraBasePos);
    this.camera.lookAt(this.cameraBaseLook);

    this.vfx = new BattleVFX3D(this.scene, this.dex, this.mySide);
    this.scenarioObj = null;

    this._onContextLost = (e) => {
      e.preventDefault();
      this._disposed = true;
      cancelAnimationFrame(this._raf);
    };
    this.canvasEl.addEventListener('webglcontextlost', this._onContextLost);
  }

  setScenario(scenarioId) {
    this.scenarioId = scenarioId || 'champions';
    if (this.scenarioObj) {
      this.scenarioObj.dispose();
      this.scenarioObj = null;
    }
    this.scenarioObj = buildScenario(this.scene, this.scenarioId);
    const meta = getScenarioMeta(this.scenarioId);
    if (this.scenarioTagEl) {
      this.scenarioTagEl.textContent = `${meta.icon} ${meta.name}`;
    }
  }

  setCameraMotion(enabled) {
    this.cameraMotion = Boolean(enabled);
  }

  _resize() {
    if (this._disposed || !this.arenaEl) return;
    const rect = this.arenaEl.getBoundingClientRect();
    const w = Math.max(240, Math.round(rect.width));
    const h = Math.max(200, Math.round(rect.height));
    if (w === this._width && h === this._height) return;
    this._width = w;
    this._height = h;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _projectActor(actorEl, basePos, side, isSelf, slot = 0) {
    if (!actorEl || actorEl.hidden) return null;
    const off = this.vfx.getUnitOffset(side, slot);
    const wx = basePos.x + off.x;
    const wy = basePos.y + off.y;
    const wz = basePos.z + off.z;

    this._tmpVec.set(wx, wy, wz).project(this.camera);
    const px = (this._tmpVec.x * 0.5 + 0.5) * this._width;
    const py = (-this._tmpVec.y * 0.5 + 0.5) * this._height;

    const dblScale = this.isDoubles ? 0.82 : 1;
    const unitScale = Math.max(0.52, Math.min(1.04, Math.min(this._height / 365, this._width / 760))) * dblScale;
    const isNarrow = this._width < 520;
    const baseSize = (isSelf ? 148 : 126) * unitScale;
    const minSz = (isNarrow ? (isSelf ? 74 : 64) : (isSelf ? 82 : 70)) * dblScale;
    const spriteSize = Math.round(Math.max(minSz, Math.min((isSelf ? 158 : 136) * dblScale, baseSize)));

    actorEl.style.left = `${px.toFixed(1)}px`;
    actorEl.style.top = `${py.toFixed(1)}px`;

    const unitEl = actorEl.querySelector('.bt-unit-3d');
    const isFainted = Boolean(unitEl?.classList.contains('fnt'));
    const isFaintedDone = isFainted && !this.vfx.hasUnitAnim(side, slot);
    if (unitEl) {
      unitEl.style.visibility = isFaintedDone ? 'hidden' : '';
      unitEl.style.pointerEvents = isFainted ? 'none' : '';
    }

    const img = actorEl.querySelector('.bt-sprite');
    if (img) {
      img.style.width = `${spriteSize}px`;
      img.style.height = `${spriteSize}px`;
      const sinkPx = (off.sink || 0) * spriteSize * 0.95;
      img.style.transform = sinkPx > 0.1
        ? `translateY(${sinkPx.toFixed(1)}px) scale(${off.scale.toFixed(3)})`
        : `scale(${off.scale.toFixed(3)})`;
      img.style.opacity = isFaintedDone ? '0' : `${Math.max(0, Math.min(1, off.opacity)).toFixed(3)}`;
      if (off.flash > 0.2) {
        img.style.filter = `brightness(${(1 + off.flash * 1.9).toFixed(2)}) drop-shadow(0 12px 18px rgba(0,0,0,.55))`;
      } else {
        img.style.filter = '';
      }
    }

    // Keep overhead HP plate's BOTTOM edge strictly above the sprite head, clamped inside arena
    const hud = actorEl.querySelector(isSelf ? '.bt-slot-self-hud' : '.bt-slot-foe-hud');
    if (hud) {
      if (!hud.querySelector('.bt-plate')) return null;
      const isHiddenInBall = !isFainted && off.opacity < 0.08;
      hud.style.visibility = isHiddenInBall ? 'hidden' : '';
      if (isHiddenInBall) return null;
      const margin = 8;
      const hudHeight = hud.offsetHeight || 52;
      const hudHalfW = (hud.offsetWidth || 170) / 2;
      const spriteTopDist = spriteSize * 0.94 * Math.max(0.85, Math.min(1.12, off.scale)) + 8;
      // Since hud has bottom: 0; top: auto;, negative translateY moves its bottom edge upward from py
      const maxUpward = Math.max(margin + hudHeight - py, -spriteTopDist);
      const clampX = Math.max(hudHalfW + 8, Math.min(this._width - hudHalfW - 8, px)) - px;
      hud.style.transform = `translate(calc(-50% + ${Math.round(clampX)}px), ${Math.round(maxUpward)}px)`;
      return { hud, px, py, clampX, halfW: hudHalfW, topY: maxUpward };
    }
    return null;
  }

  _loop(now) {
    if (this._disposed) return;
    this._raf = requestAnimationFrame((t) => this._loop(t));
    const dt = Math.min(0.05, Math.max(0.001, (now - this._lastTime) / 1000));
    this._lastTime = now;
    this._elapsed += dt;

    this.scenarioObj?.update(dt, this._elapsed);
    this.vfx.update(dt);

    const shake = this.vfx.getCameraShake();
    const dblZoom = this.isDoubles ? 1.35 : 0;
    const aspectZoom = (this.camera.aspect < 1.35 ? 2.4 : this.camera.aspect < 1.9 ? 0.8 : 0) + dblZoom;
    const swayX = this.cameraMotion ? Math.sin(this._elapsed * 0.35) * 0.38 : 0;
    const swayY = this.cameraMotion ? Math.cos(this._elapsed * 0.26) * 0.16 : 0;

    this.camera.position.set(
      this.cameraBasePos.x + swayX + shake.x,
      this.cameraBasePos.y + swayY + shake.y + aspectZoom * 0.34,
      this.cameraBasePos.z + aspectZoom
    );
    this.camera.lookAt(this.cameraBaseLook.x + shake.x * 0.35, this.cameraBaseLook.y + shake.y * 0.35, this.cameraBaseLook.z);

    this.renderer.render(this.scene, this.camera);

    const foeSide = this.mySide === 'p1' ? 'p2' : 'p1';
    if (this.isDoubles) {
      const positions = [];
      for (let i = 0; i < 2; i++) {
        const sp = this._projectActor(this.selfActorEls[i], DOUBLES_SELF_POS[i], this.mySide, true, i);
        const fp = this._projectActor(this.foeActorEls[i], DOUBLES_FOE_POS[i], foeSide, false, i);
        if (sp) positions.push(sp);
        if (fp) positions.push(fp);
      }
      this._separateHudsList(positions);
    } else {
      const selfPos = this._projectActor(this.selfActorEls[0], SELF_POS, this.mySide, true, 0);
      const foePos = this._projectActor(this.foeActorEls[0], FOE_POS, foeSide, false, 0);
      this._separateHuds(selfPos, foePos);
    }
  }

  _separateHudsList(list) {
    if (list.length < 2) return;
    const minGap = 10;
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < list.length; i++) {
        for (let j = i + 1; j < list.length; j++) {
          const a = list[i];
          const b = list[j];
          const aTop = a.py + a.topY;
          const bTop = b.py + b.topY;
          if (Math.abs(aTop - bTop) > 54) continue;
          const left = a.px + a.clampX <= b.px + b.clampX ? a : b;
          const right = left === a ? b : a;
          const needed = left.halfW + right.halfW + minGap;
          const current = (right.px + right.clampX) - (left.px + left.clampX);
          if (current < needed) {
            const push = (needed - current) / 2;
            left.clampX = Math.max(left.halfW + 6, left.px + left.clampX - push) - left.px;
            right.clampX = Math.min(this._width - right.halfW - 6, right.px + right.clampX + push) - right.px;
          }
        }
      }
    }
    for (const p of list) {
      p.hud.style.transform = `translate(calc(-50% + ${Math.round(p.clampX)}px), ${Math.round(p.topY)}px)`;
    }
  }

  _separateHuds(selfPos, foePos) {
    if (!selfPos || !foePos || !selfPos.hud || !foePos.hud) return;
    const minGap = 14;
    const selfCenter = selfPos.px + selfPos.clampX;
    const foeCenter = foePos.px + foePos.clampX;
    const needed = selfPos.halfW + foePos.halfW + minGap;
    const current = foeCenter - selfCenter;
    if (current < needed) {
      const push = (needed - current) / 2;
      const sx = Math.max(selfPos.halfW + 8, selfCenter - push) - selfPos.px;
      const fx = Math.min(this._width - foePos.halfW - 8, foeCenter + push) - foePos.px;
      selfPos.hud.style.transform = `translate(calc(-50% + ${Math.round(sx)}px), ${Math.round(selfPos.topY)}px)`;
      foePos.hud.style.transform = `translate(calc(-50% + ${Math.round(fx)}px), ${Math.round(foePos.topY)}px)`;
    }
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
    const hpText = isSelf && poke.hpExact ? `${poke.hp}/${poke.maxhp}` : `${Math.round(poke.hpPercent)}%`;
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
      <div class="bt-unit-3d ${isSelf ? 'self' : 'foe'}${poke.fainted ? ' fnt' : ''}" data-side="${poke.side}" data-tip-kind="pokemon" data-tip-side="${poke.side}" data-tip-species="${esc(poke.species)}" data-tip-active="${slot}">
        <img class="bt-sprite${poke.terastallized ? ' tera-glow' : ''}"
             src="${esc(src)}"
             alt="${alt}"
             data-key="${esc(key)}"
             data-fb1="${esc(urls.fallback)}"
             data-fb2="${esc(urls.artFallback)}"
             style="opacity:0;${poke.terastallized ? `--tc:${this.dex.typeInfo(poke.teraType)[1]}` : ''}">
      </div>
    `;
  }

  render(state) {
    this._lastState = state;
    this.mySide = state.mySide;
    this.isDoubles = state.gametype === 'doubles';
    this.vfx.mySide = state.mySide;
    this.vfx.setDoubles(this.isDoubles);
    this.shellEl.classList.toggle('is-doubles', this.isDoubles);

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

    this.shellEl.querySelector('.bt-team-strip.self .bt-side-nm').textContent = mySide.name || 'Tú';
    const selfBallsEl = this.shellEl.querySelector('.bt-team-strip.self .bt-balls');
    selfBallsEl.innerHTML = this._buildTeamBalls(mySide);
    this._bindMiniIconFallbacks(selfBallsEl);
    this.shellEl.querySelector('.bt-team-strip.foe .bt-side-nm').textContent = foeSide.name || 'Rival';
    const foeBallsEl = this.shellEl.querySelector('.bt-team-strip.foe .bt-balls');
    foeBallsEl.innerHTML = this._buildTeamBalls(foeSide);
    this._bindMiniIconFallbacks(foeBallsEl);
    this.shellEl.querySelector('.bt-turn-pill').textContent = state.turn > 0 ? `Turno ${state.turn}` : 'Inicio';
    this.shellEl.querySelector('.bt-fields').innerHTML = fieldPills.join('');

    this.vfx.setEnvironment(state.weather?.id || '', state.terrain?.id || '');
    this.vfx.setSideConditions('p1', state.sides.p1.conditions);
    this.vfx.setSideConditions('p2', state.sides.p2.conditions);

    const foeSideId = this.mySide === 'p1' ? 'p2' : 'p1';
    const activeCount = this.isDoubles ? 2 : 1;
    for (let i = 0; i < 2; i++) {
      const show = i < activeCount;
      if (this.selfActorEls[i]) this.selfActorEls[i].hidden = !show;
      if (this.foeActorEls[i]) this.foeActorEls[i].hidden = !show;
      if (!show) continue;
      const sAct = state.getMyActive(i);
      const fAct = state.getFoeActive(i);
      if (sAct && !sAct.fainted) this.vfx.clearFainted(this.mySide, i);
      if (fAct && !fAct.fainted) this.vfx.clearFainted(foeSideId, i);
      this._patchSlot(this.shellEl.querySelector(`.bt-slot-foe-hud[data-slot="${i}"]`), this._buildUnitPlate(fAct, false) + (i === 0 ? this._buildConditions(foeSide) : ''), fAct);
      this._patchSlot(this.shellEl.querySelector(`.bt-slot-self-hud[data-slot="${i}"]`), this._buildUnitPlate(sAct, true) + (i === 0 ? this._buildConditions(mySide) : ''), sAct);
      this._patchSprite(this.shellEl.querySelector(`.bt-slot-foe-sprite[data-slot="${i}"]`), fAct, false, i);
      this._patchSprite(this.shellEl.querySelector(`.bt-slot-self-sprite[data-slot="${i}"]`), sAct, true, i);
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
      const existing = slotEl.querySelector('.bt-unit-3d');
      if (existing && poke) {
        existing.classList.toggle('fnt', Boolean(poke.fainted));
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

  triggerAnimations(events, mySide) {
    let bigHit = false;
    for (const ev of events || []) {
      if (ev.kind === 'crit' || ev.kind === 'supereffective') bigHit = true;
    }
    for (const ev of events || []) {
      const sl = ev.slot || 0;
      if (ev.kind === 'switch') {
        this.vfx.clearTeraRing(ev.side, sl);
        this.vfx.playSwitch(ev.side, sl);
      } else if (ev.kind === 'attack') {
        this.vfx.playAttack(ev);
      } else if (ev.kind === 'damage') {
        this.vfx.playDamage(ev.side, bigHit ? 1.5 : 1, sl);
      } else if (ev.kind === 'heal') {
        this.vfx.playHeal(ev.side, sl);
      } else if (ev.kind === 'boost' || ev.kind === 'unboost') {
        this.vfx.playBoost(ev.side, ev.kind === 'boost', sl);
      } else if (ev.kind === 'status') {
        this.vfx.playStatus(ev.side, ev.status, sl);
      } else if (ev.kind === 'hazard') {
        this.vfx.playHazard(ev.side);
      } else if (ev.kind === 'mega') {
        this.vfx.playMega(ev.side, sl);
      } else if (ev.kind === 'tera') {
        this.vfx.playTera(ev.side, ev.teraType, sl);
      } else if (ev.kind === 'faint') {
        this.vfx.playFaint(ev.side, sl);
      }
    }
  }

  destroy() {
    this._disposed = true;
    cancelAnimationFrame(this._raf);
    this._ro?.disconnect();
    this.canvasEl?.removeEventListener('webglcontextlost', this._onContextLost);
    this.scenarioObj?.dispose();
    this.vfx?.dispose();
    this.callouts?.destroy();
    this.renderer?.dispose();
    this._spriteCache.clear();
    this.container.innerHTML = '';
  }
}
