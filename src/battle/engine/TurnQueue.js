/**
 * Sequential battle protocol playback queue.
 * Groups metadata lines instantly while pacing visible battle actions so
 * animations, HP bar transitions, and callouts play out smoothly.
 */

const BEAT_DELAYS = {
  switch: 780,
  drag: 780,
  replace: 540,
  move: 820,
  '-damage': 740,
  '-heal': 700,
  faint: 880,
  '-terastallize': 920,
  '-status': 600,
  '-curestatus': 540,
  cant: 580,
  '-boost': 540,
  '-unboost': 540,
  '-setboost': 540,
  '-clearboost': 460,
  '-clearallboost': 460,
  '-clearpositiveboost': 460,
  '-clearnegativeboost': 460,
  '-copyboost': 460,
  '-invertboost': 460,
  '-ability': 500,
  '-item': 500,
  '-enditem': 520,
  '-weather': 520,
  '-fieldstart': 520,
  '-fieldend': 420,
  '-sidestart': 500,
  '-sideend': 420,
  '-start': 480,
  '-end': 380,
  '-transform': 580,
  '-formechange': 580,
  detailschange: 580,
  '-miss': 450,
  '-fail': 450,
  '-immune': 480,
  turn: 280,
  win: 450,
  tie: 450,
};

const MODIFIER_CMDS = new Set([
  '-crit',
  '-supereffective',
  '-resisted',
  '-hitcount',
  '-activate',
]);

function getCmd(line) {
  if (!line || !line.startsWith('|')) return '';
  const idx = line.indexOf('|', 1);
  return idx < 0 ? line.slice(1) : line.slice(1, idx);
}

function isSilentLine(line) {
  return line.includes('|[silent]') || line.includes('|[upkeep]');
}

export class TurnQueue {
  constructor({ onBeat, onIdle, speed = 1 } = {}) {
    this.onBeat = onBeat || (() => {});
    this.onIdle = onIdle || (() => {});
    this._speed = speed;
    this._queue = []; // Array<{ lines: string[], delay: number }>
    this._timer = null;
    this._playing = false;
  }

  setSpeed(multiplier) {
    this._speed = Math.max(0.25, Math.min(2, Number(multiplier) || 1));
  }

  isPlaying() {
    return this._playing;
  }

  enqueue(chunk) {
    if (!chunk) return;
    const rawLines = chunk.split('\n');
    let pendingInstant = [];

    for (const line of rawLines) {
      const cmd = getCmd(line);
      if (!cmd || isSilentLine(line)) {
        pendingInstant.push(line);
        continue;
      }

      if (MODIFIER_CMDS.has(cmd)) {
        // Attach hit/effectiveness modifiers onto the previous visual beat when possible
        const lastBeat = this._queue[this._queue.length - 1];
        if (lastBeat && pendingInstant.length === 0) {
          lastBeat.lines.push(line);
          continue;
        }
        pendingInstant.push(line);
        continue;
      }

      const delay = BEAT_DELAYS[cmd];
      if (delay != null) {
        if (pendingInstant.length) {
          this._queue.push({ lines: pendingInstant, delay: 0 });
          pendingInstant = [];
        }
        this._queue.push({ lines: [line], delay });
      } else {
        // Metadata lines (player, teamsize, rule, request, upkeep, etc.)
        pendingInstant.push(line);
      }
    }

    if (pendingInstant.length) {
      this._queue.push({ lines: pendingInstant, delay: 0 });
    }

    if (!this._playing) this._pump();
  }

  _pump() {
    if (!this._queue.length) {
      this._playing = false;
      this._timer = null;
      this.onIdle();
      return;
    }

    this._playing = true;
    const beat = this._queue.shift();

    // Flush consecutive instant metadata beats together cleanly
    const batchLines = [...beat.lines];
    let delay = beat.delay;
    if (delay === 0) {
      while (this._queue.length && this._queue[0].delay === 0) {
        batchLines.push(...this._queue.shift().lines);
      }
    }

    this.onBeat(batchLines, delay > 0);

    if (!this._queue.length && delay === 0) {
      this._playing = false;
      this._timer = null;
      this.onIdle();
      return;
    }

    const scaledDelay = delay > 0 ? Math.round(delay * this._speed) : 0;
    this._timer = setTimeout(() => {
      this._timer = null;
      this._pump();
    }, scaledDelay);
  }

  clear() {
    if (this._timer != null) {
      clearTimeout(this._timer);
      this._timer = null;
    }
    this._queue = [];
    this._playing = false;
  }
}
