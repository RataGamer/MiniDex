import { Dex } from '@pkmn/sim';
import {
  CAT_ES,
  STATUS_ES,
  STAT_NAME_ES,
  STAT_SHORT_ES,
  MOVE_TARGET_ES,
  stageMultiplier,
  stageAccuracyMultiplier,
  statRangeAtLevel,
} from '../i18n/SpanishDex.js';
import { formatVolatileChips } from '../engine/BattleState.js';
import { CHAMPIONS_MOVE_OVERRIDES, CHAMPIONS_ABILITY_OVERRIDES } from '../engine/ChampionsFormat.js';
import { esc } from './utils.js';

function typePill(typeName, dex) {
  const [label, color] = dex.typeInfo(typeName);
  return `<span class="tp bt-tp" style="--tc:${color}"><i style="background:${color}"></i>${esc(label)}</span>`;
}

function statusPill(status) {
  if (!status || !STATUS_ES[status]) return '';
  const st = STATUS_ES[status];
  return `<span class="bt-st" style="--stc:${st.color}">${esc(st.short)}</span>`;
}

const ALLOWED_PILL_TAGS = new Set(['LI', 'SPAN', 'B', 'I', 'BR']);
const SAFE_COLOR_RE = /^(#[0-9a-fA-F]{3,8}|rgba?\(\s*[\d.,\s%]+\)|var\(--[a-zA-Z0-9-]+\))$/;

function sanitizePillsHtml(html) {
  if (typeof html !== 'string' || !html) return '';
  const tpl = document.createElement('template');
  tpl.innerHTML = html;
  const cleanNode = (node) => {
    if (node.nodeType === Node.TEXT_NODE) return document.createTextNode(node.textContent || '');
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    if (!ALLOWED_PILL_TAGS.has(node.tagName)) {
      const frag = document.createDocumentFragment();
      for (const child of node.childNodes) {
        const cleaned = cleanNode(child);
        if (cleaned) frag.appendChild(cleaned);
      }
      return frag;
    }
    const el = document.createElement(node.tagName.toLowerCase());
    if (node.hasAttribute('class')) {
      const cls = node.getAttribute('class').replace(/[^a-zA-Z0-9_\-\s]/g, '').trim();
      if (cls) el.setAttribute('class', cls);
    }
    if (node.hasAttribute('style')) {
      const safeProps = [];
      for (const part of node.getAttribute('style').split(';')) {
        const colon = part.indexOf(':');
        if (colon < 0) continue;
        const prop = part.slice(0, colon).trim().toLowerCase();
        const val = part.slice(colon + 1).trim();
        if ((prop === '--c' || prop === 'color' || prop === 'background') && SAFE_COLOR_RE.test(val)) {
          safeProps.push(`${prop}:${val}`);
        }
      }
      if (safeProps.length) el.setAttribute('style', safeProps.join(';'));
    }
    for (const child of node.childNodes) {
      const cleaned = cleanNode(child);
      if (cleaned) el.appendChild(cleaned);
    }
    return el;
  };
  const out = document.createElement('div');
  for (const child of tpl.content.childNodes) {
    const cleaned = cleanNode(child);
    if (cleaned) out.appendChild(cleaned);
  }
  return out.innerHTML;
}

export class TooltipCard {
  constructor(getState, dex, bridge) {
    this.getState = getState;
    this.dex = dex;
    this.bridge = bridge;
    this.el = document.createElement('div');
    this.el.className = 'bt-tip';
    this.el.setAttribute('role', 'tooltip');
    this.el.hidden = true;
    document.body.appendChild(this.el);

    this._activeEl = null;
    this._longPressTimer = null;
    this._longPressResetTimer = null;
    this._rafId = 0;
    this._longPressFired = false;
    this._touchDownInfo = null;
    this._onHide = null;
    this._reqToken = 0;
    this._pinned = false;
    this._lastX = null;
    this._lastY = null;
    this._moveBound = false;
    this._onDocPointerDown = (e) => {
      if (!this._pinned || this.el.hidden) return;
      if (this.el.contains(e.target)) return;
      if (e.target.closest?.('[data-tip-kind]')) return;
      this.hide();
    };

    this._onOver = this._handlePointerOver.bind(this);
    this._onOut = this._handlePointerOut.bind(this);
    this._onFocusIn = (e) => {
      const target = e.target?.closest?.('[data-tip-kind]');
      if (!target) return;
      if (target === this._activeEl && !this.el.hidden) return;
      this._pinned = false;
      this.showFor(target, false);
    };
    this._onFocusOut = (e) => {
      if (this._pinned) return;
      const target = e.target?.closest?.('[data-tip-kind]');
      if (!target) return;
      const rel = e.relatedTarget;
      if (rel && target.contains(rel)) return;
      this.hide();
    };
    this._onMove = (e) => {
      if (e.pointerType !== 'touch') {
        this._lastX = e.clientX;
        this._lastY = e.clientY;
      } else if (this._touchDownInfo) {
        const dx = e.clientX - this._touchDownInfo.x;
        const dy = e.clientY - this._touchDownInfo.y;
        if (dx * dx + dy * dy > 144) {
          this._touchDownInfo.moved = true;
          clearTimeout(this._longPressTimer);
        }
      }
    };
    this._onDown = this._handlePointerDown.bind(this);
    this._onUp = this._handlePointerUp.bind(this);
    this._onContextMenu = this._handleContextMenu.bind(this);
    this._onClickCapture = this._handleClickCapture.bind(this);
    this._onKey = (e) => { if (e.key === 'Escape') this.hide(); };
    this._onScroll = (e) => {
      if (this._pinned || this.el.hidden || !this._activeEl) return;
      const t = e.target;
      const affectsAnchor = t === document
        || t === window
        || t === document.documentElement
        || (t instanceof Node && t.contains(this._activeEl));
      if (affectsAnchor) this.hide();
    };

    this.el.addEventListener('click', (e) => {
      if (e.target.closest('.bt-tip-close')) this.hide();
    });
  }

  setOnHide(fn) {
    this._onHide = typeof fn === 'function' ? fn : null;
  }

  _detachRoot() {
    if (!this.root) return;
    this.root.removeEventListener('pointerover', this._onOver);
    this.root.removeEventListener('pointerout', this._onOut);
    this.root.removeEventListener('focusin', this._onFocusIn);
    this.root.removeEventListener('focusout', this._onFocusOut);
    this.root.removeEventListener('pointerdown', this._onDown);
    this.root.removeEventListener('pointerup', this._onUp);
    this.root.removeEventListener('pointercancel', this._onUp);
    this.root.removeEventListener('contextmenu', this._onContextMenu);
    this.root.removeEventListener('click', this._onClickCapture, true);
    this.root = null;
  }

  _bindMove() {
    if (this._moveBound) return;
    this._moveBound = true;
    document.addEventListener('pointermove', this._onMove, { passive: true });
  }

  _unbindMove() {
    if (!this._moveBound) return;
    this._moveBound = false;
    document.removeEventListener('pointermove', this._onMove);
  }

  attach(root) {
    this._detachRoot();
    this._unbindMove();
    document.removeEventListener('pointerdown', this._onDocPointerDown, true);
    document.removeEventListener('keydown', this._onKey);
    window.removeEventListener('scroll', this._onScroll, { capture: true });

    this.root = root;
    root.addEventListener('pointerover', this._onOver);
    root.addEventListener('pointerout', this._onOut);
    root.addEventListener('focusin', this._onFocusIn);
    root.addEventListener('focusout', this._onFocusOut);
    document.addEventListener('pointerdown', this._onDocPointerDown, true);
    root.addEventListener('pointerdown', this._onDown, { passive: true });
    root.addEventListener('pointerup', this._onUp);
    root.addEventListener('pointercancel', this._onUp);
    root.addEventListener('contextmenu', this._onContextMenu);
    root.addEventListener('click', this._onClickCapture, true);
    document.addEventListener('keydown', this._onKey);
    window.addEventListener('scroll', this._onScroll, { passive: true, capture: true });
  }

  destroy() {
    this._reqToken += 1;
    clearTimeout(this._longPressTimer);
    clearTimeout(this._longPressResetTimer);
    if (this._rafId) {
      cancelAnimationFrame(this._rafId);
      this._rafId = 0;
    }
    this._detachRoot();
    this._unbindMove();
    document.removeEventListener('pointerdown', this._onDocPointerDown, true);
    document.removeEventListener('keydown', this._onKey);
    window.removeEventListener('scroll', this._onScroll, { capture: true });
    this._activeEl = null;
    this._touchDownInfo = null;
    this._onHide = null;
    this.el.remove();
  }

  _handlePointerOver(e) {
    if (e.pointerType === 'touch') return;
    const target = e.target.closest('[data-tip-kind]');
    if (!target) {
      if (!this._pinned) this.hide();
      return;
    }
    if (target === this._activeEl && !this.el.hidden) return;
    this._pinned = false;
    this.showFor(target, false);
  }

  _handlePointerOut(e) {
    if (e.pointerType === 'touch' || this._pinned) return;
    const target = e.target.closest('[data-tip-kind]');
    if (!target) return;
    const rel = e.relatedTarget;
    if (rel && target.contains(rel)) return;
    this.hide();
  }

  _handleContextMenu(e) {
    if (e.target.closest('[data-tip-kind], .bt-arena img, .bt-dock img, .bt-mv-btn, .bt-sw-btn')) {
      e.preventDefault();
    }
  }

  _handlePointerDown(e) {
    const target = e.target.closest('[data-tip-kind]');
    if (!target) {
      this._touchDownInfo = null;
      if (this._pinned && !this.el.contains(e.target)) this.hide();
      return;
    }
    if (e.pointerType !== 'touch') {
      if (!this._pinned) this.hide();
      return;
    }
    this._longPressFired = false;
    clearTimeout(this._longPressTimer);
    this._touchDownInfo = { x: e.clientX, y: e.clientY, target, moved: false };
    this._bindMove();

    const isActionMove = target.matches('button[data-move-slot]') && !target.disabled;
    const isActionSwitch = target.matches('button[data-switch-slot]') && !target.disabled;
    if (isActionMove || isActionSwitch) return;

    if (target.hasAttribute('data-pick-slot') || target.hasAttribute('data-lead-slot')) {
      this._longPressTimer = setTimeout(() => {
        if (!target.isConnected) return;
        this._longPressFired = true;
        this._pinned = true;
        this.showFor(target, true);
      }, 300);
    }
  }

  _handlePointerUp(e) {
    clearTimeout(this._longPressTimer);
    if (e.pointerType !== 'touch') return;
    const info = this._touchDownInfo;
    this._touchDownInfo = null;
    if (this.el.hidden) this._unbindMove();
    if (this._longPressFired) {
      clearTimeout(this._longPressResetTimer);
      this._longPressResetTimer = setTimeout(() => { this._longPressFired = false; }, 120);
      return;
    }
    if (!info || info.moved || e.type === 'pointercancel') return;
    const target = info.target;
    if (!target || !target.isConnected) return;

    if (target.hasAttribute('data-pick-slot') || target.hasAttribute('data-lead-slot')) return;
    if (target.matches('button[data-move-slot]') && !target.disabled) return;
    if (target.matches('button[data-switch-slot]') && !target.disabled) return;

    if (this._activeEl === target && !this.el.hidden && this._pinned) {
      this.hide();
    } else {
      this.showFor(target, true);
    }
  }

  _handleClickCapture(e) {
    if (this._longPressFired) {
      e.preventDefault();
      e.stopPropagation();
      this._longPressFired = false;
    }
  }

  hide() {
    const wasVisible = !this.el.hidden || this._activeEl !== null;
    this._activeEl = null;
    this._pinned = false;
    this.el.classList.remove('on', 'pinned');
    this.el.hidden = true;
    this.el.style.maxHeight = '';
    if (!this._touchDownInfo) this._unbindMove();
    if (wasVisible && this._onHide) this._onHide();
  }

  showFor(anchor, pinned = false) {
    const state = this.getState();
    if (!state) return;
    const kind = anchor.dataset.tipKind;
    const tok = ++this._reqToken;
    this._activeEl = anchor;
    this._pinned = pinned;

    let html = '';
    if (kind === 'pokemon') html = this._renderPokemon(anchor, state);
    else if (kind === 'move') html = this._renderMove(anchor, state, tok);
    else if (kind === 'ability') html = this._renderAbility(anchor, state, tok);
    else if (kind === 'item') html = this._renderItem(anchor, tok);
    if (!html) {
      this.hide();
      return;
    }

    this.el.innerHTML = (pinned ? '<button type="button" class="bt-tip-close" aria-label="Cerrar">×</button>' : '') + html;
    this.el.classList.toggle('pinned', pinned);
    this.el.hidden = false;
    this._bindMove();
    this._position(anchor);
    if (this._rafId) cancelAnimationFrame(this._rafId);
    this._rafId = requestAnimationFrame(() => {
      this._rafId = 0;
      if (this._activeEl === anchor) this.el.classList.add('on');
    });
  }

  _position(anchor) {
    this.el.style.maxHeight = '';
    const r = anchor.getBoundingClientRect();
    const pad = 10;
    const gap = 10;
    const w = this.el.offsetWidth || 310;
    const h = this.el.offsetHeight || 220;
    let left = r.left + r.width / 2 - w / 2;
    left = Math.max(pad, Math.min(window.innerWidth - w - pad, left));

    let top;
    const tpGrid = anchor.closest?.('.bt-tpa-grid');
    if (tpGrid) {
      const gr = tpGrid.getBoundingClientRect();
      const preferBelow = (r.top + r.height / 2) >= (gr.top + gr.height / 2) - 2;
      const spaceAbove = Math.max(0, r.top - pad - gap);
      const spaceBelow = Math.max(0, window.innerHeight - r.bottom - pad - gap);

      if (window.innerWidth >= 860) {
        const placeSide = () => {
          const rightPos = r.right + 12;
          const leftPos = r.left - w - 12;
          if (rightPos + w <= window.innerWidth - pad) {
            left = rightPos;
            top = Math.max(pad, Math.min(window.innerHeight - h - pad, r.top + r.height / 2 - h / 2));
            return true;
          }
          if (leftPos >= pad) {
            left = leftPos;
            top = Math.max(pad, Math.min(window.innerHeight - h - pad, r.top + r.height / 2 - h / 2));
            return true;
          }
          return false;
        };

        if (!preferBelow) {
          if (spaceAbove >= h) {
            top = r.top - h - gap;
          } else if (spaceBelow >= h) {
            top = r.bottom + gap;
          } else if (!placeSide()) {
            top = Math.max(pad, Math.min(window.innerHeight - h - pad, r.top - h - gap));
          }
        } else if (spaceBelow >= h) {
          top = r.bottom + gap;
        } else if (!placeSide()) {
          if (spaceAbove >= h) {
            top = r.top - h - gap;
          } else {
            top = Math.max(pad, Math.min(window.innerHeight - h - pad, r.bottom + gap));
          }
        }
      } else {
        const minFit = Math.min(h, 160);
        if (preferBelow) {
          if (spaceBelow >= minFit || spaceBelow >= spaceAbove) {
            if (h > spaceBelow) this.el.style.maxHeight = `${Math.floor(spaceBelow)}px`;
            top = r.bottom + gap;
          } else {
            if (h > spaceAbove) this.el.style.maxHeight = `${Math.floor(spaceAbove)}px`;
            const usedH = Math.min(h, spaceAbove);
            top = Math.max(pad, r.top - usedH - gap);
          }
        } else if (spaceAbove >= minFit || spaceAbove >= spaceBelow) {
          if (h > spaceAbove) this.el.style.maxHeight = `${Math.floor(spaceAbove)}px`;
          const usedH = Math.min(h, spaceAbove);
          top = Math.max(pad, r.top - usedH - gap);
        } else {
          if (h > spaceBelow) this.el.style.maxHeight = `${Math.floor(spaceBelow)}px`;
          top = r.bottom + gap;
        }
      }
    } else {
      top = r.top - h - gap;
      if (top < pad) {
        top = Math.min(window.innerHeight - h - pad, r.bottom + gap);
      }
      if (top < pad) top = pad;
    }

    this.el.style.left = `${Math.round(left)}px`;
    this.el.style.top = `${Math.round(top)}px`;
  }

  refresh() {
    if (this.el.hidden) return;
    const state = this.getState();
    if (!state) {
      this.hide();
      return;
    }
    if (this._activeEl && !this._activeEl.isConnected && this._pinned && this.root) {
      const ds = this._activeEl.dataset;
      const parts = [`[data-tip-kind="${CSS.escape(ds.tipKind || '')}"]`];
      if (ds.tipSide) parts.push(`[data-tip-side="${CSS.escape(ds.tipSide)}"]`);
      if (ds.tipSlot != null && ds.tipSlot !== '') parts.push(`[data-tip-slot="${CSS.escape(ds.tipSlot)}"]`);
      if (ds.tipActive != null && ds.tipActive !== '') parts.push(`[data-tip-active="${CSS.escape(ds.tipActive)}"]`);
      if (ds.tipId) parts.push(`[data-tip-id="${CSS.escape(ds.tipId)}"]`);
      const rebound = this.root.querySelector(parts.join(''));
      if (rebound) this._activeEl = rebound;
    }
    if (this._activeEl && this._activeEl.isConnected) {
      const anchor = this._activeEl;
      const kind = anchor.dataset.tipKind;
      const tok = ++this._reqToken;
      let html = '';
      if (kind === 'pokemon') html = this._renderPokemon(anchor, state);
      else if (kind === 'move') html = this._renderMove(anchor, state, tok);
      else if (kind === 'ability') html = this._renderAbility(anchor, state, tok);
      else if (kind === 'item') html = this._renderItem(anchor, tok);
      if (!html) {
        this.hide();
        return;
      }
      this.el.innerHTML = (this._pinned ? '<button type="button" class="bt-tip-close" aria-label="Cerrar">×</button>' : '') + html;
      this._position(anchor);
      return;
    }
    if (!this._pinned && this._lastX != null && this._lastY != null) {
      const under = document.elementFromPoint(this._lastX, this._lastY)?.closest?.('[data-tip-kind]');
      if (under && (!this.root || this.root.contains(under))) {
        this.showFor(under, false);
        return;
      }
    }
    this.hide();
  }

  _resolvePokemon(anchor, state) {
    const sideId = anchor.dataset.tipSide || state.mySide;
    const side = state.sides[sideId];
    if (!side) return null;
    if (anchor.dataset.tipActive != null && anchor.dataset.tipActive !== '') {
      const idx = parseInt(anchor.dataset.tipActive, 10) || 0;
      const act = side.active[idx] || null;
      return act && !act.fainted ? act : null;
    }
    if (anchor.dataset.tipPreview !== '' && anchor.dataset.tipPreview != null) {
      const idx = parseInt(anchor.dataset.tipPreview, 10);
      const prev = !Number.isNaN(idx) ? (side.preview?.[idx] || null) : null;
      if (sideId === state.mySide && side.pokemon?.length) {
        const bySlot = !Number.isNaN(idx) ? (side.pokemon[idx] || null) : null;
        if (bySlot && (!prev || bySlot.speciesId === prev.speciesId)) return bySlot;
        if (prev) {
          const bySpecies = side.pokemon.find((p) => p && p.speciesId === prev.speciesId);
          if (bySpecies) return bySpecies;
        }
        if (bySlot) return bySlot;
      }
      if (!prev) return null;
      return {
        side: sideId,
        species: prev.species,
        speciesId: prev.speciesId,
        level: prev.level || 50,
        gender: prev.gender || '',
        shiny: Boolean(prev.shiny),
        hpPercent: 100,
        hpExact: false,
        fainted: false,
        status: '',
        boosts: { atk: 0, def: 0, spa: 0, spd: 0, spe: 0, accuracy: 0, evasion: 0 },
        volatiles: new Map(),
        ability: null,
        baseAbility: null,
        item: null,
        itemConsumed: false,
        lastItemAction: null,
        moves: [],
        stats: null,
        teraType: null,
        teraRevealed: false,
        terastallized: false,
        isMega: false,
        isPreview: true,
        hasItem: Boolean(prev.hasItem),
      };
    }
    if (anchor.dataset.tipSlot !== '' && anchor.dataset.tipSlot != null) {
      const idx = parseInt(anchor.dataset.tipSlot, 10);
      return !Number.isNaN(idx) ? (side.pokemon[idx] || null) : null;
    }
    if (anchor.dataset.tipSpecies) {
      return side.pokemon.find((p) => p.species === anchor.dataset.tipSpecies) || null;
    }
    return side.active[0] || null;
  }

  _renderPokemon(anchor, state) {
    const poke = this._resolvePokemon(anchor, state);
    if (!poke) {
      if (anchor.dataset.tipSide === state.foeSide) {
        return `<div class="bt-tip-hd"><b>Pokémon sin revelar</b></div><p class="mu">El rival aún no ha sacado este Pokémon al combate.</p>`;
      }
      return '';
    }

    const isSelf = poke.side === state.mySide;
    const sp = Dex.species.get(poke.transformedSpecies || poke.species);
    const name = this.dex.speciesName(poke.species);
    const types = state.getEffectiveTypes(poke);
    const hpText = poke.fainted
      ? 'Debilitado (0%)'
      : isSelf && poke.hpExact
        ? `${poke.hp}/${poke.maxhp} PS (${Math.round(poke.hpPercent)}%)`
        : `${Math.round(poke.hpPercent)}% PS`;

    const genderSym = poke.gender === 'M' ? '<span style="color:#8fbcff">♂</span>' : poke.gender === 'F' ? '<span style="color:#ff9fc0">♀</span>' : '';
    const megaLine = poke.isMega
      ? `<span class="bt-mega-tag">✦ Mega</span>`
      : '';
    const teraLine = !state.terastalDisabled && (isSelf || poke.teraRevealed) && poke.teraType
      ? `<span class="bt-tera-tag">✦ Tera ${esc(this.dex.typeName(poke.teraType))}${poke.terastallized ? ' (Activo)' : ''}</span>`
      : '';

    const boostChips = Object.entries(poke.boosts)
      .filter(([, v]) => v !== 0)
      .map(([k, v]) => {
        const mult = (k === 'accuracy' || k === 'evasion') ? stageAccuracyMultiplier(v) : stageMultiplier(v);
        return `<span class="bt-bchip ${v > 0 ? 'up' : 'dn'}">${esc(STAT_SHORT_ES[k] || k)} ${v > 0 ? '+' : '−'}${Math.abs(v)} (${mult})</span>`;
      }).join('');
    const volChips = formatVolatileChips(poke, this.dex);
    const allChips = boostChips + volChips;

    const bs = sp.baseStats || {};
    const statOrder = ['hp', 'atk', 'def', 'spa', 'spd', 'spe'];
    const statRows = statOrder.map((k) => {
      const base = bs[k] ?? 0;
      const stage = k === 'hp' ? 0 : (poke.boosts[k] || 0);
      let valHtml = '';
      let pct = Math.min(100, (base / 180) * 100);
      if (isSelf && k === 'hp' && poke.hpExact && poke.maxhp != null) {
        valHtml = `${poke.maxhp}`;
        pct = Math.min(100, (poke.maxhp / 500) * 100);
      } else if (isSelf && poke.stats?.[k] != null) {
        valHtml = `${poke.stats[k]}`;
        pct = Math.min(100, (poke.stats[k] / 400) * 100);
      } else {
        const [min, max] = statRangeAtLevel(base, poke.level, k === 'hp');
        valHtml = `${min}–${max}`;
        pct = Math.min(100, (base / 180) * 100);
      }
      const stageBadge = stage !== 0 ? `<em class="${stage > 0 ? 'up' : 'dn'}">${stageMultiplier(stage)}</em>` : '';
      return `<div class="bt-strow"><span>${esc(STAT_SHORT_ES[k])}</span><b>${valHtml}${stageBadge}</b><div class="bt-stbar"><i style="width:${pct}%"></i></div></div>`;
    }).join('');

    let abHtml = '';
    if (poke.ability || (isSelf && poke.baseAbility)) {
      const abName = this.dex.abilityName(poke.ability || poke.baseAbility);
      abHtml = `<span class="bt-meta-val">${esc(abName)}</span>`;
    } else {
      const possible = Object.values(sp.abilities || {}).filter(Boolean).map((a) => this.dex.abilityName(a));
      abHtml = `<span class="mu">Sin revelar${possible.length ? ` · Posibles: ${esc(possible.join(', '))}` : ''}</span>`;
    }

    let itemHtml = '';
    if (isSelf) {
      itemHtml = poke.item
        ? `<span class="bt-meta-val">${esc(this.dex.itemName(poke.item))}</span>`
        : poke.itemConsumed && poke.lastItemAction
          ? `<span class="mu">Ninguno (consumió ${esc(this.dex.itemName(poke.lastItemAction))})</span>`
          : '<span class="mu">Ninguno</span>';
    } else if (poke.item) {
      itemHtml = `<span class="bt-meta-val">${esc(this.dex.itemName(poke.item))}</span>`;
    } else if (poke.itemConsumed && poke.lastItemAction) {
      itemHtml = `<span class="mu">Sin objeto (perdió/usó ${esc(this.dex.itemName(poke.lastItemAction))})</span>`;
    } else if (poke.isPreview) {
      itemHtml = poke.hasItem
        ? '<span class="mu">Lleva objeto (sin revelar)</span>'
        : '<span class="mu">Ninguno</span>';
    } else {
      itemHtml = '<span class="mu">Sin revelar</span>';
    }

    let movesHtml = '';
    const isDoubles = state.isDoubles();
    const foe0 = isSelf ? state.getFoeActive(0) : null;
    const foe1 = isSelf && isDoubles ? state.getFoeActive(1) : null;
    const aliveFoe0 = foe0 && !foe0.fainted && !foe0.commanding ? foe0 : null;
    const aliveFoe1 = foe1 && !foe1.fainted && !foe1.commanding ? foe1 : null;
    const effPillShort = (mult, prefix = '') => {
      if (mult === 0) return `<span class="bt-eff eff-0">${prefix}×0</span>`;
      if (mult >= 4) return `<span class="bt-eff eff-4">${prefix}×4</span>`;
      if (mult >= 2) return `<span class="bt-eff eff-2">${prefix}×2</span>`;
      if (mult <= 0.25) return `<span class="bt-eff eff-q">${prefix}×¼</span>`;
      if (mult <= 0.5) return `<span class="bt-eff eff-h">${prefix}×½</span>`;
      return '';
    };
    if (poke.moves.length) {
      movesHtml = `<div class="bt-tip-sec"><span class="eyb">${isSelf ? 'Movimientos' : 'Movimientos revelados'}</span><div class="bt-tip-mvs">${poke.moves.map((m) => {
        const rawMv = String(m.id || m.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const normMv = /^return\d+$/.test(rawMv) ? 'return' : /^frustration\d+$/.test(rawMv) ? 'frustration' : (m.id || m.name);
        const mv = Dex.moves.get(normMv);
        const moveType = mv.type || 'Normal';
        const moveCat = mv.category || 'Status';
        const [, color] = this.dex.typeInfo(moveType);
        const ppText = isSelf
          ? `${m.pp ?? '—'}/${m.maxpp ?? '—'} PP`
          : `${m.ppUsed || 0} uso${(m.ppUsed || 0) === 1 ? '' : 's'}${m.maxpp ? ` / ~${m.maxpp} PP` : ''}`;
        let effHtml = '';
        const isDamaging = mv.exists && moveCat !== 'Status' && (mv.basePower > 0 || Boolean(mv.basePowerCallback));
        if (isSelf && isDamaging) {
          if (isDoubles) {
            if (aliveFoe0 && aliveFoe1) {
              const m0 = this.dex.moveEffectiveness(mv, state.getEffectiveTypes(aliveFoe0), poke);
              const m1 = this.dex.moveEffectiveness(mv, state.getEffectiveTypes(aliveFoe1), poke);
              if (m0 === m1) {
                effHtml = effPillShort(m0);
              } else {
                const p0 = effPillShort(m0, 'I ');
                const p1 = effPillShort(m1, 'D ');
                if (p0 || p1) effHtml = `<span class="bt-mv-eff-row">${p0}${p1}</span>`;
              }
            } else if (aliveFoe0) {
              effHtml = effPillShort(this.dex.moveEffectiveness(mv, state.getEffectiveTypes(aliveFoe0), poke));
            } else if (aliveFoe1) {
              effHtml = effPillShort(this.dex.moveEffectiveness(mv, state.getEffectiveTypes(aliveFoe1), poke));
            }
          } else if (aliveFoe0) {
            effHtml = effPillShort(this.dex.moveEffectiveness(mv, state.getEffectiveTypes(aliveFoe0), poke));
          }
        }
        return `<div class="bt-tip-mv" style="--tc:${color}"><div class="bt-tip-mv-hd"><b>${esc(this.dex.moveName(normMv))}</b>${effHtml}</div><small>${esc(ppText)}</small></div>`;
      }).join('')}</div></div>`;
    } else if (!isSelf) {
      movesHtml = `<div class="bt-tip-sec"><span class="eyb">Movimientos revelados</span><p class="mu" style="margin-top:4px">Ninguno revelado todavía.</p></div>`;
    }

    return `
      <div class="bt-tip-hd">
        <div>
          <b>${esc(name)}</b> ${genderSym} <span class="bt-lvl">Nv. ${poke.level}</span>
          <div class="bt-tip-types">${types.map((t) => typePill(t, this.dex)).join('')}${megaLine}${teraLine}</div>
        </div>
        ${statusPill(poke.status)}
      </div>
      <div class="bt-tip-hp">
        <span>${esc(hpText)}</span>
        <div class="bt-hpb"><i style="width:${poke.hpPercent}%;background:${poke.hpPercent > 50 ? '#4fd17a' : poke.hpPercent > 20 ? '#f2c94c' : '#ff6b5e'}"></i></div>
      </div>
      ${poke.commanding ? `<div class="bt-tip-cmd">Dentro de ${esc(this.dex.speciesName(poke.commandedTarget || 'Dondozo'))} (Comandar): no puede recibir ataques ni actuar hasta que se debilite.</div>` : ''}
      ${allChips ? `<div class="bt-bchips">${allChips}</div>` : ''}
      <div class="bt-tip-kv">
        <div><span>Habilidad</span>${abHtml}</div>
        <div><span>Objeto</span>${itemHtml}</div>
      </div>
      <div class="bt-tip-sec">
        <span class="eyb">${isSelf ? 'Estadísticas reales' : 'Rango estimado (NV. ' + poke.level + ')'}</span>
        <div class="bt-stgrid">${statRows}</div>
      </div>
      ${movesHtml}
    `;
  }

  _renderMove(anchor, state, tok) {
    const moveId = anchor.dataset.tipId;
    if (moveId === 'recharge') {
      return `
        <div class="bt-tip-hd">
          <div>
            <b>Recargar</b>
            <div class="bt-tip-types">
              ${typePill('normal', this.dex)}
              <span class="tp bt-tp">${this.bridge?.ic?.('status', 13) || ''} Estado</span>
            </div>
          </div>
        </div>
        <p class="bt-tip-desc">Este Pokémon necesita descansar un turno tras usar un ataque de gran potencia.</p>
      `;
    }
    const mv = Dex.moves.get(moveId);
    if (!mv?.exists) return '';

    const moveCat = mv.category || 'Status';
    const name = this.dex.moveName(mv.id);
    let effHtml = '';
    const isDamaging = moveCat !== 'Status' && (mv.basePower > 0 || Boolean(mv.basePowerCallback));
    if (isDamaging) {
      if (state.isDoubles()) {
        const parts = [];
        for (const sl of [0, 1]) {
          const f = state.getFoeActive(sl);
          if (!f || f.fainted || f.commanding) continue;
          const mult = this.dex.moveEffectiveness(mv, state.getEffectiveTypes(f));
          const badge = this.dex.effectivenessBadge(mult);
          const fName = this.dex.speciesName(f.species);
          parts.push(`<span class="bt-eff ${badge.cls}">${esc(fName)}: ${esc(badge.label)}</span>`);
        }
        effHtml = parts.join('');
      } else {
        const foe = state.getFoeActive(0);
        if (foe && !foe.fainted) {
          const mult = this.dex.moveEffectiveness(mv, state.getEffectiveTypes(foe));
          const badge = this.dex.effectivenessBadge(mult);
          effHtml = `<span class="bt-eff ${badge.cls}">${esc(badge.label)}</span>`;
        }
      }
    }

    let ppText = `${mv.pp ?? '—'}`;
    let owned = null;
    for (const sl of state.isDoubles() ? [0, 1] : [0]) {
      const act = state.getMyActive(sl);
      const found = act?.moves?.find((m) => m.id === mv.id);
      if (found) { owned = found; break; }
    }
    if (owned && owned.pp != null) ppText = `${owned.pp}/${owned.maxpp}`;

    const isChampions = /champions/i.test(state?.tier || '');
    const champOv = isChampions ? CHAMPIONS_MOVE_OVERRIDES[mv.id] : null;
    const effectiveAcc = champOv?.accuracy ?? mv.accuracy;
    const acc = effectiveAcc === true ? '—' : `${effectiveAcc}%`;
    const fallbackDesc = champOv?.desc || mv.shortDesc || mv.desc || 'Sin descripción.';
    const moveTarget = anchor.dataset.tipTarget || mv.target || '';
    const tgtMeta = MOVE_TARGET_ES[moveTarget];
    const tgtCls = tgtMeta
      ? (tgtMeta.kind === 'all' && state.isDoubles() ? ' warn' : tgtMeta.kind === 'spread' ? ' spread' : '')
      : '';
    const tgtPill = tgtMeta
      ? `<span class="tp bt-tp bt-tgt-pill${tgtCls}">Blanco · ${esc(tgtMeta.full)}</span>`
      : '';

    this.dex.fetchRichInfo('move', mv.id).then((rich) => {
      if (!rich || tok !== this._reqToken || this.el.hidden) return;
      if (champOv) return;
      const dEl = this.el.querySelector('.bt-tip-desc');
      const pEl = this.el.querySelector('.bt-tip-pills');
      if (dEl) {
        if (rich.desc) dEl.textContent = rich.desc;
        else if (rich.pillsHtml) dEl.hidden = true;
      }
      if (pEl && rich.pillsHtml) pEl.innerHTML = sanitizePillsHtml(rich.pillsHtml);
      if (this._activeEl) this._position(this._activeEl);
    }).catch(() => {});

    return `
      <div class="bt-tip-hd">
        <div>
          <b>${esc(name)}</b>
          <div class="bt-tip-types">
            ${typePill(mv.type, this.dex)}
            <span class="tp bt-tp">${this.bridge?.ic?.(moveCat.toLowerCase(), 13) || ''} ${esc(CAT_ES[moveCat] || moveCat)}</span>
            ${effHtml}
          </div>
        </div>
        ${tgtPill}
      </div>
      <div class="bt-mv-grid">
        <div><span>Potencia</span><b>${mv.basePower || '—'}</b></div>
        <div><span>Precisión</span><b>${esc(acc)}</b></div>
        <div><span>PP</span><b>${esc(ppText)}</b></div>
        <div><span>Prioridad</span><b>${mv.priority > 0 ? '+' : ''}${mv.priority}</b></div>
      </div>
      <p class="bt-tip-desc">${esc(fallbackDesc)}</p>
      <ul class="dt bt-tip-pills">${champOv?.pills?.length ? champOv.pills.map(([k, v]) => `<li><span class="pc">${esc(k)}</span><span>${esc(v)}</span></li>`).join('') : ''}</ul>
    `;
  }

  _renderAbility(anchor, state, tok) {
    const abId = anchor.dataset.tipId;
    const ab = Dex.abilities.get(abId);
    if (!ab?.exists) return '';

    const name = this.dex.abilityName(ab.id);
    const isChampions = /champions/i.test(state?.tier || '');
    const champAb = isChampions ? CHAMPIONS_ABILITY_OVERRIDES[ab.id] : null;
    const fallbackDesc = champAb?.desc || ab.shortDesc || ab.desc || 'Sin descripción.';

    this.dex.fetchRichInfo('ability', ab.id).then((rich) => {
      if (!rich || tok !== this._reqToken || this.el.hidden) return;
      if (champAb) return;
      const dEl = this.el.querySelector('.bt-tip-desc');
      const pEl = this.el.querySelector('.bt-tip-pills');
      if (dEl) {
        if (rich.desc) dEl.textContent = rich.desc;
        else if (rich.pillsHtml) dEl.hidden = true;
      }
      if (pEl && rich.pillsHtml) pEl.innerHTML = sanitizePillsHtml(rich.pillsHtml);
      if (this._activeEl) this._position(this._activeEl);
    }).catch(() => {});

    return `
      <div class="bt-tip-hd"><b>${esc(name)}</b><span class="bt-lvl">Habilidad</span></div>
      <p class="bt-tip-desc">${esc(fallbackDesc)}</p>
      <ul class="dt bt-tip-pills">${champAb?.pills?.length ? champAb.pills.map(([k, v]) => `<li><span class="pc">${esc(k)}</span><span>${esc(v)}</span></li>`).join('') : ''}</ul>
    `;
  }

  _renderItem(anchor, tok) {
    const itemId = anchor.dataset.tipId;
    const it = Dex.items.get(itemId);
    if (!it?.exists) return '';

    const name = this.dex.itemName(it.id);
    const fallbackDesc = it.shortDesc || it.desc || 'Sin descripción.';

    this.dex.fetchRichInfo('item', it.id).then((rich) => {
      if (!rich || tok !== this._reqToken || this.el.hidden) return;
      const dEl = this.el.querySelector('.bt-tip-desc');
      const pEl = this.el.querySelector('.bt-tip-pills');
      if (dEl) {
        if (rich.desc) dEl.textContent = rich.desc;
        else if (rich.pillsHtml) dEl.hidden = true;
      }
      if (pEl && rich.pillsHtml) pEl.innerHTML = sanitizePillsHtml(rich.pillsHtml);
      if (this._activeEl) this._position(this._activeEl);
    }).catch(() => {});

    return `
      <div class="bt-tip-hd"><b>${esc(name)}</b><span class="bt-lvl">Objeto</span></div>
      <p class="bt-tip-desc">${esc(fallbackDesc)}</p>
      <ul class="dt bt-tip-pills"></ul>
    `;
  }
}
