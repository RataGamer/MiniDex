/**
 * Compact vertical feed of up to 3 battle callout pills at the bottom center
 * of the arena. Older pills fade/scale back slightly as newer ones enter.
 */
export class CalloutStack {
  constructor(el, { max = 3, ttlMs = 3500, fadeMs = 260 } = {}) {
    this.el = el;
    this.max = max;
    this.ttlMs = ttlMs;
    this.fadeMs = fadeMs;
    this._items = []; // Array<{ node, timer, fadeTimer, text }>
  }

  _dismiss(item) {
    if (!item || item.closing) return;
    item.closing = true;
    clearTimeout(item.timer);
    item.node.classList.add('out');
    item.fadeTimer = setTimeout(() => {
      item.node.remove();
      const idx = this._items.indexOf(item);
      if (idx >= 0) this._items.splice(idx, 1);
    }, this.fadeMs);
  }

  push(text, tone = '') {
    if (!this.el) return;
    const clean = String(text || '').trim();
    if (!clean) return;
    const last = this._items[this._items.length - 1];
    if (last && !last.closing && last.text === clean) return;

    // Enforce max visible active pills (drop oldest smoothly)
    const active = this._items.filter((i) => !i.closing);
    while (active.length >= this.max) {
      const oldest = active.shift();
      this._dismiss(oldest);
    }

    const node = document.createElement('div');
    node.className = `bt-callout-item${tone ? ` ${tone}` : ''}`;
    node.textContent = clean;
    this.el.appendChild(node);

    const item = { node, text: clean, timer: null, fadeTimer: null, closing: false };
    item.timer = setTimeout(() => this._dismiss(item), this.ttlMs);
    this._items.push(item);
  }

  clear() {
    for (const item of this._items) {
      clearTimeout(item.timer);
      clearTimeout(item.fadeTimer);
      item.node.remove();
    }
    this._items = [];
  }

  destroy() {
    this.clear();
    this.el = null;
  }
}
