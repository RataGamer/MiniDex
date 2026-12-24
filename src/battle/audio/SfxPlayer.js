import { Dex, toID } from '@pkmn/sim';

const SHOWDOWN_CRY_BASE = 'https://play.pokemonshowdown.com/audio/cries/';
const POKEAPI_CRY_BASE = 'https://raw.githubusercontent.com/PokeAPI/cries/main/cries/pokemon/latest/';

function buildCryCandidates(speciesName, dex) {
  const sp = Dex.species.get(speciesName);
  const candidates = [];
  const baseId = toID(sp.baseSpecies || speciesName);
  const formeId = sp.forme ? toID(sp.forme) : '';

  if (formeId) {
    candidates.push(`${SHOWDOWN_CRY_BASE}${baseId}-${formeId}.mp3`);
  }
  if (baseId) {
    candidates.push(`${SHOWDOWN_CRY_BASE}${baseId}.mp3`);
  }

  const entry = dex?.speciesEntry?.(speciesName);
  const apiId = entry?.id || sp.num;
  if (apiId > 0) {
    candidates.push(`${POKEAPI_CRY_BASE}${apiId}.ogg`);
  }

  return [...new Set(candidates)];
}

export class SfxPlayer {
  constructor({ volume = 0.1, muted = false } = {}) {
    this.volume = Math.max(0, Math.min(1, Number.isFinite(Number(volume)) ? Number(volume) : 0.1));
    this.muted = Boolean(muted);
    this._ctx = null;
    this._destroyed = false;
    this._activeAudio = new Set();
    this._timers = new Set();
    this._cryCache = new Map(); // speciesId -> working URL (or '')
  }

  setVolume(vol) {
    const v = Math.max(0, Math.min(1, Number(vol)));
    this.volume = Number.isFinite(v) ? v : 0.1;
    for (const a of this._activeAudio) {
      a.volume = this.muted ? 0 : this.volume;
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    for (const a of this._activeAudio) {
      a.muted = this.muted;
      if (this.muted) a.pause();
    }
  }

  _canPlay() {
    return !this._destroyed && !this.muted && this.volume > 0.001;
  }

  _getCtx() {
    if (this._destroyed) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this._ctx) {
      try {
        this._ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this._ctx.state === 'suspended') {
      void this._ctx.resume().catch(() => {});
    }
    return this._ctx.state === 'running' ? this._ctx : null;
  }

  _schedule(fn, delayMs) {
    if (delayMs <= 0) {
      fn();
      return;
    }
    const id = setTimeout(() => {
      this._timers.delete(id);
      if (!this._destroyed) fn();
    }, delayMs);
    this._timers.add(id);
  }

  _playTone({ freq, endFreq = null, type = 'sine', duration = 0.14, gainScale = 0.35, startOffset = 0 }) {
    if (!this._canPlay()) return;
    const ctx = this._getCtx();
    if (!ctx) return;

    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const peak = Math.max(0.0001, this.volume * gainScale);

    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq != null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + Math.min(0.015, duration * 0.2));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playBallPop(delayMs = 0) {
    this._schedule(() => {
      this._playTone({ freq: 260, endFreq: 740, type: 'triangle', duration: 0.1, gainScale: 0.35 });
    }, delayMs);
  }

  playCry(speciesName, dex, delayMs = 0) {
    if (!speciesName || !this._canPlay()) return;
    this._schedule(() => {
      if (!this._canPlay()) return;
      const spId = toID(speciesName);
      const cached = this._cryCache.get(spId);
      const urls = cached === ''
        ? []
        : cached
          ? [cached]
          : buildCryCandidates(speciesName, dex);
      if (!urls.length) return;

      const tryUrl = (idx) => {
        if (this._destroyed || !this._canPlay() || idx >= urls.length) {
          if (idx >= urls.length && !cached) this._cryCache.set(spId, '');
          return;
        }
        const audio = new Audio(urls[idx]);
        audio.volume = this.volume;
        audio.muted = this.muted;
        this._activeAudio.add(audio);

        const cleanup = () => {
          this._activeAudio.delete(audio);
          audio.removeEventListener('ended', cleanup);
          audio.removeEventListener('error', onError);
        };
        const onError = () => {
          cleanup();
          tryUrl(idx + 1);
        };

        audio.addEventListener('ended', cleanup);
        audio.addEventListener('error', onError);
        void audio.play()
          .then(() => {
            this._cryCache.set(spId, urls[idx]);
          })
          .catch((err) => {
            cleanup();
            if (err?.name === 'NotAllowedError') return;
            tryUrl(idx + 1);
          });
      };

      tryUrl(0);
    }, delayMs);
  }

  playHit(intensity = 'normal') {
    if (intensity === 'super') {
      this._playTone({ freq: 240, endFreq: 68, type: 'sawtooth', duration: 0.16, gainScale: 0.42 });
      this._playTone({ freq: 920, endFreq: 310, type: 'triangle', duration: 0.11, gainScale: 0.25, startOffset: 0.02 });
    } else {
      this._playTone({ freq: 170, endFreq: 62, type: 'square', duration: 0.11, gainScale: 0.28 });
    }
  }

  playBoost(isUp = true) {
    if (isUp) {
      this._playTone({ freq: 392, endFreq: 523, type: 'triangle', duration: 0.11, gainScale: 0.28 });
      this._playTone({ freq: 523, endFreq: 698, type: 'triangle', duration: 0.13, gainScale: 0.28, startOffset: 0.08 });
    } else {
      this._playTone({ freq: 440, endFreq: 311, type: 'triangle', duration: 0.11, gainScale: 0.26 });
      this._playTone({ freq: 311, endFreq: 220, type: 'triangle', duration: 0.14, gainScale: 0.26, startOffset: 0.08 });
    }
  }

  playHeal() {
    this._playTone({ freq: 523, type: 'sine', duration: 0.12, gainScale: 0.24 });
    this._playTone({ freq: 659, type: 'sine', duration: 0.12, gainScale: 0.24, startOffset: 0.08 });
    this._playTone({ freq: 784, type: 'sine', duration: 0.18, gainScale: 0.24, startOffset: 0.16 });
  }

  playMega() {
    this._playTone({ freq: 523, endFreq: 784, type: 'triangle', duration: 0.2, gainScale: 0.24 });
    this._playTone({ freq: 659, endFreq: 988, type: 'sine', duration: 0.24, gainScale: 0.24, startOffset: 0.08 });
    this._playTone({ freq: 784, endFreq: 1175, type: 'triangle', duration: 0.28, gainScale: 0.22, startOffset: 0.16 });
    this._playTone({ freq: 1047, endFreq: 1568, type: 'sine', duration: 0.34, gainScale: 0.2, startOffset: 0.24 });
  }

  playTera() {
    this._playTone({ freq: 659, endFreq: 1318, type: 'sine', duration: 0.22, gainScale: 0.26 });
    this._playTone({ freq: 988, endFreq: 1568, type: 'triangle', duration: 0.26, gainScale: 0.22, startOffset: 0.06 });
    this._playTone({ freq: 1318, type: 'sine', duration: 0.3, gainScale: 0.18, startOffset: 0.14 });
  }

  playFaint() {
    this._playTone({ freq: 420, endFreq: 95, type: 'sawtooth', duration: 0.42, gainScale: 0.26 });
  }

  destroy() {
    this._destroyed = true;
    for (const id of this._timers) clearTimeout(id);
    this._timers.clear();
    for (const a of this._activeAudio) {
      a.pause();
      a.removeAttribute('src');
    }
    this._activeAudio.clear();
    if (this._ctx) {
      void this._ctx.close().catch(() => {});
      this._ctx = null;
    }
  }
}
