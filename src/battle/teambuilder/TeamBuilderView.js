import { Dex, toID } from '@pkmn/sim';
import { CAT_ES, STAT_NAME_ES, TYPE_ES } from '../i18n/SpanishDex.js';
import { bindSpriteFallbacks, resolveChainStart } from '../ui/spriteFallback.js';
import { esc } from '../ui/utils.js';
import {
  getCompatibleMegaStones,
  getMegaTargetForSet,
  isChampionsFormat,
} from '../engine/ChampionsFormat.js';
import {
  CUSTOM_FORMATS,
  STAT_KEYS,
  calculateStat,
  createDefaultSet,
  createEmptyTeam,
  exportShowdownText,
  getAllItemsForFormat,
  getAllNatures,
  getAllSpeciesForFormat,
  getFormatMeta,
  getLearnsetMoves,
  getNatureLabelEs,
  importShowdownText,
  loadTeams,
  makeId,
  normalizeSet,
  saveTeams,
  subscribeTeamsStorage,
  totalEvs,
  validateTeamForFormat,
} from './TeamStorage.js';

function normSearch(str) {
  return String(str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const TERA_TYPES = Object.keys(TYPE_ES);
const DEFENSIVE_TYPES = TERA_TYPES.filter((t) => t !== 'stellar');

export class TeamBuilderView {
  constructor(container, dex, bridge, { onBack, onPlayBot, onTeamsChanged, initialTeamId = null } = {}) {
    this.container = container;
    this.dex = dex;
    this.bridge = bridge || window.__MINIDEX__;
    this.onBack = onBack || (() => {});
    this.onPlayBot = onPlayBot || (() => {});
    this.onTeamsChanged = onTeamsChanged || (() => {});
    this._spriteCache = new Map();

    this.teams = loadTeams();
    if (!this.teams.length) {
      this.teams = [createEmptyTeam('gen9ou', 'Mi primer equipo')];
      saveTeams(this.teams);
    }

    this.activeTeamId = (initialTeamId && this.teams.some((t) => t.id === initialTeamId))
      ? initialTeamId
      : this.teams[0].id;
    this.activeSlot = 0;
    this.showValidationDetails = false;
    this._learnset = [];
    this._learnsetKey = '';
    this._copyFeedback = '';
    this._copyTimer = null;
    this._modalMode = null;
    this._modalError = '';
    this._ioDraft = '';
    this._valCache = new Map();
    this._pendingAddFocus = false;
    this._dragSlot = null;
    this._destroyed = false;

    this._onDocClick = (e) => {
      if (!e.target.closest('.bt-tb-ac')) {
        this.container.querySelectorAll('.bt-tb-ac-list').forEach((el) => { el.hidden = true; });
      }
    };
    this._onDocKeyDown = (e) => {
      if (e.key === 'Escape' && this._modalMode === 'io') {
        e.preventDefault();
        this._modalMode = null;
        this._modalError = '';
        this._ioDraft = '';
        this._render();
        this.container.querySelector('#bt-tb-io')?.focus();
      }
    };
    document.addEventListener('click', this._onDocClick);
    document.addEventListener('keydown', this._onDocKeyDown);
    this._unsubStorage = subscribeTeamsStorage((updated) => {
      if (this._destroyed || !Array.isArray(updated) || !updated.length) return;
      this.teams = updated;
      if (!this.teams.some((t) => t.id === this.activeTeamId)) {
        this.activeTeamId = this.teams[0].id;
        this.activeSlot = 0;
      }
      this._render();
    });

    this._render();
    if (!this.dex.ready) {
      this._unsubDex = this.dex.onReady(() => {
        if (this._destroyed) return;
        const typing = document.activeElement;
        if (typing?.matches?.('input, textarea, select') && this.container.contains(typing)) {
          typing.addEventListener('blur', () => setTimeout(() => {
            if (!this._destroyed) this._render();
          }, 250), { once: true });
        } else {
          this._render();
        }
      });
    }
  }

  _activeTeam() {
    let t = this.teams.find((x) => x.id === this.activeTeamId);
    if (!t) {
      t = this.teams[0];
      this.activeTeamId = t?.id || '';
    }
    return t;
  }

  _persist() {
    const team = this._activeTeam();
    if (team) {
      team.updatedAt = Date.now();
      team._ver = (team._ver || 0) + 1;
    }
    const res = saveTeams(this.teams);
    if (res && res.ok === false && !this._saveWarned) {
      this._saveWarned = true;
      alert(res.error || 'No se pudieron guardar los equipos.');
    } else if (res?.ok) {
      this._saveWarned = false;
    }
    this.onTeamsChanged(this.teams);
  }

  _ensureLearnset(team, set) {
    if (!team || !set) return;
    const key = `${toID(set.species)}|${team.formatId}`;
    if (this._learnsetKey === key) return;
    this._learnsetKey = key;
    this._learnset = [];
    void getLearnsetMoves(set.species, team.formatId).then((moves) => {
      if (this._destroyed || this._learnsetKey !== key) return;
      this._learnset = moves;
      const active = document.activeElement;
      if (active && this.container.contains(active) && active.matches?.('[data-move-in]')) {
        active.dispatchEvent(new Event('input'));
      }
    });
  }

  _spriteHtml(speciesName, shiny = false, cls = '') {
    const key = `tb|${speciesName}|${shiny ? 1 : 0}`;
    const chain = this.dex.staticSpriteChain(speciesName, { shiny });
    const { src, rest } = resolveChainStart(chain, key, this._spriteCache);
    return `<img class="${cls}" src="${esc(src)}" data-skey="${esc(key)}" data-sfb="${esc(rest)}" alt="${esc(this.dex.speciesName(speciesName))}" loading="lazy">`;
  }

  _bindSpriteFallbacks(root) {
    bindSpriteFallbacks(root, this._spriteCache);
  }

  _computeDefensiveSynergy(team) {
    const sets = team?.sets || [];
    const rows = DEFENSIVE_TYPES.map((typeKey) => {
      const atkType = Dex.types.get(typeKey).name || typeKey;
      let weak = 0;
      let resist = 0;
      let immune = 0;
      for (const s of sets) {
        const sp = Dex.species.get(s.species);
        const defTypes = sp?.exists && sp.types?.length ? sp.types : ['Normal'];
        let mult = this.dex.effectiveness(atkType, defTypes);
        const ab = toID(s.ability || '');
        if (atkType === 'Ground' && (ab === 'levitate' || ab === 'eartheater' || toID(s.item || '') === 'airballoon')) mult = 0;
        else if (atkType === 'Fire' && (ab === 'flashfire' || ab === 'wellbakedbody')) mult = 0;
        else if (atkType === 'Water' && (ab === 'waterabsorb' || ab === 'stormdrain' || ab === 'dryskin')) mult = 0;
        else if (atkType === 'Electric' && (ab === 'voltabsorb' || ab === 'lightningrod' || ab === 'motordrive')) mult = 0;
        else if (atkType === 'Grass' && ab === 'sapsipper') mult = 0;
        else if (ab === 'wonderguard' && mult <= 1) mult = 0;
        if (mult > 0) {
          if (ab === 'thickfat' && (atkType === 'Fire' || atkType === 'Ice')) mult *= 0.5;
          if ((ab === 'heatproof' || ab === 'waterbubble') && atkType === 'Fire') mult *= 0.5;
          if (ab === 'purifyingsalt' && atkType === 'Ghost') mult *= 0.5;
          if (ab === 'dryskin' && atkType === 'Fire') mult *= 1.25;
        }
        if (mult === 0) immune += 1;
        else if (mult >= 2) weak += 1;
        else if (mult < 1) resist += 1;
      }
      const [label, color] = this.dex.typeInfo(typeKey);
      return { typeKey, label, color, weak, resist, immune };
    });
    const alerts = rows
      .filter((r) => sets.length >= 2 && r.weak >= 3)
      .sort((a, b) => (b.weak - (b.resist + b.immune)) - (a.weak - (a.resist + a.immune)))
      .map((r) => ({
        ...r,
        critical: (r.resist + r.immune) <= 1,
      }));
    return { rows, alerts };
  }

  _renderSynergyHtml(synergy, count) {
    if (!count) return '';
    const alertsHtml = synergy.alerts.length
      ? `<div class="bt-tb-syn-alerts">${synergy.alerts.map((a) => (
        `<span class="bt-tb-syn-alert${a.critical ? ' crit' : ''}">⚠ ${a.weak} débiles a <b>${esc(a.label)}</b>${a.resist + a.immune === 0 ? ' · sin resistencias' : ` · ${a.resist + a.immune} cubren`}</span>`
      )).join('')}</div>`
      : `<div class="bt-tb-syn-alerts"><span class="bt-tb-syn-alert ok">✓ Cobertura equilibrada (sin 3+ debilidades al mismo tipo)</span></div>`;
    const weaks = synergy.rows.filter((r) => r.weak > 0).sort((a, b) => b.weak - a.weak || a.resist + a.immune - (b.resist + b.immune));
    const resists = synergy.rows.filter((r) => r.resist + r.immune > 0).sort((a, b) => (b.resist + b.immune) - (a.resist + a.immune) || b.immune - a.immune);
    const weakPills = weaks.length
      ? weaks.map((r) => {
        const cls = r.weak >= 3 && (r.resist + r.immune) <= 1 ? ' crit' : r.weak >= 3 ? ' warn' : '';
        return `<span class="bt-tb-syn-pill weak${cls}" style="--tc:${r.color}" title="${esc(r.label)}: ${r.weak} débiles · ${r.resist} resistencias · ${r.immune} inmunidades"><i style="background:${r.color}"></i><span>${esc(r.label)}</span><b>${r.weak}</b></span>`;
      }).join('')
      : '<span class="mu">Ninguna</span>';
    const resistPills = resists.length
      ? resists.map((r) => {
        const cov = r.resist + r.immune;
        return `<span class="bt-tb-syn-pill resist${r.immune ? ' has-imm' : ''}" style="--tc:${r.color}" title="${esc(r.label)}: ${r.resist} resistencias · ${r.immune} inmunidades"><i style="background:${r.color}"></i><span>${esc(r.label)}</span><b>${cov}${r.immune ? '★' : ''}</b></span>`;
      }).join('')
      : '<span class="mu">Ninguna</span>';
    return `
      <div class="bt-tb-synergy cr">
        <div class="bt-tb-syn-hd">
          <span class="eyb">Sinergia defensiva</span>
          <small class="mu">${count}/6 Pokémon · ★ incluye inmunidad</small>
        </div>
        ${alertsHtml}
        <div class="bt-tb-syn-cols">
          <div class="bt-tb-syn-col">
            <span class="bt-tb-syn-lbl">Debilidades</span>
            <div class="bt-tb-syn-pills">${weakPills}</div>
          </div>
          <div class="bt-tb-syn-col">
            <span class="bt-tb-syn-lbl">Resistencias e inmunidades</span>
            <div class="bt-tb-syn-pills">${resistPills}</div>
          </div>
        </div>
      </div>
    `;
  }

  _getValidation(t) {
    const key = `${t.id}|${t.formatId}|${t.updatedAt || 0}|${t._ver || 0}|${t.sets.length}`;
    let v = this._valCache.get(key);
    if (!v) {
      v = validateTeamForFormat(t.sets, t.formatId);
      if (this._valCache.size > 60) this._valCache.clear();
      this._valCache.set(key, v);
    }
    return v;
  }

  _render() {
    const team = this._activeTeam();
    if (!team) return;
    if (this.activeSlot >= team.sets.length) {
      this.activeSlot = Math.max(0, team.sets.length - 1);
    }
    const activeSet = team.sets[this.activeSlot] || null;
    if (activeSet) this._ensureLearnset(team, activeSet);

    const validation = this._getValidation(team);

    const sidebarItems = this.teams.map((t) => {
      const v = this._getValidation(t);
      const isOn = t.id === team.id;
      const fmt = getFormatMeta(t.formatId);
      const miniSprites = t.sets.slice(0, 6).map((s) => this._spriteHtml(s.species, s.shiny, 'bt-tb-mini')).join('');
      return `
        <div class="bt-tb-tcard${isOn ? ' on' : ''}" data-team-id="${esc(t.id)}" tabindex="0" role="button">
          <div class="bt-tb-tcard-top">
            <b>${esc(t.name)}</b>
            <span class="bt-tb-vbadge ${v.valid ? 'ok' : 'warn'}">${v.valid ? '✓' : `⚠ ${v.errors.length}`}</span>
          </div>
          <div class="bt-tb-tcard-meta">
            <span>${esc(fmt.name)}</span>
            <span>${t.sets.length}/6</span>
          </div>
          <div class="bt-tb-mini-row">
            ${miniSprites || '<small class="mu">Equipo vacío</small>'}
          </div>
          <div class="bt-tb-tcard-acts">
            <button type="button" class="bt-tb-icon-btn" data-dup-team="${esc(t.id)}" title="Duplicar equipo">Duplicar</button>
            <button type="button" class="bt-tb-icon-btn danger" data-del-team="${esc(t.id)}" title="Eliminar equipo">Eliminar</button>
          </div>
        </div>
      `;
    }).join('');

    const slotCards = [];
    for (let i = 0; i < 6; i++) {
      const s = team.sets[i];
      if (s) {
        const sp = Dex.species.get(s.species);
        const typeDots = (sp.types || []).map((t) => {
          const [, tc] = this.dex.typeInfo(t);
          return `<i style="background:${tc}" title="${esc(this.dex.typeName(t))}"></i>`;
        }).join('');
        const isSel = i === this.activeSlot;
        slotCards.push(`
          <div class="bt-tb-slot${isSel ? ' on' : ''}" data-slot="${i}" draggable="true" tabindex="0" role="button">
            <div class="bt-tb-slot-acts">
              <button type="button" data-mv-slot="${i}" data-dir="-1" title="Mover izquierda" ${i === 0 ? 'disabled' : ''}>←</button>
              <button type="button" data-mv-slot="${i}" data-dir="1" title="Mover derecha" ${i === team.sets.length - 1 ? 'disabled' : ''}>→</button>
              <button type="button" class="danger" data-rm-slot="${i}" title="Quitar Pokémon">×</button>
            </div>
            ${this._spriteHtml(s.species, s.shiny, 'bt-tb-slot-img')}
            <b>${esc(s.name || this.dex.speciesName(s.species))}</b>
            <small>${s.item ? esc(this.dex.itemName(s.item)) : 'Sin objeto'}</small>
            <div class="bt-tb-slot-types">${typeDots}</div>
          </div>
        `);
      } else {
        slotCards.push(`
          <button type="button" class="bt-tb-slot empty" data-add-slot="1">
            <span>+</span>
            <small>Añadir Pokémon</small>
          </button>
        `);
      }
    }

    const fmtOpts = CUSTOM_FORMATS.map((f) => (
      `<option value="${f.id}" ${team.formatId === f.id ? 'selected' : ''}>${esc(f.name)}</option>`
    )).join('');

    const valDetailsHtml = this.showValidationDetails && !validation.valid
      ? `<ul class="bt-tb-val-list">${validation.errors.map((e) => `<li>${esc(e)}</li>`).join('')}</ul>`
      : '';
    const synergy = this._computeDefensiveSynergy(team);
    const synergyHtml = this._renderSynergyHtml(synergy, team.sets.length);

    this.container.innerHTML = `
      <div class="bt-tb-bar">
        <div class="bt-title-grp">
          <button type="button" class="btn bt-btn-ghost bt-back-btn" id="bt-tb-back">← Inicio</button>
          <h1>Mis Equipos</h1>
          <span class="bt-badge">${this.teams.length} ${this.teams.length === 1 ? 'equipo guardado' : 'equipos guardados'}</span>
        </div>
        <div class="bt-actions">
          <button type="button" class="btn bt-btn-ghost" id="bt-tb-import-top">Importar Showdown</button>
          <button type="button" class="btn on" id="bt-tb-new-team">+ Nuevo equipo</button>
        </div>
      </div>

      <div class="bt-tb-layout">
        <aside class="bt-tb-sidebar cr" aria-label="Equipos guardados">
          <div class="bt-tb-side-hd">
            <span class="eyb">Tus equipos</span>
          </div>
          <div class="bt-tb-tlist">${sidebarItems}</div>
        </aside>

        <section class="bt-tb-main">
          <div class="bt-tb-head cr">
            <div class="bt-tb-head-fields">
              <input type="text" class="bt-online-input bt-tb-name-in" id="bt-tb-name" value="${esc(team.name)}" maxlength="32" placeholder="Nombre del equipo" aria-label="Nombre del equipo">
              <select class="bt-online-input bt-tb-fmt-sel" id="bt-tb-fmt" aria-label="Formato">${fmtOpts}</select>
              <button type="button" class="bt-tb-val-pill ${validation.valid ? 'ok' : 'warn'}" id="bt-tb-val-btn">
                ${validation.valid ? '✓ Válido' : `⚠ ${validation.errors.length} ${validation.errors.length === 1 ? 'aviso' : 'avisos'}`}
              </button>
            </div>
            <div class="bt-tb-head-acts">
              <button type="button" class="btn bt-btn-ghost" id="bt-tb-io">Importar / Exportar</button>
              <button type="button" class="btn on" id="bt-tb-play" ${validation.valid ? '' : 'disabled'}>Probar contra Bot</button>
            </div>
            ${valDetailsHtml}
          </div>

          <div class="bt-tb-slots">${slotCards.join('')}</div>

          ${activeSet ? this._renderEditorHtml(team, activeSet) : this._renderEmptyEditorHtml()}

          ${synergyHtml}
        </section>
      </div>

      ${this._modalMode === 'io' ? this._renderIoModalHtml(team) : ''}
    `;

    this._bindSpriteFallbacks(this.container);
    this._bindEvents(team, activeSet);
  }

  _renderEmptyEditorHtml() {
    return `
      <div class="bt-tb-editor empty cr">
        <div class="bt-tb-empty-box">
          <h2>Añade tu primer Pokémon</h2>
          <p class="mu">Busca cualquier especie en español o inglés, o pega un equipo en formato de texto de Pokémon Showdown.</p>
          <div class="bt-code-actions">
            <button type="button" class="btn on" id="bt-tb-empty-add">+ Añadir Pokémon</button>
            <button type="button" class="btn bt-btn-ghost" id="bt-tb-empty-io">Pegar de Showdown</button>
          </div>
        </div>
      </div>
    `;
  }

  _renderEditorHtml(team, set) {
    const sp = Dex.species.get(set.species);
    const [priName, priColor] = this.dex.typeInfo(sp.types?.[0] || 'Normal');
    void priName;
    const typeBadges = (sp.types || []).map((t) => {
      const [tn, tc] = this.dex.typeInfo(t);
      return `<span class="tp" style="--tc:${tc}">${esc(tn)}</span>`;
    }).join('');

    const abEntries = [];
    for (const slot of ['0', '1', 'H', 'S']) {
      const abName = sp.abilities?.[slot];
      if (!abName) continue;
      if (abEntries.some((x) => toID(x.name) === toID(abName))) continue;
      abEntries.push({ name: abName, slot });
    }
    const abOpts = abEntries.map((a) => {
      const es = this.dex.abilityName(a.name);
      const tag = a.slot === 'H' ? ' (Oculta)' : a.slot === 'S' ? ' (Especial)' : '';
      return `<option value="${esc(a.name)}" ${toID(set.ability) === toID(a.name) ? 'selected' : ''}>${esc(es)}${tag}</option>`;
    }).join('');

    const teraOpts = TERA_TYPES.map((t) => {
      const cap = t.charAt(0).toUpperCase() + t.slice(1);
      const [tn] = this.dex.typeInfo(t);
      return `<option value="${cap}" ${toID(set.teraType) === t ? 'selected' : ''}>${esc(tn)}</option>`;
    }).join('');

    const natureOpts = getAllNatures().map((n) => (
      `<option value="${esc(n.name)}" ${set.nature === n.name ? 'selected' : ''}>${esc(getNatureLabelEs(n.name))}</option>`
    )).join('');

    const evSum = totalEvs(set.evs);
    const evRem = Math.max(0, 510 - evSum);
    const natureObj = Dex.natures.get(set.nature || 'Hardy');

    const statRows = STAT_KEYS.map((k) => {
      const base = sp.baseStats?.[k] || 1;
      const ev = set.evs?.[k] || 0;
      const iv = set.ivs?.[k] ?? 31;
      const finalVal = calculateStat(k, base, iv, ev, set.level, set.nature, sp.id);
      const pct = Math.min(100, Math.round((finalVal / (k === 'hp' ? 520 : 480)) * 100));
      const mod = natureObj.plus === k ? 'up' : natureObj.minus === k ? 'dn' : '';
      const modSym = mod === 'up' ? ' +' : mod === 'dn' ? ' −' : '';
      return `
        <div class="bt-tb-stat-row" data-stat="${k}">
          <span class="bt-tb-stat-lbl ${mod}">${esc(STAT_NAME_ES[k])}${modSym}</span>
          <span class="bt-tb-stat-base">${base}</span>
          <input type="range" class="bt-tb-ev-range" data-ev-range="${k}" min="0" max="252" step="4" value="${ev}" aria-label="EV ${esc(STAT_NAME_ES[k])}">
          <input type="number" class="bt-tb-num" data-ev-num="${k}" min="0" max="252" value="${ev}" aria-label="EV número ${esc(STAT_NAME_ES[k])}">
          <input type="number" class="bt-tb-num iv" data-iv-num="${k}" min="0" max="31" value="${iv}" aria-label="IV ${esc(STAT_NAME_ES[k])}">
          <b class="bt-tb-stat-val" data-stat-val="${k}">${finalVal}</b>
          <div class="bt-stbar bt-tb-stat-bar"><i data-stat-bar="${k}" style="width:${pct}%"></i></div>
        </div>
      `;
    }).join('');

    const moveSlots = [0, 1, 2, 3].map((idx) => {
      const mName = set.moves?.[idx] || '';
      const mv = mName ? Dex.moves.get(mName) : null;
      const esVal = mName ? this.dex.moveName(mName) : '';
      const [, mc] = mv?.exists ? this.dex.typeInfo(mv.type) : ['', '#666'];
      return `
        <div class="bt-tb-ac bt-tb-move-ac" data-move-wrap="${idx}">
          <div class="bt-tb-in-wrap" style="--mc:${mv?.exists ? mc : 'rgba(255,255,255,.15)'}">
            <span class="bt-tb-dot"></span>
            <input type="text"
                   class="bt-online-input bt-tb-move-in"
                   data-move-in="${idx}"
                   value="${esc(esVal)}"
                   placeholder="Movimiento ${idx + 1}…"
                   autocomplete="off"
                   spellcheck="false"
                   ${mv?.exists ? `data-tip-kind="move" data-tip-id="${esc(mv.id)}"` : ''}>
            ${mName ? `<button type="button" class="bt-tb-clear" data-clr-move="${idx}" aria-label="Quitar movimiento">×</button>` : ''}
          </div>
          <div class="bt-tb-ac-list" data-move-list="${idx}" hidden></div>
        </div>
      `;
    }).join('');

    const itemObj = set.item ? Dex.items.get(set.item) : null;
    const itemEs = set.item ? this.dex.itemName(set.item) : '';
    const abilityId = set.ability ? toID(set.ability) : '';
    const isChamp = isChampionsFormat(team.formatId);
    const megaTarget = set.item ? getMegaTargetForSet(set.species, set.item) : null;
    const megaCardHtml = megaTarget ? (() => {
      const mTypes = (megaTarget.types || []).map((t) => {
        const [tn, tc] = this.dex.typeInfo(t);
        return `<span class="tp" style="--tc:${tc}">${esc(tn)}</span>`;
      }).join('');
      const mAb = megaTarget.abilities?.[0] ? this.dex.abilityName(megaTarget.abilities[0]) : '—';
      const mBst = STAT_KEYS.reduce((sum, k) => sum + (megaTarget.baseStats?.[k] || 0), 0);
      return `
        <div class="bt-tb-mega-card">
          ${this._spriteHtml(megaTarget.name, set.shiny, 'bt-tb-mega-img')}
          <div class="bt-tb-mega-info">
            <b>✦ ${esc(this.dex.speciesName(megaTarget.name))}</b>
            <div class="bt-tb-mega-types">${mTypes}</div>
            <small>${esc(mAb)} · BST ${mBst}</small>
          </div>
        </div>
      `;
    })() : '';

    return `
      <div class="bt-tb-editor cr" style="--tb-tc:${priColor}">
        <div class="bt-tb-col-id">
          <div class="bt-tb-preview">
            ${this._spriteHtml(set.species, set.shiny, 'bt-tb-big-sprite')}
            <div class="bt-tb-types">${typeBadges}</div>
          </div>
          ${megaCardHtml}

          <div class="bt-tb-field">
            <label class="eyb" for="bt-tb-species">Pokémon</label>
            <div class="bt-tb-ac">
              <input type="text" class="bt-online-input" id="bt-tb-species" value="${esc(this.dex.speciesName(set.species))}" placeholder="Buscar Pokémon…" autocomplete="off" spellcheck="false">
              <div class="bt-tb-ac-list" id="bt-tb-species-list" hidden></div>
            </div>
          </div>

          <div class="bt-tb-row2">
            <div class="bt-tb-field">
              <label class="eyb" for="bt-tb-nick">Mote</label>
              <input type="text" class="bt-online-input" id="bt-tb-nick" value="${esc(set.name)}" maxlength="18" placeholder="Opcional">
            </div>
            ${isChamp ? `
              <div class="bt-tb-field">
                <span class="eyb">Mecánica</span>
                <div class="bt-tb-champ-note">✦ Megaevolución · Nv. 50</div>
              </div>
            ` : `
              <div class="bt-tb-field">
                <label class="eyb" for="bt-tb-tera">Teratipo</label>
                <select class="bt-online-input" id="bt-tb-tera">${teraOpts}</select>
              </div>
            `}
          </div>

          <div class="bt-tb-row3">
            <div class="bt-tb-field">
              <label class="eyb" for="bt-tb-lvl">Nivel</label>
              <input type="number" class="bt-online-input" id="bt-tb-lvl" min="1" max="100" value="${isChamp ? 50 : set.level}" ${isChamp ? 'disabled title="Fijo a nivel 50 en formato Champions"' : ''}>
            </div>
            <div class="bt-tb-field">
              <label class="eyb" for="bt-tb-gender">Género</label>
              <select class="bt-online-input" id="bt-tb-gender">
                <option value="" ${!set.gender ? 'selected' : ''}>Auto</option>
                <option value="M" ${set.gender === 'M' ? 'selected' : ''}>♂</option>
                <option value="F" ${set.gender === 'F' ? 'selected' : ''}>♀</option>
              </select>
            </div>
            <div class="bt-tb-field">
              <label class="eyb" for="bt-tb-shiny">Shiny</label>
              <button type="button" id="bt-tb-shiny" class="bt-tb-toggle${set.shiny ? ' on' : ''}">✨ ${set.shiny ? 'Sí' : 'No'}</button>
            </div>
          </div>
        </div>

        <div class="bt-tb-col-mid">
          <div class="bt-tb-field">
            <label class="eyb" for="bt-tb-ability">Habilidad</label>
            <select class="bt-online-input" id="bt-tb-ability" ${abilityId ? `data-tip-kind="ability" data-tip-id="${esc(abilityId)}"` : ''}>${abOpts}</select>
          </div>

          <div class="bt-tb-field">
            <label class="eyb" for="bt-tb-item">Objeto</label>
            <div class="bt-tb-ac">
              <div class="bt-tb-in-wrap plain">
                <input type="text"
                       class="bt-online-input"
                       id="bt-tb-item"
                       value="${esc(itemEs)}"
                       placeholder="Sin objeto (busca en ES/EN)…"
                       autocomplete="off"
                       spellcheck="false"
                       ${itemObj?.exists ? `data-tip-kind="item" data-tip-id="${esc(itemObj.id)}"` : ''}>
                ${set.item ? '<button type="button" class="bt-tb-clear" id="bt-tb-clr-item" aria-label="Quitar objeto">×</button>' : ''}
              </div>
              <div class="bt-tb-ac-list" id="bt-tb-item-list" hidden></div>
            </div>
          </div>

          <div class="bt-tb-field">
            <span class="eyb">Movimientos</span>
            <div class="bt-tb-moves">${moveSlots}</div>
          </div>
        </div>

        <div class="bt-tb-col-stats">
          <div class="bt-tb-field">
            <label class="eyb" for="bt-tb-nature">Naturaleza</label>
            <select class="bt-online-input" id="bt-tb-nature">${natureOpts}</select>
          </div>

          <div class="bt-tb-ev-hd">
            <span class="bt-tb-ev-pill${evRem === 0 ? ' full' : ''}" id="bt-tb-ev-rem">EVs restantes: ${evRem} / 510</span>
            <button type="button" class="bt-tb-icon-btn" id="bt-tb-ev-reset">0 EVs</button>
          </div>

          <div class="bt-tb-presets" aria-label="Atajos de EVs e IVs">
            <button type="button" class="bt-tb-preset-btn" data-ev-preset="atq-vel">Atq + Vel</button>
            <button type="button" class="bt-tb-preset-btn" data-ev-preset="ate-vel">AtE + Vel</button>
            <button type="button" class="bt-tb-preset-btn" data-ev-preset="ps-atq">PS + Atq</button>
            <button type="button" class="bt-tb-preset-btn" data-ev-preset="ps-ate">PS + AtE</button>
            <button type="button" class="bt-tb-preset-btn" data-ev-preset="ps-def">PS + Def</button>
            <button type="button" class="bt-tb-preset-btn" data-ev-preset="ps-dfe">PS + DfE</button>
            <span class="bt-tb-preset-sep" aria-hidden="true"></span>
            <button type="button" class="bt-tb-preset-btn iv" data-iv-preset="0atk">0 IV Atq</button>
            <button type="button" class="bt-tb-preset-btn iv" data-iv-preset="0spe">0 IV Vel</button>
            <button type="button" class="bt-tb-preset-btn iv" data-iv-preset="all31">31 IVs</button>
          </div>

          <div class="bt-tb-stat-head">
            <span>Stat</span>
            <span>Base</span>
            <span>EV slider</span>
            <span>EV</span>
            <span>IV</span>
            <span>Total</span>
            <span></span>
          </div>
          <div class="bt-tb-stats">${statRows}</div>
        </div>
      </div>
    `;
  }

  _renderIoModalHtml(team) {
    const val = this._ioDraft !== '' ? this._ioDraft : exportShowdownText(team.sets);
    return `
      <div class="bt-settings-backdrop" id="bt-tb-io-modal">
        <div class="bt-settings-card cr bt-tb-io-card" role="dialog" aria-modal="true" aria-labelledby="bt-tb-io-title">
          <div class="bt-settings-hd">
            <h2 id="bt-tb-io-title">Importar / Exportar (Showdown)</h2>
            <button type="button" class="bt-settings-close" id="bt-tb-io-close" aria-label="Cerrar">×</button>
          </div>
          <div class="bt-settings-body">
            <p class="mu bt-tb-io-desc">Pega un equipo en formato de texto de Pokémon Showdown o copia el actual para compartirlo.</p>
            ${this._modalError ? `<div class="bt-online-err" role="alert">${esc(this._modalError)}</div>` : ''}
            <textarea class="bt-online-input bt-tb-textarea" id="bt-tb-io-text" rows="13" spellcheck="false" placeholder="Garchomp @ Rocky Helmet&#10;Ability: Rough Skin&#10;...">${esc(val)}</textarea>
            <div class="bt-code-actions">
              <button type="button" class="btn bt-btn-ghost" id="bt-tb-io-copy">Copiar texto</button>
              <button type="button" class="btn" id="bt-tb-io-replace">Reemplazar equipo actual</button>
              <button type="button" class="btn on" id="bt-tb-io-new">Guardar como nuevo</button>
            </div>
            ${this._copyFeedback ? `<div class="bt-copy-ok">${esc(this._copyFeedback)}</div>` : ''}
          </div>
        </div>
      </div>
    `;
  }

  _attachAutocomplete(input, listEl, searchFn, renderItem, onPick) {
    if (!input || !listEl) return;
    let items = [];
    let activeIdx = 0;

    if (!listEl.id) listEl.id = `bt-tb-ac-${Math.random().toString(36).slice(2, 8)}`;
    input.setAttribute('role', 'combobox');
    input.setAttribute('aria-autocomplete', 'list');
    input.setAttribute('aria-controls', listEl.id);
    input.setAttribute('aria-expanded', 'false');
    listEl.setAttribute('role', 'listbox');

    const close = () => {
      listEl.hidden = true;
      input.setAttribute('aria-expanded', 'false');
    };

    const pickItem = (idx) => {
      const chosen = items[idx];
      if (chosen) {
        close();
        onPick(chosen);
      }
    };

    const draw = () => {
      if (!items.length) {
        listEl.innerHTML = '<div class="bt-tb-ac-empty" role="status">Sin resultados</div>';
        listEl.hidden = false;
        input.setAttribute('aria-expanded', 'true');
        return;
      }
      listEl.innerHTML = items.map((it, i) => (
        `<button type="button" role="option" aria-selected="${i === activeIdx}" class="bt-tb-ac-item${i === activeIdx ? ' on' : ''}" data-ac-idx="${i}">${renderItem(it)}</button>`
      )).join('');
      listEl.hidden = false;
      input.setAttribute('aria-expanded', 'true');
      this._bindSpriteFallbacks(listEl);
      listEl.querySelectorAll('[data-ac-idx]').forEach((btn) => {
        let picked = false;
        btn.addEventListener('mousedown', (e) => {
          e.preventDefault();
          picked = true;
          pickItem(Number(btn.dataset.acIdx));
        });
        btn.addEventListener('click', () => {
          if (picked) return;
          pickItem(Number(btn.dataset.acIdx));
        });
      });
    };

    const refresh = () => {
      const res = searchFn(input.value || '');
      if (res === null) {
        items = [];
        close();
        return;
      }
      items = res;
      activeIdx = 0;
      draw();
    };

    input.addEventListener('focus', refresh);
    input.addEventListener('input', refresh);
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        close();
        return;
      }
      if (listEl.hidden) return;
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        activeIdx = Math.min(items.length - 1, activeIdx + 1);
        draw();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        activeIdx = Math.max(0, activeIdx - 1);
        draw();
      } else if (e.key === 'Enter' && items[activeIdx]) {
        e.preventDefault();
        const chosen = items[activeIdx];
        close();
        onPick(chosen);
      }
    });
    input.addEventListener('blur', () => {
      setTimeout(close, 150);
    });
  }

  _bindEvents(team, set) {
    this.container.querySelector('#bt-tb-back')?.addEventListener('click', () => this.onBack());

    this.container.querySelector('#bt-tb-new-team')?.addEventListener('click', () => {
      const nt = createEmptyTeam(team.formatId || 'gen9ou', `Equipo ${this.teams.length + 1}`);
      this.teams.unshift(nt);
      this.activeTeamId = nt.id;
      this.activeSlot = 0;
      this._persist();
      this._render();
    });

    const openIo = () => {
      this._modalMode = 'io';
      this._modalError = '';
      this._ioDraft = exportShowdownText(team.sets);
      this._render();
      this.container.querySelector('#bt-tb-io-text')?.focus();
    };
    this.container.querySelector('#bt-tb-import-top')?.addEventListener('click', openIo);
    this.container.querySelector('#bt-tb-io')?.addEventListener('click', openIo);
    this.container.querySelector('#bt-tb-empty-io')?.addEventListener('click', openIo);

    this.container.querySelectorAll('[data-team-id]').forEach((card) => {
      const selectTeam = () => {
        this.activeTeamId = card.dataset.teamId;
        this.activeSlot = 0;
        this.showValidationDetails = false;
        this._render();
      };
      card.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        selectTeam();
      });
      card.addEventListener('keydown', (e) => {
        if (e.target !== card) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          selectTeam();
        }
      });
    });

    this.container.querySelectorAll('[data-dup-team]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = this.teams.find((t) => t.id === btn.dataset.dupTeam);
        if (!src) return;
        const copy = {
          id: makeId(),
          name: `${src.name} (copia)`.slice(0, 32),
          formatId: src.formatId,
          sets: JSON.parse(JSON.stringify(src.sets)),
          updatedAt: Date.now(),
        };
        this.teams.unshift(copy);
        this.activeTeamId = copy.id;
        this._persist();
        this._render();
      });
    });

    this.container.querySelectorAll('[data-del-team]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.delTeam;
        const target = this.teams.find((t) => t.id === id);
        if (!target) return;
        if (!window.confirm(`¿Eliminar el equipo «${target.name}»?`)) return;
        this.teams = this.teams.filter((t) => t.id !== id);
        if (!this.teams.length) {
          this.teams = [createEmptyTeam('gen9ou', 'Nuevo equipo')];
        }
        if (this.activeTeamId === id) {
          this.activeTeamId = this.teams[0].id;
          this.activeSlot = 0;
        }
        this._persist();
        this._render();
      });
    });

    const nameIn = this.container.querySelector('#bt-tb-name');
    nameIn?.addEventListener('change', () => {
      team.name = nameIn.value.trim().slice(0, 32) || 'Equipo';
      this._persist();
      const cardTitle = this.container.querySelector(`[data-team-id="${CSS.escape(team.id)}"] b`);
      if (cardTitle) cardTitle.textContent = team.name;
    });

    this.container.querySelector('#bt-tb-fmt')?.addEventListener('change', (e) => {
      const wasChamp = isChampionsFormat(team.formatId);
      team.formatId = e.target.value;
      const nowChamp = isChampionsFormat(team.formatId);
      if (nowChamp && !wasChamp) {
        team.sets.forEach((s) => { s.level = 50; });
      } else if (!nowChamp && wasChamp) {
        team.sets.forEach((s) => { if (s.level === 50) s.level = 100; });
      }
      this._learnsetKey = '';
      this._persist();
      this._render();
    });

    this.container.querySelector('#bt-tb-val-btn')?.addEventListener('click', () => {
      this.showValidationDetails = !this.showValidationDetails;
      this._render();
    });

    this.container.querySelector('#bt-tb-play')?.addEventListener('click', () => {
      const v = validateTeamForFormat(team.sets, team.formatId);
      if (!v.valid) {
        this.showValidationDetails = true;
        this._render();
        return;
      }
      this.onPlayBot(team);
    });

    const addPokemon = () => {
      if (team.sets.length >= 6) return;
      team.sets.push(createDefaultSet('Garchomp', team.formatId));
      this.activeSlot = team.sets.length - 1;
      this._learnsetKey = '';
      this._pendingAddFocus = true;
      this._persist();
      this._render();
    };
    this.container.querySelectorAll('[data-add-slot]').forEach((b) => b.addEventListener('click', addPokemon));
    this.container.querySelector('#bt-tb-empty-add')?.addEventListener('click', addPokemon);

    this.container.querySelectorAll('[data-slot]').forEach((el) => {
      el.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        this.activeSlot = Number(el.dataset.slot) || 0;
        this._render();
      });
      el.addEventListener('keydown', (e) => {
        if (e.target !== el) return;
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          this.activeSlot = Number(el.dataset.slot) || 0;
          this._render();
        }
      });

      const idx = Number(el.dataset.slot);
      el.addEventListener('dragstart', (e) => {
        if (e.target.closest('button')) {
          e.preventDefault();
          return;
        }
        this._dragSlot = idx;
        e.dataTransfer.effectAllowed = 'move';
        e.dataTransfer.setData('text/plain', String(idx));
        el.classList.add('dragging');
      });
      el.addEventListener('dragover', (e) => {
        if (this._dragSlot === null || this._dragSlot === idx) return;
        e.preventDefault();
        e.dataTransfer.dropEffect = 'move';
        el.classList.add('drag-over');
      });
      el.addEventListener('dragleave', () => {
        el.classList.remove('drag-over');
      });
      el.addEventListener('drop', (e) => {
        e.preventDefault();
        el.classList.remove('drag-over');
        const from = this._dragSlot;
        const to = idx;
        this._dragSlot = null;
        if (from === null || from === to || from < 0 || from >= team.sets.length || to < 0 || to >= team.sets.length) return;
        const [moved] = team.sets.splice(from, 1);
        team.sets.splice(to, 0, moved);
        this.activeSlot = to;
        this._persist();
        this._render();
      });
      el.addEventListener('dragend', () => {
        this._dragSlot = null;
        this.container.querySelectorAll('.bt-tb-slot.dragging, .bt-tb-slot.drag-over').forEach((node) => {
          node.classList.remove('dragging', 'drag-over');
        });
      });
    });

    this.container.querySelectorAll('[data-mv-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.mvSlot);
        const dir = Number(btn.dataset.dir);
        const target = idx + dir;
        if (target < 0 || target >= team.sets.length) return;
        const [moved] = team.sets.splice(idx, 1);
        team.sets.splice(target, 0, moved);
        this.activeSlot = target;
        this._persist();
        this._render();
      });
    });

    this.container.querySelectorAll('[data-rm-slot]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const idx = Number(btn.dataset.rmSlot);
        team.sets.splice(idx, 1);
        this.activeSlot = Math.max(0, Math.min(this.activeSlot, team.sets.length - 1));
        this._learnsetKey = '';
        this._persist();
        this._render();
      });
    });

    if (this._modalMode === 'io') {
      const modal = this.container.querySelector('#bt-tb-io-modal');
      const ioText = this.container.querySelector('#bt-tb-io-text');
      ioText?.addEventListener('input', (e) => {
        this._ioDraft = e.target.value;
      });
      const closeModal = () => {
        this._modalMode = null;
        this._modalError = '';
        this._ioDraft = '';
        this._render();
        this.container.querySelector('#bt-tb-io')?.focus();
      };
      this.container.querySelector('#bt-tb-io-close')?.addEventListener('click', closeModal);
      modal?.addEventListener('click', (e) => {
        if (e.target === modal) closeModal();
      });
      this.container.querySelector('#bt-tb-io-copy')?.addEventListener('click', async () => {
        const txt = this.container.querySelector('#bt-tb-io-text')?.value || '';
        this._ioDraft = txt;
        try {
          await navigator.clipboard.writeText(txt);
          this._copyFeedback = 'Equipo copiado al portapapeles';
        } catch {
          this._copyFeedback = 'No se pudo copiar automáticamente';
        }
        if (this._destroyed || this._modalMode !== 'io') return;
        if (this._copyTimer) clearTimeout(this._copyTimer);
        this._copyTimer = setTimeout(() => {
          this._copyFeedback = '';
          if (!this._destroyed && this._modalMode === 'io') this._render();
        }, 2000);
        this._render();
      });
      this.container.querySelector('#bt-tb-io-replace')?.addEventListener('click', () => {
        const txt = this.container.querySelector('#bt-tb-io-text')?.value || '';
        this._ioDraft = txt;
        const imported = importShowdownText(txt);
        const sets = isChampionsFormat(team.formatId)
          ? imported.map((s) => ({ ...s, level: 50 }))
          : imported;
        if (!sets.length) {
          this._modalError = 'No se detectó ningún Pokémon válido en el texto pegado.';
          this._render();
          return;
        }
        team.sets = sets;
        this.activeSlot = 0;
        this._learnsetKey = '';
        this._modalMode = null;
        this._modalError = '';
        this._ioDraft = '';
        this._persist();
        this._render();
      });
      this.container.querySelector('#bt-tb-io-new')?.addEventListener('click', () => {
        const txt = this.container.querySelector('#bt-tb-io-text')?.value || '';
        this._ioDraft = txt;
        const imported = importShowdownText(txt);
        const sets = isChampionsFormat(team.formatId)
          ? imported.map((s) => ({ ...s, level: 50 }))
          : imported;
        if (!sets.length) {
          this._modalError = 'No se detectó ningún Pokémon válido en el texto pegado.';
          this._render();
          return;
        }
        const nt = {
          id: makeId(),
          name: `Equipo importado ${this.teams.length + 1}`,
          formatId: team.formatId,
          sets,
          updatedAt: Date.now(),
        };
        this.teams.unshift(nt);
        this.activeTeamId = nt.id;
        this.activeSlot = 0;
        this._learnsetKey = '';
        this._modalMode = null;
        this._modalError = '';
        this._ioDraft = '';
        this._persist();
        this._render();
      });
    }

    if (!set) return;

    const spInput = this.container.querySelector('#bt-tb-species');
    const spList = this.container.querySelector('#bt-tb-species-list');
    this._attachAutocomplete(
      spInput,
      spList,
      (q) => {
        const nq = normSearch(q);
        const curEs = normSearch(this.dex.speciesName(set.species));
        const curEn = normSearch(set.species);
        if (!nq || nq === curEs || nq === curEn) return null;
        const all = getAllSpeciesForFormat(team.formatId);
        const starts = [];
        const contains = [];
        for (const s of all) {
          const en = normSearch(s.name);
          const es = normSearch(this.dex.speciesName(s.name));
          if (en.startsWith(nq) || es.startsWith(nq)) starts.push(s);
          else if (en.includes(nq) || es.includes(nq)) contains.push(s);
        }
        return starts.concat(contains).slice(0, 18);
      },
      (s) => {
        const dots = s.types.map((t) => `<i style="background:${this.dex.typeInfo(t)[1]}"></i>`).join('');
        return `${this._spriteHtml(s.name, false, 'bt-tb-ac-sp')}<span><b>${esc(this.dex.speciesName(s.name))}</b><small>${esc(s.name)} · BST ${s.bst}</small></span><span class="bt-tb-ac-types">${dots}</span>`;
      },
      (picked) => {
        const nextSet = createDefaultSet(picked.name, team.formatId);
        nextSet.level = isChampionsFormat(team.formatId) ? 50 : set.level;
        team.sets[this.activeSlot] = nextSet;
        this._learnsetKey = '';
        this._persist();
        this._render();
      }
    );
    if (this._pendingAddFocus) {
      this._pendingAddFocus = false;
      spInput?.focus();
      spInput?.select();
    }

    this.container.querySelector('#bt-tb-nick')?.addEventListener('change', (e) => {
      set.name = e.target.value.trim().slice(0, 18);
      this._persist();
      this._render();
    });
    this.container.querySelector('#bt-tb-tera')?.addEventListener('change', (e) => {
      set.teraType = e.target.value;
      this._persist();
    });
    this.container.querySelector('#bt-tb-lvl')?.addEventListener('change', (e) => {
      if (isChampionsFormat(team.formatId)) {
        set.level = 50;
        e.target.value = '50';
      } else {
        set.level = Math.max(1, Math.min(100, Math.round(Number(e.target.value) || 100)));
        e.target.value = String(set.level);
      }
      this._persist();
      this._updateStatsDom(set);
    });
    this.container.querySelector('#bt-tb-gender')?.addEventListener('change', (e) => {
      set.gender = e.target.value;
      this._persist();
    });
    this.container.querySelector('#bt-tb-shiny')?.addEventListener('click', () => {
      set.shiny = !set.shiny;
      this._persist();
      this._render();
    });
    this.container.querySelector('#bt-tb-ability')?.addEventListener('change', (e) => {
      set.ability = e.target.value;
      this._persist();
      this._render();
    });

    const itemIn = this.container.querySelector('#bt-tb-item');
    const itemList = this.container.querySelector('#bt-tb-item-list');
    const compatStones = getCompatibleMegaStones(set.species);
    this._attachAutocomplete(
      itemIn,
      itemList,
      (q) => {
        const nq = normSearch(q);
        const all = getAllItemsForFormat(team.formatId);
        const curEs = set.item ? normSearch(this.dex.itemName(set.item)) : '';
        const query = !nq || nq === curEs ? '' : nq;
        if (!query) {
          if (isChampionsFormat(team.formatId) && compatStones.length) {
            const megaIds = new Set(compatStones.map((m) => m.id));
            const megaFirst = compatStones.map((m) => ({ id: m.id, name: m.name, isMegaStone: true, compat: true }));
            const rest = all.filter((it) => !megaIds.has(it.id)).slice(0, Math.max(0, 16 - megaFirst.length));
            return megaFirst.concat(rest);
          }
          return all.slice(0, 16);
        }
        const compatIds = new Set(compatStones.map((m) => m.id));
        const matches = all.filter((it) => (
          normSearch(it.name).includes(query) || normSearch(this.dex.itemName(it.name)).includes(query)
        ));
        if (isChampionsFormat(team.formatId) && compatIds.size) {
          matches.sort((a, b) => (compatIds.has(b.id) ? 1 : 0) - (compatIds.has(a.id) ? 1 : 0));
        }
        return matches.slice(0, 18);
      },
      (it) => {
        const tag = it.compat ? ' · ✦ Mega' : '';
        return `<span><b>${esc(this.dex.itemName(it.name))}${tag}</b><small>${esc(it.name)}</small></span>`;
      },
      (picked) => {
        set.item = picked.name;
        this._persist();
        this._render();
      }
    );
    this.container.querySelector('#bt-tb-clr-item')?.addEventListener('click', () => {
      set.item = '';
      this._persist();
      this._render();
    });

    [0, 1, 2, 3].forEach((idx) => {
      const mIn = this.container.querySelector(`[data-move-in="${idx}"]`);
      const mList = this.container.querySelector(`[data-move-list="${idx}"]`);
      this._attachAutocomplete(
        mIn,
        mList,
        (q) => {
          const nq = normSearch(q);
          const pool = this._learnset.length ? this._learnset : [];
          const curEs = set.moves?.[idx] ? normSearch(this.dex.moveName(set.moves[idx])) : '';
          const query = !nq || nq === curEs ? '' : nq;
          const filtered = query
            ? pool.filter((mv) => normSearch(mv.name).includes(query) || normSearch(this.dex.moveName(mv.name)).includes(query))
            : pool;
          return filtered.slice(0, 20);
        },
        (mv) => {
          const [tn, tc] = this.dex.typeInfo(mv.type);
          const cat = CAT_ES[mv.category] || mv.category;
          const pw = mv.basePower ? `Pot. ${mv.basePower}` : '—';
          return `<span class="bt-tb-ac-mdot" style="background:${tc}"></span><span><b>${esc(this.dex.moveName(mv.name))}</b><small>${esc(tn)} · ${esc(cat)} · ${pw}</small></span>`;
        },
        (picked) => {
          if (!Array.isArray(set.moves)) set.moves = ['', '', '', ''];
          set.moves[idx] = picked.name;
          this._persist();
          this._render();
        }
      );
      this.container.querySelector(`[data-clr-move="${idx}"]`)?.addEventListener('click', () => {
        set.moves[idx] = '';
        this._persist();
        this._render();
      });
    });

    this.container.querySelector('#bt-tb-nature')?.addEventListener('change', (e) => {
      set.nature = e.target.value;
      this._persist();
      this._render();
    });
    this.container.querySelector('#bt-tb-ev-reset')?.addEventListener('click', () => {
      for (const k of STAT_KEYS) set.evs[k] = 0;
      this._persist();
      this._render();
    });

    const EV_PRESETS = {
      'atq-vel': { hp: 4, atk: 252, def: 0, spa: 0, spd: 0, spe: 252 },
      'ate-vel': { hp: 4, atk: 0, def: 0, spa: 252, spd: 0, spe: 252 },
      'ps-atq': { hp: 252, atk: 252, def: 4, spa: 0, spd: 0, spe: 0 },
      'ps-ate': { hp: 252, atk: 0, def: 4, spa: 252, spd: 0, spe: 0 },
      'ps-def': { hp: 252, atk: 0, def: 252, spa: 0, spd: 4, spe: 0 },
      'ps-dfe': { hp: 252, atk: 0, def: 4, spa: 0, spd: 252, spe: 0 },
    };

    const syncStatInputs = () => {
      for (const k of STAT_KEYS) {
        const range = this.container.querySelector(`[data-ev-range="${k}"]`);
        const num = this.container.querySelector(`[data-ev-num="${k}"]`);
        const ivIn = this.container.querySelector(`[data-iv-num="${k}"]`);
        if (range) range.value = String(set.evs[k] || 0);
        if (num) num.value = String(set.evs[k] || 0);
        if (ivIn) ivIn.value = String(set.ivs[k] ?? 31);
      }
      this._updateStatsDom(set);
      this._persist();
    };

    this.container.querySelectorAll('[data-ev-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = EV_PRESETS[btn.dataset.evPreset];
        if (!preset) return;
        for (const k of STAT_KEYS) set.evs[k] = preset[k] || 0;
        syncStatInputs();
      });
    });

    this.container.querySelectorAll('[data-iv-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const kind = btn.dataset.ivPreset;
        if (kind === '0atk') set.ivs.atk = 0;
        else if (kind === '0spe') set.ivs.spe = 0;
        else if (kind === 'all31') {
          for (const k of STAT_KEYS) set.ivs[k] = 31;
        }
        syncStatInputs();
      });
    });

    const applyEv = (k, rawVal) => {
      let val = Math.max(0, Math.min(252, Math.round(Number(rawVal) || 0)));
      const otherSum = STAT_KEYS.reduce((acc, sk) => acc + (sk === k ? 0 : (set.evs[sk] || 0)), 0);
      const maxAllowed = Math.max(0, 510 - otherSum);
      if (val > maxAllowed) val = maxAllowed;
      set.evs[k] = val;
      const range = this.container.querySelector(`[data-ev-range="${k}"]`);
      const num = this.container.querySelector(`[data-ev-num="${k}"]`);
      if (range) range.value = String(val);
      if (num) num.value = String(val);
      this._updateStatsDom(set);
    };

    STAT_KEYS.forEach((k) => {
      const range = this.container.querySelector(`[data-ev-range="${k}"]`);
      const num = this.container.querySelector(`[data-ev-num="${k}"]`);
      const ivIn = this.container.querySelector(`[data-iv-num="${k}"]`);
      range?.addEventListener('input', (e) => applyEv(k, e.target.value));
      range?.addEventListener('change', () => this._persist());
      num?.addEventListener('input', (e) => applyEv(k, e.target.value));
      num?.addEventListener('change', () => this._persist());
      ivIn?.addEventListener('input', (e) => {
        const clamped = Math.max(0, Math.min(31, Math.round(Number(e.target.value) || 0)));
        set.ivs[k] = clamped;
        e.target.value = String(clamped);
        this._updateStatsDom(set);
      });
      ivIn?.addEventListener('change', () => {
        this._persist();
      });
    });
  }

  _updateStatsDom(set) {
    const sp = Dex.species.get(set.species);
    const evRem = Math.max(0, 510 - totalEvs(set.evs));
    const pill = this.container.querySelector('#bt-tb-ev-rem');
    if (pill) {
      pill.textContent = `EVs restantes: ${evRem} / 510`;
      pill.classList.toggle('full', evRem === 0);
    }
    for (const k of STAT_KEYS) {
      const base = sp.baseStats?.[k] || 1;
      const val = calculateStat(k, base, set.ivs?.[k] ?? 31, set.evs?.[k] || 0, set.level, set.nature, sp.id);
      const valEl = this.container.querySelector(`[data-stat-val="${k}"]`);
      const barEl = this.container.querySelector(`[data-stat-bar="${k}"]`);
      if (valEl) valEl.textContent = String(val);
      if (barEl) barEl.style.width = `${Math.min(100, Math.round((val / (k === 'hp' ? 520 : 480)) * 100))}%`;
    }
  }

  destroy() {
    this._destroyed = true;
    this._unsubDex?.();
    if (this._copyTimer) clearTimeout(this._copyTimer);
    document.removeEventListener('click', this._onDocClick);
    document.removeEventListener('keydown', this._onDocKeyDown);
    this._unsubStorage?.();
  }
}
