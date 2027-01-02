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
import { FIELD_INFO_ES } from '../i18n/fieldInfo.js';
import { formatVolatileChips } from '../engine/BattleState.js';
import { CHAMPIONS_MOVE_OVERRIDES, CHAMPIONS_ABILITY_OVERRIDES } from '../engine/ChampionsFormat.js';
import { esc, genderBadgeHtml, hpColor, liveMove, moveEffHtml, moveMatchups, nameWithoutGender } from './utils.js';
import { typeColor, typeIconSvg } from './typeIcons.js';

function typePill(typeName, dex) {
  return `<span class="bt-tip-type" style="--tc:${typeColor(typeName)}"><i>${typeIconSvg(typeName, 18)}</i>${esc(dex.typeInfo(typeName)[0])}</span>`;
}

const sheetRow = (label, valueHtml) => `<div class="bt-tip-row"><span>${label}</span>${valueHtml}</div>`;

const STAGE_OBSTACLES = [
  ['.bt-dock button, .bt-dock .bt-prompt', 4],
  ['.bt-plate', 3],
  ['.bt-unit .bt-sprite', 2.5],
  ['.bt-team-strip, .bt-brand, .bt-side-btns, .bt-center-hud', 0.6],
];
const PANEL_OBSTACLES = [
  ['.bt-dock button', 4],
  ['.bt-sheet', 2.5],
  ['.bt-tpa-mon', 2],
  ['.bt-fcard, .bt-team-mini', 1],
];
const TIP_GROUPS = '.bt-drawer, .bt-sheet, .bt-mv-grid-btn, .bt-team-foe, .bt-tpa-grid, .bt-tp-grid, .bt-team-row, .bt-team-strip';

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
      if (!target || !target.matches(':focus-visible')) return;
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
    if (target.closest('[data-enter]')) return;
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
    else if (kind === 'field') html = this._renderField(anchor);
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

  _positionBySheet(anchor) {
    const sheet = anchor.closest?.('.bt-sheet');
    if (!sheet) return false;
    const el = this.el;
    const pad = 10;
    const gap = 12;
    const s = sheet.getBoundingClientRect();
    if (window.innerWidth > window.innerHeight) {
      const room = window.innerWidth - s.right - gap - pad;
      if (room < 240) return false;
      el.style.width = `${Math.min(el.offsetWidth, room)}px`;
      el.style.left = `${Math.round(s.right + gap)}px`;
      el.style.top = `${Math.round(Math.max(pad, Math.min(s.top, window.innerHeight - el.offsetHeight - pad)))}px`;
      return true;
    }
    const a = anchor.getBoundingClientRect();
    const width = Math.min(s.width, window.innerWidth - pad * 2);
    el.style.width = `${width}px`;
    const top = s.top - gap - el.offsetHeight;
    if (top < pad && pad + el.offsetHeight > a.top - 4) {
      el.style.width = '';
      return false;
    }
    el.style.left = `${Math.round(s.left + (s.width - width) / 2)}px`;
    el.style.top = `${Math.round(Math.max(pad, top))}px`;
    return true;
  }

  _positionByTeamStrip(anchor) {
    const strip = anchor.closest?.('.bt-team-strip.self');
    if (!strip) return false;
    const el = this.el;
    const pad = 10;
    const gap = 12;
    const s = strip.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const beside = s.right + gap + w <= window.innerWidth - pad;
    const left = beside ? s.right + gap : Math.max(pad, (window.innerWidth - w) / 2);
    const top = beside ? s.bottom - h : s.top - gap - h;
    if (!beside && top < pad) return false;
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(Math.max(pad, top))}px`;
    return true;
  }

  _positionByEndTeam(anchor) {
    if (!anchor.closest?.('.bt-dock[data-view="end"] .bt-dock-team')) return false;
    const el = this.el;
    const pad = 10;
    const gap = 10;
    const a = anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const fitsRight = a.right + gap + w <= window.innerWidth - pad;
    const fitsLeft = a.left - gap - w >= pad;
    if (!fitsRight && !fitsLeft) return false;
    const left = fitsRight ? a.right + gap : a.left - gap - w;
    const actions = this.root?.querySelector('.bt-end-actions')?.getBoundingClientRect();
    const wanted = Math.max(a.top + (a.height - h) / 2, actions ? actions.bottom + gap : pad);
    const top = Math.max(pad, Math.min(window.innerHeight - h - pad, wanted));
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
    return true;
  }

  _positionByInfoPanel(anchor) {
    const panel = anchor.closest?.('#bt-info-panel');
    if (!panel) return false;
    const el = this.el;
    const pad = 10;
    el.style.left = '0px';
    const h = el.offsetHeight;
    const left = panel.getBoundingClientRect().left - 12 - el.offsetWidth;
    if (left < pad) return false;
    const a = anchor.getBoundingClientRect();
    const top = Math.max(pad, Math.min(window.innerHeight - h - pad, a.top));
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
    return true;
  }

  _positionByFieldPill(anchor) {
    if (!anchor.matches?.('.bt-fpill, .bt-cond')) return false;
    const el = this.el;
    const pad = 10;
    const gap = 10;
    const a = anchor.getBoundingClientRect();
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const maxLeft = window.innerWidth - w - pad;
    const maxTop = window.innerHeight - h - pad;
    let left = a.right + gap;
    let top = a.top;
    if (left > maxLeft) left = a.left - gap - w;
    if (left < pad) {
      left = Math.max(pad, Math.min(maxLeft, a.left));
      top = a.bottom + gap > maxTop ? a.top - gap - h : a.bottom + gap;
    }
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(Math.max(pad, Math.min(maxTop, top)))}px`;
    return true;
  }

  _positionByPlates(anchor) {
    if (window.innerWidth <= window.innerHeight) return false;
    const plate = anchor.closest?.('.bt-plate');
    const foe = Boolean(anchor.closest?.('.bt-team-strip.foe, .bt-plate.foe'));
    if (!plate && !foe) return false;
    const el = this.el;
    const pad = 10;
    const gap = 12;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    let left;
    let top;
    if (foe) {
      const plates = [...this.root.querySelectorAll('.bt-plate.foe')]
        .map((n) => n.getBoundingClientRect())
        .filter((b) => b.width && b.height);
      if (!plates.length) return false;
      left = Math.min(...plates.map((b) => b.left)) - gap - w;
      top = pad;
      if (left < pad) return false;
    } else {
      const b = plate.getBoundingClientRect();
      left = Math.max(pad, Math.min(window.innerWidth - w - pad, b.left + (b.width - w) / 2));
      top = b.top - gap - h;
      if (top < pad) return false;
    }
    el.style.left = `${Math.round(left)}px`;
    el.style.top = `${Math.round(top)}px`;
    return true;
  }

  _position(anchor) {
    const el = this.el;
    el.style.maxHeight = '';
    el.style.width = '';
    if (this._positionByFieldPill(anchor) || this._positionBySheet(anchor) || this._positionByTeamStrip(anchor) || this._positionByEndTeam(anchor) || this._positionByInfoPanel(anchor) || this._positionByPlates(anchor)) return;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const pad = 10;
    const gap = 12;
    const w = el.offsetWidth || 330;
    const h = el.offsetHeight || 220;
    const landscape = vw > vh;
    const a = (anchor.querySelector?.('.bt-sprite') || anchor).getBoundingClientRect();
    const g = (anchor.closest?.(TIP_GROUPS) || anchor).getBoundingClientRect();
    const overlap = (r, x, y) => Math.max(0, Math.min(r.right, x + w) - Math.max(r.left, x))
      * Math.max(0, Math.min(r.bottom, y + h) - Math.max(r.top, y));

    const view = this.root?.querySelector('.bt-dock')?.dataset.view || '';
    const inPanel = ['team', 'end', 'notice', 'preview'].includes(view);
    const obstacles = [[a, 14]];
    for (const [sel, weight] of inPanel ? PANEL_OBSTACLES : STAGE_OBSTACLES) {
      this.root?.querySelectorAll(sel).forEach((node) => {
        if (node === anchor) return;
        const r = node.getBoundingClientRect();
        if (r.width && r.height) obstacles.push([r, weight]);
      });
    }

    const clampX = (x) => Math.max(pad, Math.min(vw - w - pad, x));
    const clampY = (y) => Math.max(pad, Math.min(vh - h - pad, y));
    const midX = a.left + a.width / 2;
    const midY = a.top + a.height / 2;
    const xs = [g.left - gap - w, g.right + gap, a.left - gap - w, a.right + gap, midX - w / 2, pad, vw - w - pad];
    const ys = [midY - h / 2, a.top, a.bottom - h, a.top - gap - h, a.bottom + gap, g.top - gap - h, g.bottom + gap, pad, vh - h - pad];
    for (const [o] of obstacles) {
      xs.push(o.left - gap - w, o.right + gap);
      ys.push(o.top - gap - h, o.bottom + gap);
    }
    const last = this._lastPlace?.anchor === anchor ? this._lastPlace : null;

    let best = null;
    for (const rawX of xs) {
      for (const rawY of ys) {
        const x = clampX(rawX);
        const y = clampY(rawY);
        let cost = Math.hypot(x + w / 2 - midX, y + h / 2 - midY) / 230;
        for (const [r, weight] of obstacles) {
          cost += weight * (overlap(r, x, y) / Math.min(r.width * r.height, w * h));
        }
        const beside = x + w <= a.left || x >= a.right;
        if (landscape && !beside) cost += 0.8;
        if (last && Math.abs(last.x - x) > 2) cost += 0.6;
        if (!best || cost < best.cost) best = { cost, x, y };
      }
    }

    if (!landscape && overlap(a, best.x, best.y) > 0 && a.width * a.height < vw * vh * 0.25) {
      const above = a.top - gap - pad;
      const below = vh - a.bottom - gap - pad;
      const room = Math.max(above, below, 150);
      el.style.maxHeight = `${Math.floor(room)}px`;
      best.y = above >= below ? Math.max(pad, a.top - gap - Math.min(h, room)) : a.bottom + gap;
    }
    this._lastPlace = { anchor, x: best.x };
    el.style.left = `${Math.round(best.x)}px`;
    el.style.top = `${Math.round(best.y)}px`;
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
      else if (kind === 'field') html = this._renderField(anchor);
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
        return `<div class="bt-tip-hd foe"><div class="bt-tip-id"><b>Pokémon sin revelar</b></div></div><p class="bt-tip-desc">El rival aún no ha sacado este Pokémon al combate.</p>`;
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

    const megaLine = poke.isMega
      ? '<span class="bt-tip-tag mega">✦ Mega</span>'
      : '';
    const teraLine = !state.terastalDisabled && (isSelf || poke.teraRevealed) && poke.teraType
      ? `<span class="bt-tip-tag tera">✦ Tera ${esc(this.dex.typeName(poke.teraType))}${poke.terastallized ? ' (Activo)' : ''}</span>`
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
    let movesRow = '';
    if (poke.moves.length) {
      movesHtml = `<div class="bt-tip-sec"><h4>${isSelf ? 'Movimientos' : 'Movimientos revelados'}</h4><div class="bt-tip-mvs">${poke.moves.map((m) => {
        const rawMv = String(m.id || m.name || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const normMv = /^return\d+$/.test(rawMv) ? 'return' : /^frustration\d+$/.test(rawMv) ? 'frustration' : (m.id || m.name);
        const mv = liveMove(Dex.moves.get(normMv), poke, state);
        const moveType = mv.type || 'Normal';
        const color = typeColor(moveType);
        const ppText = isSelf
          ? `${m.pp ?? '—'}/${m.maxpp ?? '—'} PP`
          : `${m.ppUsed || 0} uso${(m.ppUsed || 0) === 1 ? '' : 's'}${m.maxpp ? ` / ~${m.maxpp} PP` : ''}`;
        const effHtml = isSelf ? moveEffHtml(mv, poke, state, this.dex, { short: true }) : '';
        return `<div class="bt-tip-mv" style="--tc:${color}"><i>${typeIconSvg(moveType, 16)}</i><b>${esc(this.dex.moveName(normMv))}</b><small>${effHtml}<span>${esc(ppText)}</span></small></div>`;
      }).join('')}</div></div>`;
    } else if (!isSelf && !poke.isPreview) {
      movesRow = sheetRow('Movimientos', '<span class="mu">Sin revelar</span>');
    }

    const art = this.dex.staticSpriteChain(poke.transformedSpecies || poke.species, { shiny: poke.shiny })[0] || '';
    return `
      <div class="bt-tip-hd ${isSelf ? 'self' : 'foe'}">
        ${art ? `<img src="${esc(art)}" alt="">` : ''}
        <div class="bt-tip-id">
          <b>${esc(nameWithoutGender(name))} ${genderBadgeHtml(poke.gender)}</b><span class="bt-tip-sub">Nv. ${poke.level}</span>${statusPill(poke.status)}
          <div class="bt-tip-types">${types.map((t) => typePill(t, this.dex)).join('')}${megaLine}${teraLine}</div>
        </div>
      </div>
      <div class="bt-tip-hp">
        <div class="bt-hpb"><i style="width:${poke.hpPercent}%;background:${hpColor(poke.hpPercent)}"></i></div>
        <span>${esc(hpText)}</span>
      </div>
      ${poke.commanding ? `<p class="bt-tip-desc">Dentro de ${esc(this.dex.speciesName(poke.commandedTarget || 'Dondozo'))} (Comandar): no puede recibir ataques ni actuar hasta que se debilite.</p>` : ''}
      ${allChips ? `<div class="bt-tip-chips">${allChips}</div>` : ''}
      <div class="bt-tip-rows">${sheetRow('Habilidad', abHtml)}${sheetRow('Objeto', itemHtml)}${movesRow}</div>
      <div class="bt-tip-cols${movesHtml ? '' : ' one'}">
        <div class="bt-tip-sec">
          <h4>${isSelf ? 'Estadísticas' : 'Estadísticas (rango)'}</h4>
          <div class="bt-stgrid">${statRows}</div>
        </div>
        ${movesHtml}
      </div>
    `;
  }

  _renderMove(anchor, state, tok) {
    const moveId = anchor.dataset.tipId;
    if (moveId === 'recharge') {
      return `
        <div class="bt-tip-hd move" style="--tc:${typeColor('normal')}">
          <i>${typeIconSvg('normal', 26)}</i>
          <div class="bt-tip-id"><b>Recargar</b><span class="bt-tip-sub">Estado</span></div>
        </div>
        <p class="bt-tip-desc">Este Pokémon necesita descansar un turno tras usar un ataque de gran potencia.</p>
      `;
    }
    const baseMove = Dex.moves.get(moveId);
    if (!baseMove?.exists) return '';

    const userIdx = Number(anchor.dataset.tipUser);
    const user = anchor.dataset.tipUser != null ? state.getMySide()?.pokemon?.[userIdx] || null : null;
    const mv = user ? liveMove(baseMove, user, state) : baseMove;
    const moveCat = mv.category || 'Status';
    const name = this.dex.moveName(mv.id);
    const effHtml = moveMatchups(mv, user, state, this.dex).map(({ name: foeName, eff }) => `
      <div class="bt-tip-eff ${eff.cls}"><span>${esc(foeName)}</span><b>${eff.sym} ${esc(eff.text)} ${eff.mul}</b></div>`).join('');

    let ppText = `${mv.pp ?? '—'}`;
    let owned = user?.moves?.find((m) => m.id === mv.id) || null;
    for (const sl of state.isDoubles() ? [0, 1] : [0]) {
      if (owned) break;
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

    const [typeLabel] = this.dex.typeInfo(mv.type);
    const typeWhy = mv.typeAbility
      ? sheetRow(this.dex.abilityName(mv.typeAbility), `<b class="bt-meta-val">${esc(this.dex.typeInfo(baseMove.type)[0])} → ${esc(typeLabel)}${mv.typeAbility === 'liquidvoice' ? '' : ' (+20 %)'}</b>`)
      : '';
    return `
      <div class="bt-tip-hd move" style="--tc:${typeColor(mv.type)}">
        <i>${typeIconSvg(mv.type, 26)}</i>
        <div class="bt-tip-id"><b>${esc(name)}</b><span class="bt-tip-sub">${esc(typeLabel)} · ${esc(CAT_ES[moveCat] || moveCat)}</span></div>
      </div>
      ${effHtml ? `<div class="bt-tip-effs">${effHtml}</div>` : ''}
      <div class="bt-mv-grid">
        <div><span>Potencia</span><b>${mv.basePower || '—'}</b></div>
        <div><span>Precisión</span><b>${esc(acc)}</b></div>
        <div><span>PP</span><b>${esc(ppText)}</b></div>
        <div><span>Prioridad</span><b>${mv.priority > 0 ? '+' : ''}${mv.priority}</b></div>
      </div>
      ${typeWhy || tgtMeta ? `<div class="bt-tip-rows">${typeWhy}${tgtMeta ? sheetRow('Objetivo', `<b class="bt-meta-val">${esc(tgtMeta.full)}</b>`) : ''}</div>` : ''}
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
      <div class="bt-tip-hd"><div class="bt-tip-id"><b>${esc(name)}</b><span class="bt-tip-sub">Habilidad</span></div></div>
      <p class="bt-tip-desc">${esc(fallbackDesc)}</p>
      <ul class="dt bt-tip-pills">${champAb?.pills?.length ? champAb.pills.map(([k, v]) => `<li><span class="pc">${esc(k)}</span><span>${esc(v)}</span></li>`).join('') : ''}</ul>
    `;
  }

  _renderField(anchor) {
    const id = anchor.dataset.tipId;
    const data = Object.hasOwn(FIELD_INFO_ES, id) ? FIELD_INFO_ES[id] : null;
    if (!data) return '';
    return `
      <div class="bt-tip-hd"><div class="bt-tip-id"><b>${esc(this.dex.conditionName(id))}</b><span class="bt-tip-sub">${esc(data.kind)}</span></div></div>
      <p class="bt-tip-desc">${esc(data.desc)}</p>
      <ul class="dt bt-tip-pills">${data.pills.map(([k, v]) => `<li><span class="pc">${esc(k)}</span><span>${esc(v)}</span></li>`).join('')}</ul>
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
      <div class="bt-tip-hd"><div class="bt-tip-id"><b>${esc(name)}</b><span class="bt-tip-sub">Objeto</span></div></div>
      <p class="bt-tip-desc">${esc(fallbackDesc)}</p>
      <ul class="dt bt-tip-pills"></ul>
    `;
  }
}
