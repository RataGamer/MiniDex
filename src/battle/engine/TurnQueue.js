/**
 * Sequential battle protocol playback queue.
 * Groups metadata lines instantly while pacing visible battle actions so
 * animations, HP bar transitions, and callouts play out smoothly.
 */

const BEAT_DELAYS = {
  switch: 1120,
  drag: 1120,
  replace: 780,
  move: 1220,
  '-damage': 1080,
  '-heal': 960,
  faint: 1220,
  '-mega': 1380,
  '-terastallize': 1380,
  '-status': 900,
  '-curestatus': 780,
  cant: 840,
  '-boost': 820,
  '-unboost': 820,
  '-setboost': 820,
  '-clearboost': 720,
  '-clearallboost': 720,
  '-clearpositiveboost': 720,
  '-clearnegativeboost': 720,
  '-copyboost': 720,
  '-invertboost': 720,
  '-ability': 780,
  '-item': 780,
  '-enditem': 800,
  '-weather': 820,
  '-fieldstart': 820,
  '-fieldend': 680,
  '-sidestart': 840,
  '-sideend': 720,
  '-start': 740,
  '-end': 620,
  '-transform': 840,
  '-formechange': 840,
  detailschange: 840,
  '-miss': 740,
  '-fail': 740,
  '-immune': 780,
  turn: 480,
  win: 700,
  tie: 700,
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

    for (let i = 0; i < rawLines.length; i++) {
      const line = rawLines[i];
      const cmd = getCmd(line);
      if (!cmd || isSilentLine(line)) {
        pendingInstant.push(line);
        continue;
      }

      if (cmd === 'detailschange' && i + 1 < rawLines.length && getCmd(rawLines[i + 1]) === '-mega') {
        if (pendingInstant.length) {
          this._queue.push({ lines: pendingInstant, delay: 0 });
          pendingInstant = [];
        }
        this._queue.push({ lines: [line, rawLines[i + 1]], delay: BEAT_DELAYS['-mega'] });
        i += 1;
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
