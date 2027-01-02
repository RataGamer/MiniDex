const SHOWDOWN_AUDIO_BASE = 'https://play.pokemonshowdown.com/audio/';
const AUDIO_CACHE_NAME = 'minidex-audio-v2';
const MAX_CACHED_BUFFERS = 4;

export const MUSIC_TRACKS = [
  {
    id: 'random',
    label: 'Aleatorio',
    sub: 'Cambia de canción en cada combate',
    icon: '🎲',
    builtIn: true,
  },
  {
    id: 'gen1',
    label: 'Gen I · Kanto',
    sub: 'Rojo / Azul / Amarillo (HGSS)',
    icon: '🔴',
    file: 'hgss-kanto-trainer',
    loopStart: 14.0,
    loopEnd: 95.6532,
    builtIn: true,
  },
  {
    id: 'gen2',
    label: 'Gen II · Johto',
    sub: 'Oro / Plata / Cristal (HGSS)',
    icon: '🟡',
    file: 'hgss-johto-trainer',
    loopStart: 24.7,
    loopEnd: 126.0554,
    builtIn: true,
  },
  {
    id: 'gen3',
    label: 'Gen III · Hoenn',
    sub: 'Rubí / Zafiro / Esmeralda (ROZA)',
    icon: '🟢',
    file: 'oras-trainer',
    loopStart: 14.1,
    loopEnd: 92.0694,
    builtIn: true,
  },
  {
    id: 'gen4',
    label: 'Gen IV · Sinnoh',
    sub: 'Diamante / Perla / Platino',
    icon: '💎',
    file: 'dpp-trainer',
    loopStart: 14.4,
    loopEnd: 97.9191,
    builtIn: true,
  },
  {
    id: 'gen5',
    label: 'Gen V · Teselia',
    sub: 'Negro / Blanco',
    icon: '⚫',
    file: 'bw-trainer',
    loopStart: 14.7,
    loopEnd: 110.1808,
    builtIn: true,
  },
  {
    id: 'gen6',
    label: 'Gen VI · Kalos',
    sub: 'X / Y',
    icon: '🔵',
    file: 'xy-trainer',
    loopStart: 8.6,
    loopEnd: 83.2672,
    builtIn: true,
  },
  {
    id: 'gen7',
    label: 'Gen VII · Alola',
    sub: 'Sol / Luna',
    icon: '🟠',
    file: 'sm-trainer',
    loopStart: 9.1,
    loopEnd: 90.0073,
    builtIn: true,
  },
  {
    id: 'gen8',
    label: 'Gen VIII · Galar',
    sub: 'Espada / Escudo',
    icon: '⚔️',
    localFile: './audio/swsh-trainer.mp3?v=2',
    loopStart: 12.566304,
    loopEnd: 96.287234,
    gainDb: -0.8,
    builtIn: false,
  },
  {
    id: 'gen9',
    label: 'Gen IX · Paldea',
    sub: 'Escarlata / Púrpura',
    icon: '🍇',
    localFile: './audio/sv-trainer.mp3?v=2',
    loopStart: 6.254014,
    loopEnd: 89.619342,
    gainDb: 0.7,
    builtIn: false,
  },
  {
    id: 'champions',
    label: 'Pokémon Champions',
    sub: 'Versus Entrenador',
    icon: '🏆',
    localFile: './audio/champions-trainer.mp3?v=2',
    loopStart: 12.91907,
    loopEnd: 99.378685,
    gainDb: -0.4,
    builtIn: false,
  },
  {
    id: 'gen1gym',
    label: 'Gen I · Líder Kanto',
    icon: '🏟️',
    file: 'bw2-kanto-gym-leader',
    loopStart: 15.5,
    loopEnd: 59.8574,
    builtIn: true,
  },
  {
    id: 'gen2gym',
    label: 'Gen II · Líder Johto',
    icon: '🏟️',
    localFile: './audio/johto-gym.mp3?v=3',
    loopStart: 20.5,
    loopEnd: 80.231,
    gainDb: 2.9,
    builtIn: false,
  },
  {
    id: 'gen3gym',
    label: 'Gen III · Líder Hoenn',
    icon: '🏟️',
    localFile: './audio/hoenn-gym.mp3?v=1',
    loopStart: 15.5,
    loopEnd: 79.478,
    gainDb: -0.6,
    builtIn: false,
  },
  {
    id: 'gen4gym',
    label: 'Gen IV · Líder Sinnoh',
    icon: '🏟️',
    localFile: './audio/sinnoh-gym.mp3?v=3',
    loopStart: 13.0,
    loopEnd: 91.72,
    gainDb: 5.0,
    builtIn: false,
  },
  {
    id: 'gen5gym',
    label: 'Gen V · Líder Teselia',
    icon: '🏟️',
    localFile: './audio/unova-gym.mp3?v=1',
    loopStart: 18.25,
    loopEnd: 91.902,
    gainDb: -0.9,
    builtIn: false,
  },
  {
    id: 'gen6gym',
    label: 'Gen VI · Líder Kalos',
    icon: '🏟️',
    localFile: './audio/kalos-gym.mp3?v=1',
    loopStart: 45.25,
    loopEnd: 147.651,
    gainDb: 0.8,
    builtIn: false,
  },
  {
    id: 'gen7gym',
    label: 'Gen VII · Team Skull',
    icon: '💀',
    localFile: './audio/alola-skull.mp3?v=2',
    loopStart: 20.75,
    loopEnd: 92.023,
    gainDb: -0.5,
    builtIn: false,
  },
  {
    id: 'gen8gym',
    label: 'Gen VIII · Líder Galar',
    sub: 'Espada / Escudo (Dinámico)',
    icon: '🏟️',
    localFile: './audio/swsh-gym-base.mp3?v=1',
    gainDb: 0.7,
    phraseSec: 6.857143,
    fadeSec: 3.43,
    phaseOffset: 5.46,
    loopStart: 60.317,
    loopEnd: 87.745571,
    stems: {
      quiet: {
        localFile: './audio/swsh-gym-quiet.mp3?v=1',
        gainDb: 5,
        fadeSec: 4.29,
        phaseOffset: 15.193,
        loopStart: 28.907,
        loopEnd: 56.335571,
      },
      win: {
        localFile: './audio/swsh-gym-win.mp3?v=1',
        gainDb: 6.5,
        fadeSec: 0.2,
        phaseOffset: 25.914286,
        loopStart: 0.2,
        loopEnd: 27.628571,
      },
      chant: {
        localFile: './audio/swsh-gym-chant.mp3?v=2',
        gainDb: 6.5,
        fadeSec: 0.05,
        phaseOffset: 0.05,
        entry: 0.05,
        loopStart: 12.05,
        loopEnd: 108.052018,
      },
    },
    builtIn: false,
  },
  {
    id: 'gen9gym',
    label: 'Gen IX · Líder Paldea',
    icon: '🏟️',
    localFile: './audio/paldea-gym.mp3?v=3',
    loopStart: 128.0,
    loopEnd: 164.0,
    gainDb: 5.0,
    builtIn: false,
  },
];

export const MUSIC_GROUPS = [
  { id: 'gen1', icon: '🔴', label: 'Gen I · Kanto', trainerId: 'gen1', gymId: 'gen1gym', gymTitle: 'Vs. Líder · Kanto (BW2)' },
  { id: 'gen2', icon: '🟡', label: 'Gen II · Johto', trainerId: 'gen2', gymId: 'gen2gym', gymTitle: 'Vs. Líder · Johto' },
  { id: 'gen3', icon: '🟢', label: 'Gen III · Hoenn', trainerId: 'gen3', gymId: 'gen3gym', gymTitle: 'Vs. Líder · Hoenn' },
  { id: 'gen4', icon: '💎', label: 'Gen IV · Sinnoh', trainerId: 'gen4', gymId: 'gen4gym', gymTitle: 'Vs. Líder · Sinnoh' },
  { id: 'gen5', icon: '⚫', label: 'Gen V · Teselia', trainerId: 'gen5', gymId: 'gen5gym', gymTitle: 'Vs. Líder · Teselia' },
  { id: 'gen6', icon: '🔵', label: 'Gen VI · Kalos', trainerId: 'gen6', gymId: 'gen6gym', gymTitle: 'Vs. Líder · Kalos' },
  { id: 'gen7', icon: '🟠', label: 'Gen VII · Alola', trainerId: 'gen7', gymId: 'gen7gym', gymTitle: 'Vs. Team Skull · Alola', gymLabel: 'Skull', gymIcon: 'skull' },
  { id: 'gen8', icon: '⚔️', label: 'Gen VIII · Galar', trainerId: 'gen8', gymId: 'gen8gym', gymTitle: 'Vs. Líder · Galar (Dinámico)' },
  { id: 'gen9', icon: '🍇', label: 'Gen IX · Paldea', trainerId: 'gen9', gymId: 'gen9gym', gymTitle: 'Vs. Líder · Paldea' },
  { id: 'champions', icon: '🏆', label: 'Pokémon Champions', trainerId: 'champions', gymId: null, gymTitle: '' },
];

export function getTrackMeta(id) {
  return MUSIC_TRACKS.find((t) => t.id === id) || MUSIC_TRACKS[0];
}

function detectTrimmedBounds(buffer) {
  const dur = buffer?.duration || 0;
  if (!buffer || dur <= 1.0) return { start: 0, end: dur };
  const sr = buffer.sampleRate;
  const ch0 = buffer.getChannelData(0);
  const threshold = 0.002;
  const maxScan = Math.min(Math.floor(sr * 0.6), Math.floor(ch0.length * 0.25));

  let startIdx = 0;
  for (let i = 0; i < maxScan; i++) {
    if (Math.abs(ch0[i]) >= threshold) {
      startIdx = i;
      break;
    }
  }

  let endIdx = ch0.length - 1;
  const minEnd = ch0.length - maxScan;
  for (let i = ch0.length - 1; i >= minEnd; i--) {
    if (Math.abs(ch0[i]) >= threshold) {
      endIdx = i;
      break;
    }
  }

  const start = startIdx / sr;
  const end = (endIdx + 1) / sr;
  if (end - start <= 1.0) return { start: 0, end: dur };
  return { start, end };
}

export class MusicPlayer {
  constructor({ volume = 0.1, muted = false, onStateChange } = {}) {
    this._volume = Math.max(0, Math.min(1, Number.isFinite(Number(volume)) ? Number(volume) : 0.1));
    this._muted = Boolean(muted);
    this._trackGain = 1;
    this.onStateChange = onStateChange || (() => {});

    this._ctx = null;
    this._gain = null;
    this._source = null;
    this._activeStem = null;
    this._pendingStem = null;
    this._fadeTimer = null;
    this._fadeInterval = null;
    this._fadingOut = false;
    this._stemBuffers = null;
    this._mood = 'normal';
    this._bufferCache = new Map();
    this._rawCache = new Map();
    this._preloadPromises = new Map();
    this._abortCtrl = null;
    this._pendingStart = null;
    this._engine = 'none';
    this.loopInfo = null;

    this.audio = new Audio();
    this.audio.loop = true;
    this.audio.preload = 'auto';
    this.audio.volume = this._volume;
    this.audio.muted = this._muted;
    this._htmlLoopBounds = null;
    this._htmlLoopTimer = null;

    this.activeTrackId = null;
    this.awaitingGesture = false;
    this.playing = false;
    this.localAvailable = new Set();
    this._destroyed = false;
    this._triedOgg = false;
    this._gestureHandler = null;
    this._playToken = 0;

    this._onError = () => this._handleAudioError();
    this._onPlaying = () => {
      if (this._destroyed || this._engine !== 'html5') return;
      this.playing = true;
      this.awaitingGesture = false;
      this._removeGestureUnlock();
      this._scheduleHtmlLoop();
      this.onStateChange();
    };
    this._onPause = () => {
      if (this._destroyed || this._engine !== 'html5') return;
      this._clearHtmlLoopTimer();
      this.playing = false;
      this.onStateChange();
    };
    this._onTimeUpdate = () => {
      if (this._destroyed || this._engine !== 'html5' || !this._htmlLoopBounds) return;
      if (!this._checkHtmlLoop()) this._scheduleHtmlLoop();
    };
    this._onEnded = () => {
      if (this._destroyed || this._muted || this._engine !== 'html5' || !this._htmlLoopBounds) return;
      this.audio.currentTime = this._htmlLoopBounds.loopStart;
      void this._attemptHtmlPlay();
    };

    this.audio.addEventListener('error', this._onError);
    this.audio.addEventListener('playing', this._onPlaying);
    this.audio.addEventListener('pause', this._onPause);
    this.audio.addEventListener('timeupdate', this._onTimeUpdate);
    this.audio.addEventListener('ended', this._onEnded);

    this.ready = this._initSources();
  }

  _ensureContext() {
    if (this._ctx) return this._ctx;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    try {
      this._ctx = new AudioCtx();
      this._gain = this._ctx.createGain();
      this._gain.gain.value = this._muted ? 0 : this._volume;
      this._gain.connect(this._ctx.destination);
      return this._ctx;
    } catch {
      this._ctx = null;
      this._gain = null;
      return null;
    }
  }

  _clearHtmlLoopTimer() {
    if (this._htmlLoopTimer) {
      clearTimeout(this._htmlLoopTimer);
      this._htmlLoopTimer = null;
    }
  }

  _checkHtmlLoop() {
    if (this._destroyed || this._engine !== 'html5' || !this._htmlLoopBounds || this.audio.paused) {
      return false;
    }
    const { loopStart, loopEnd, maxOvershoot } = this._htmlLoopBounds;
    const cur = this.audio.currentTime;
    if (cur >= loopEnd) {
      const loopLen = loopEnd - loopStart;
      const overshoot = Math.max(0, cur - loopEnd);
      const phaseOffset = overshoot > 0 ? Math.min(overshoot % loopLen, maxOvershoot) : 0;
      this.audio.currentTime = loopStart + phaseOffset;
      this._scheduleHtmlLoop();
      return true;
    }
    return false;
  }

  _scheduleHtmlLoop() {
    this._clearHtmlLoopTimer();
    if (this._destroyed || this._muted || this._engine !== 'html5' || !this._htmlLoopBounds || this.audio.paused) {
      return;
    }
    const remaining = this._htmlLoopBounds.loopEnd - this.audio.currentTime;
    if (remaining <= 0.015) {
      this._checkHtmlLoop();
      return;
    }
    this._htmlLoopTimer = setTimeout(() => {
      this._htmlLoopTimer = null;
      if (!this._checkHtmlLoop()) this._scheduleHtmlLoop();
    }, Math.max(15, Math.min(1000, Math.round(remaining * 1000))));
  }

  _clearFadeOut() {
    this._fadingOut = false;
    if (this._fadeTimer) {
      clearTimeout(this._fadeTimer);
      this._fadeTimer = null;
    }
    if (this._fadeInterval) {
      clearInterval(this._fadeInterval);
      this._fadeInterval = null;
    }
  }

  _applyGain() {
    const target = this._muted ? 0 : this._volume * this._trackGain;
    if (this._gain && this._ctx) {
      try {
        this._gain.gain.cancelScheduledValues(this._ctx.currentTime);
        this._gain.gain.setTargetAtTime(target, this._ctx.currentTime, 0.02);
      } catch {
        this._gain.gain.value = target;
      }
    }
    this.audio.volume = this._volume;
    this.audio.muted = this._muted;
  }

  _cacheSet(url, buffer) {
    if (this._bufferCache.has(url)) this._bufferCache.delete(url);
    this._bufferCache.set(url, buffer);
    while (this._bufferCache.size > MAX_CACHED_BUFFERS) {
      const oldestKey = this._bufferCache.keys().next().value;
      if (oldestKey === undefined) break;
      this._bufferCache.delete(oldestKey);
    }
  }

  _cacheGet(url) {
    if (!this._bufferCache.has(url)) return null;
    const buf = this._bufferCache.get(url);

    this._bufferCache.delete(url);
    this._bufferCache.set(url, buf);
    return buf;
  }

  _rawCacheSet(url, arr) {
    if (this._rawCache.has(url)) this._rawCache.delete(url);
    this._rawCache.set(url, arr);
    while (this._rawCache.size > MAX_CACHED_BUFFERS) {
      const oldestKey = this._rawCache.keys().next().value;
      if (oldestKey === undefined) break;
      this._rawCache.delete(oldestKey);
    }
  }

  async _deleteCachedUrl(url) {
    if (!this._isCacheableLocalUrl(url) || typeof window === 'undefined' || !('caches' in window)) return;
    try {
      const cache = await window.caches.open(AUDIO_CACHE_NAME);
      await cache.delete(url);
    } catch {
    }
  }

  _cancelPendingStem() {
    if (!this._pendingStem) return;
    const p = this._pendingStem;
    this._pendingStem = null;
    if (p.timer) clearTimeout(p.timer);
    if (this._ctx && Number.isFinite(p.switchAt) && this._ctx.currentTime >= p.switchAt) {
      const oldStem = this._activeStem;
      this._activeStem = {
        key: p.key,
        source: p.source,
        gain: p.gain,
        level: p.level,
        startedAt: p.switchAt,
        startOffset: p.startOffset || 0,
        loopStart: p.loopStart || 0,
        loopEnd: p.loopEnd || 0,
        phaseOffset: p.phaseOffset || 0,
        phraseSec: p.phraseSec,
      };
      this._source = p.source;
      if (oldStem) {
        try { oldStem.source.onended = null; oldStem.source.stop(); } catch {}
        try { oldStem.source.disconnect(); } catch {}
        try { oldStem.gain.disconnect(); } catch {}
      }
      return;
    }
    if (this._activeStem?.gain && this._ctx) {
      try {
        this._activeStem.gain.gain.cancelScheduledValues(this._ctx.currentTime);
        this._activeStem.gain.gain.setValueAtTime(this._activeStem.level, this._ctx.currentTime);
      } catch {

      }
    }
    try {
      p.source.onended = null;
      p.source.stop();
    } catch {

    }
    try {
      p.source.disconnect();
    } catch {

    }
    try {
      p.gain.disconnect();
    } catch {

    }
  }

  _stopSourceNode() {
    this._cancelPendingStem();
    if (this._activeStem) {
      try {
        this._activeStem.source.onended = null;
        this._activeStem.source.stop();
      } catch {

      }
      try {
        this._activeStem.source.disconnect();
      } catch {

      }
      try {
        this._activeStem.gain.disconnect();
      } catch {

      }
      this._activeStem = null;
    }
    this._stemBuffers = null;
    if (this._source) {
      try {
        this._source.onended = null;
        this._source.stop();
      } catch {

      }
      try {
        this._source.disconnect();
      } catch {

      }
      this._source = null;
    }
  }

  _abortFetch() {
    if (this._abortCtrl) {
      try {
        this._abortCtrl.abort();
      } catch {

      }
      this._abortCtrl = null;
    }
  }

  async _initSources() {
    try {
      globalThis.indexedDB?.deleteDatabase('minidex_battle_audio');
    } catch {

    }

    await Promise.all(MUSIC_TRACKS.filter((t) => t.localFile).map(async (t) => {
      try {
        const res = await fetch(t.localFile, { method: 'HEAD' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && !ct.includes('text/html') && !this._destroyed) {
          this.localAvailable.add(t.id);
        }
      } catch {

      }
    }));

    if (!this._destroyed) this.onStateChange();
  }

  hasSource(trackId) {
    if (trackId === 'random') return true;
    const meta = getTrackMeta(trackId);
    if (!meta || meta.id === 'random') return false;
    return Boolean(this.localAvailable.has(trackId) || meta.builtIn);
  }

  getAvailableTrackIds() {
    return MUSIC_TRACKS
      .filter((t) => t.id !== 'random' && this.hasSource(t.id))
      .map((t) => t.id);
  }

  pickRandomTrack(excludeId = null) {
    const pool = this.getAvailableTrackIds();
    if (!pool.length) return 'gen4';
    const filtered = pool.filter((id) => id !== excludeId);
    const src = filtered.length ? filtered : pool;
    return src[Math.floor(Math.random() * src.length)];
  }

  resolveNextTrack(trackId) {
    const id = !trackId || trackId === 'random' ? this.pickRandomTrack(this.activeTrackId) : trackId;
    return this.hasSource(id) ? id : this.pickRandomTrack(this.activeTrackId);
  }

  _isCacheableLocalUrl(url) {
    if (!url || url.startsWith('blob:')) return false;
    try {
      return new URL(url, window.location.href).origin === window.location.origin;
    } catch {
      return false;
    }
  }

  async _fetchCachedArrayBuffer(url, signal) {
    const canCache = this._isCacheableLocalUrl(url) && typeof window !== 'undefined' && 'caches' in window;
    if (canCache) {
      try {
        const cache = await window.caches.open(AUDIO_CACHE_NAME);
        const hit = await cache.match(url);
        if (hit) return await hit.arrayBuffer();
        const res = await fetch(url, { signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('text/html')) {
          try {
            await cache.put(url, res.clone());
          } catch {
          }
        }
        return await res.arrayBuffer();
      } catch (err) {
        if (err?.name === 'AbortError' || /^HTTP /.test(err?.message || '')) throw err;
      }
    }
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.arrayBuffer();
  }

  async preloadTrack(trackId) {
    if (this._destroyed || !trackId || trackId === 'random') return false;
    const resolved = this._resolveUrl(trackId, false);
    if (!resolved?.url || !resolved.isLocal) return false;
    const { url } = resolved;
    if (this._bufferCache.has(url) || this._rawCache.has(url)) return true;
    if (this._preloadPromises.has(url)) return this._preloadPromises.get(url);

    const task = (async () => {
      try {
        const arr = await this._fetchCachedArrayBuffer(url);
        if (this._destroyed) return false;
        if (this._ctx) {
          try {
            const buf = await this._ctx.decodeAudioData(arr.slice(0));
            if (!this._destroyed) this._cacheSet(url, buf);
          } catch {
            this._rawCacheSet(url, arr);
          }
        } else {
          this._rawCacheSet(url, arr);
        }
        const meta = getTrackMeta(trackId);
        if (meta?.stems && !this._destroyed) {
          await Promise.all(
            Object.values(meta.stems).map(async (st) => {
              if (!st?.localFile || this._bufferCache.has(st.localFile) || this._rawCache.has(st.localFile)) return;
              try {
                const sArr = await this._fetchCachedArrayBuffer(st.localFile);
                if (this._destroyed) return;
                if (this._ctx) {
                  try {
                    const sBuf = await this._ctx.decodeAudioData(sArr.slice(0));
                    if (!this._destroyed) this._cacheSet(st.localFile, sBuf);
                    return;
                  } catch {

                  }
                }
                this._rawCacheSet(st.localFile, sArr);
              } catch {

              }
            })
          );
        }
        return true;
      } catch {
        return false;
      } finally {
        this._preloadPromises.delete(url);
      }
    })();

    this._preloadPromises.set(url, task);
    return task;
  }

  _resolveUrl(trackId, preferOgg = false) {
    const meta = getTrackMeta(trackId);
    if (this.localAvailable.has(trackId) && meta.localFile) {
      return { url: meta.localFile, isLocal: true };
    }
    if (meta.file) {
      return {
        url: `${SHOWDOWN_AUDIO_BASE}${meta.file}.${preferOgg ? 'ogg' : 'mp3'}`,
        isLocal: false,
      };
    }
    return null;
  }

  _computeLoopParams(trackId, buffer) {
    const meta = getTrackMeta(trackId);
    const dur = buffer?.duration || 0;
    if (
      Number.isFinite(meta?.loopStart) &&
      Number.isFinite(meta?.loopEnd) &&
      meta.loopStart >= 0 &&
      meta.loopEnd > meta.loopStart &&
      meta.loopEnd <= dur + 0.5 &&
      dur > meta.loopStart + 1
    ) {
      const clampedEnd = Math.min(meta.loopEnd, Math.max(meta.loopStart + 0.5, dur - 0.02));
      return { startOffset: 0, loopStart: meta.loopStart, loopEnd: clampedEnd };
    }
    const trimmed = detectTrimmedBounds(buffer);
    return { startOffset: trimmed.start, loopStart: trimmed.start, loopEnd: trimmed.end };
  }

  _handleAudioError() {
    if (this._destroyed || !this.activeTrackId || this._engine !== 'html5') return;
    const meta = getTrackMeta(this.activeTrackId);
    if (!this._triedOgg && meta?.file) {
      this._triedOgg = true;
      const resolved = this._resolveUrl(this.activeTrackId, true);
      if (resolved?.url) {
        this.audio.src = resolved.url;
        void this._attemptHtmlPlay();
        return;
      }
    }
    this.playing = false;
    this.onStateChange();
  }

  _attachGestureUnlock() {
    if (this._gestureHandler || this._destroyed || this._muted) return;
    this._gestureHandler = () => {
      this._removeGestureUnlock();
      if (this._destroyed || !this.activeTrackId || this._muted) {
        this.awaitingGesture = false;
        this.onStateChange();
        return;
      }
      if (this._pendingStart) {
        const pending = this._pendingStart;
        this._pendingStart = null;
        void this._startBufferNode(pending, this._playToken);
        return;
      }
      if (this._engine === 'html5' && this.audio.paused) {
        void this._attemptHtmlPlay();
      }
    };
    window.addEventListener('pointerdown', this._gestureHandler, { once: true, capture: true });
    window.addEventListener('keydown', this._gestureHandler, { once: true, capture: true });
  }

  _removeGestureUnlock() {
    if (!this._gestureHandler) return;
    window.removeEventListener('pointerdown', this._gestureHandler, { capture: true });
    window.removeEventListener('keydown', this._gestureHandler, { capture: true });
    this._gestureHandler = null;
  }

  async _startBufferNode(params, token) {
    const ctx = this._ensureContext();
    if (!ctx || this._destroyed || token !== this._playToken) return;

    if (ctx.state === 'suspended') {
      try {
        await ctx.resume();
      } catch {

      }
      if (this._destroyed || token !== this._playToken) return;
    }

    if (ctx.state === 'suspended') {
      this._pendingStart = params;
      this.playing = false;
      this._engine = 'webaudio';
      this.loopInfo = {
        engine: 'webaudio',
        loopStart: params.loopStart,
        loopEnd: params.loopEnd,
        duration: params.buffer.duration,
      };
      if (this._muted) {
        this.awaitingGesture = false;
      } else {
        this.awaitingGesture = true;
        this._attachGestureUnlock();
      }
      this.onStateChange();
      return;
    }

    this._stopSourceNode();
    this._removeGestureUnlock();
    this._pendingStart = null;

    const src = ctx.createBufferSource();
    let activeSrc = src;

    if (params.stems) {
      this._stemBuffers = params.stems;
      const desiredKey = params.stems[this._mood] ? this._mood : 'base';
      const chosen = params.stems[desiredKey];
      const stemSrc = desiredKey === 'base' ? src : ctx.createBufferSource();
      stemSrc.buffer = chosen.buffer;
      stemSrc.loop = true;
      stemSrc.loopStart = chosen.loopStart;
      stemSrc.loopEnd = chosen.loopEnd;
      const stemGain = ctx.createGain();
      stemGain.gain.value = chosen.level;
      stemSrc.connect(stemGain);
      stemGain.connect(this._gain);
      const startAt = ctx.currentTime + 0.02;
      const startOffset = desiredKey === 'base' ? params.startOffset : chosen.entry ?? chosen.loopStart;
      stemSrc.start(startAt, startOffset);
      this._activeStem = {
        key: desiredKey,
        source: stemSrc,
        gain: stemGain,
        level: chosen.level,
        startedAt: startAt,
        startOffset,
        loopStart: chosen.loopStart,
        loopEnd: chosen.loopEnd,
        phaseOffset: chosen.phaseOffset || 0,
        phraseSec: chosen.phraseSec,
      };
      activeSrc = stemSrc;
    } else {
      src.buffer = params.buffer;
      src.loop = true;
      src.loopStart = params.loopStart;
      src.loopEnd = params.loopEnd;
      src.connect(this._gain);
      src.start(0, params.startOffset);
    }

    const trackMeta = getTrackMeta(params.id);
    this._trackGain = Number.isFinite(trackMeta?.gainDb) ? Math.pow(10, trackMeta.gainDb / 20) : 1;
    this._applyGain();
    this._source = activeSrc;
    this._engine = 'webaudio';
    this.awaitingGesture = false;
    this.playing = !this._muted;
    this.loopInfo = {
      engine: 'webaudio',
      loopStart: params.loopStart,
      loopEnd: params.loopEnd,
      duration: params.buffer.duration,
    };
    this.onStateChange();
  }

  _nextPhraseSwitch(active, target, minLead = 0.25) {
    const now = this._ctx.currentTime;
    const wrap = (pos, { loopStart, loopEnd }) => {
      const len = loopEnd - loopStart;
      return loopStart + ((((pos - loopStart) % len) + len) % len);
    };
    const rawPos = active.startOffset + Math.max(0, now - active.startedAt);
    const curPos = rawPos < active.loopEnd ? rawPos : wrap(rawPos, active);
    const phrases = Math.ceil((curPos + minLead - active.phaseOffset) / active.phraseSec);
    const sincePhase = phrases * active.phraseSec;
    return {
      switchAt: now + active.phaseOffset + sincePhase - curPos,
      entry: target.entry ?? wrap(target.phaseOffset + sincePhase + 0.001, target) - 0.001,
    };
  }

  setBattleMood(mood) {
    this._mood = mood;
    if (this._fadeTimer || this._fadeInterval || this._fadingOut) return;
    if (!this._ctx || this._ctx.state !== 'running' || !this._activeStem || !this._stemBuffers || this._engine !== 'webaudio') return;
    const targetKey = this._stemBuffers[mood] ? mood : 'base';
    const pending = this._pendingStem;
    if (pending) {
      if (pending.key === targetKey || this._ctx.currentTime >= pending.switchAt) return;
      this._cancelPendingStem();
    }
    if (this._activeStem.key === targetKey) return;

    const target = this._stemBuffers[targetKey];
    if (!target?.buffer) return;

    const ctx = this._ctx;
    const oldStem = this._activeStem;
    const { switchAt, entry } = this._nextPhraseSwitch(oldStem, target);
    const { fadeSec } = target;

    const newSrc = ctx.createBufferSource();
    newSrc.buffer = target.buffer;
    newSrc.loop = true;
    newSrc.loopStart = target.loopStart;
    newSrc.loopEnd = target.loopEnd;

    const newGain = ctx.createGain();
    newGain.gain.setValueAtTime(0, switchAt);
    newGain.gain.linearRampToValueAtTime(target.level, switchAt + fadeSec);
    newSrc.connect(newGain);
    newGain.connect(this._gain);
    newSrc.start(switchAt, entry);

    oldStem.gain.gain.cancelScheduledValues(ctx.currentTime);
    oldStem.gain.gain.setValueAtTime(oldStem.level, ctx.currentTime);
    oldStem.gain.gain.setValueAtTime(oldStem.level, switchAt);
    oldStem.gain.gain.linearRampToValueAtTime(0, switchAt + fadeSec);

    const waitMs = Math.max(0, (switchAt + fadeSec - ctx.currentTime) * 1000);
    const token = this._playToken;
    const timer = setTimeout(() => {
      if (this._destroyed || token !== this._playToken || this._pendingStem?.source !== newSrc) return;
      this._pendingStem = null;
      this._activeStem = {
        key: targetKey,
        source: newSrc,
        gain: newGain,
        level: target.level,
        startedAt: switchAt,
        startOffset: entry,
        loopStart: target.loopStart,
        loopEnd: target.loopEnd,
        phaseOffset: target.phaseOffset || 0,
        phraseSec: target.phraseSec,
      };
      this._source = newSrc;
      oldStem.source.stop();
      oldStem.source.disconnect();
      oldStem.gain.disconnect();
      this.setBattleMood(this._mood);
    }, waitMs + 20);

    this._pendingStem = {
      key: targetKey,
      source: newSrc,
      gain: newGain,
      level: target.level,
      switchAt,
      startOffset: entry,
      loopStart: target.loopStart,
      loopEnd: target.loopEnd,
      phaseOffset: target.phaseOffset || 0,
      phraseSec: target.phraseSec,
      timer,
    };
  }

  async _loadStemBuffer(url, signal) {
    let buffer = this._cacheGet(url);
    if (buffer) return buffer;
    let arr = this._rawCache.get(url) || null;
    if (arr) {
      this._rawCache.delete(url);
      arr = arr.slice(0);
    } else {
      arr = await this._fetchCachedArrayBuffer(url, signal);
    }
    if (this._destroyed || !this._ctx) return null;
    try {
      buffer = await this._ctx.decodeAudioData(arr);
    } catch {
      await this._deleteCachedUrl(url);
      if (this._destroyed || !this._ctx) return null;
      const res = await fetch(url, { signal });
      if (!res.ok || this._destroyed || !this._ctx) return null;
      buffer = await this._ctx.decodeAudioData(await res.arrayBuffer());
    }
    if (this._destroyed) return null;
    this._cacheSet(url, buffer);
    return buffer;
  }

  async _playWebAudio(id, url, token) {
    const ctx = this._ensureContext();
    if (!ctx) return false;

    let buffer = this._cacheGet(url);
    let ctrl = null;
    if (!buffer) {
      ctrl = new AbortController();
      this._abortCtrl = ctrl;
      try {
        let arr = this._rawCache.get(url) || null;
        if (arr) {
          this._rawCache.delete(url);
          arr = arr.slice(0);
        } else {
          arr = await this._fetchCachedArrayBuffer(url, ctrl.signal);
        }
        if (this._destroyed || token !== this._playToken) return true;
        try {
          buffer = await ctx.decodeAudioData(arr);
        } catch (decodeErr) {
          await this._deleteCachedUrl(url);
          throw decodeErr;
        }
        if (this._destroyed || token !== this._playToken) return true;
        this._cacheSet(url, buffer);
      } catch (err) {
        if (this._abortCtrl === ctrl) this._abortCtrl = null;
        if (err?.name === 'AbortError' || this._destroyed || token !== this._playToken) return true;
        return false;
      }
    }

    if (this._destroyed || token !== this._playToken) {
      if (ctrl && this._abortCtrl === ctrl) this._abortCtrl = null;
      return true;
    }
    const { startOffset, loopStart, loopEnd } = this._computeLoopParams(id, buffer);
    let stems = null;
    const meta = getTrackMeta(id);
    if (meta?.stems) {
      if (!ctrl) {
        ctrl = new AbortController();
        this._abortCtrl = ctrl;
      }
      const phraseSec = meta.phraseSec;
      stems = {
        base: {
          buffer,
          level: 1,
          fadeSec: meta.fadeSec,
          loopStart,
          loopEnd,
          phaseOffset: meta.phaseOffset || 0,
          phraseSec,
        },
      };
      try {
        await Promise.all(
          Object.entries(meta.stems).map(async ([key, cfg]) => {
            if (!cfg?.localFile) return;
            try {
              const sBuf = await this._loadStemBuffer(cfg.localFile, ctrl.signal);
              if (sBuf && !this._destroyed && token === this._playToken) {
                stems[key] = {
                  buffer: sBuf,
                  level: 10 ** ((cfg.gainDb || 0) / 20),
                  entry: cfg.entry,
                  fadeSec: cfg.fadeSec,
                  loopStart: cfg.loopStart,
                  loopEnd: cfg.loopEnd,
                  phaseOffset: cfg.phaseOffset || 0,
                  phraseSec: cfg.phraseSec || phraseSec,
                };
              }
            } catch {
            }
          })
        );
      } finally {
        if (ctrl && this._abortCtrl === ctrl) this._abortCtrl = null;
      }
      if (this._destroyed || token !== this._playToken) return true;
      if (Object.keys(stems).length <= 1) stems = null;
    } else if (ctrl && this._abortCtrl === ctrl) {
      this._abortCtrl = null;
    }
    await this._startBufferNode({ id, buffer, startOffset, loopStart, loopEnd, stems }, token);
    return true;
  }

  async _attemptHtmlPlay() {
    if (this._destroyed || this._muted || !this.audio.src || this._engine !== 'html5') return;
    const tok = this._playToken;
    try {
      await this.audio.play();
      if (tok !== this._playToken || this._destroyed) return;
      this.awaitingGesture = false;
      this.playing = true;
      this._removeGestureUnlock();
      this.onStateChange();
    } catch (err) {
      if (tok !== this._playToken || this._destroyed) return;
      if (err?.name === 'NotAllowedError') {
        this.awaitingGesture = true;
        this._attachGestureUnlock();
        this.onStateChange();
      }
    }
  }

  _playHtmlFallback(id, url, token) {
    if (this._destroyed || token !== this._playToken) return;
    this._stopSourceNode();
    this._pendingStart = null;
    this._engine = 'html5';
    this._triedOgg = false;

    const meta = getTrackMeta(id);
    if (
      Number.isFinite(meta?.loopStart) &&
      Number.isFinite(meta?.loopEnd) &&
      meta.loopEnd > meta.loopStart
    ) {
      this._htmlLoopBounds = {
        loopStart: meta.loopStart,
        loopEnd: meta.loopEnd,
        maxOvershoot: meta.localFile ? 0.35 : 20,
      };
      this.audio.loop = false;
      this.loopInfo = { engine: 'html5', loopStart: meta.loopStart, loopEnd: meta.loopEnd, duration: null };
    } else {
      this._htmlLoopBounds = null;
      this.audio.loop = true;
      this.loopInfo = { engine: 'html5', loopStart: 0, loopEnd: null, duration: null };
    }

    if (this.audio.src !== new URL(url, window.location.href).href) {
      this.audio.src = url;
    }
    this.audio.currentTime = 0;
    this._applyGain();
    if (!this._muted) {
      void this._attemptHtmlPlay();
    } else {
      this.onStateChange();
    }
  }

  playTrack(trackId) {
    if (this._destroyed) return;
    const id = trackId === 'random' ? this.pickRandomTrack(this.activeTrackId) : trackId;
    const resolved = this._resolveUrl(id, false);
    if (!resolved?.url) return;

    this._clearFadeOut();
    this._clearHtmlLoopTimer();
    this._abortFetch();
    this._stopSourceNode();
    this._removeGestureUnlock();
    this._pendingStart = null;
    this.audio.pause();
    this._htmlLoopBounds = null;
    this._triedOgg = false;

    const token = ++this._playToken;
    this.activeTrackId = id;
    this.loopInfo = null;
    this.onStateChange();

    if (!resolved.isLocal) {
      this._playHtmlFallback(id, resolved.url, token);
      return;
    }

    void this._playWebAudio(id, resolved.url, token).then((handled) => {
      if (handled || this._destroyed || token !== this._playToken) return;
      this._playHtmlFallback(id, resolved.url, token);
    });
  }

  setVolume(vol) {
    const v = Math.max(0, Math.min(1, Number(vol)));
    this._volume = Number.isFinite(v) ? v : 0.1;
    if (this._volume > 0 && this._muted) {
      this.setMuted(false);
      return;
    }
    if (this._fadingOut) return;
    this._applyGain();
    this.onStateChange();
  }

  setMuted(muted) {
    const nextMuted = Boolean(muted);
    if (this._fadingOut) {
      this._muted = nextMuted;
      if (this._muted) this.stop();
      else this.onStateChange();
      return;
    }
    this._clearFadeOut();
    this._muted = nextMuted;
    this._applyGain();
    if (this._muted) {
      this._clearHtmlLoopTimer();
      if (this._engine === 'html5') this.audio.pause();
      this._removeGestureUnlock();
      this.awaitingGesture = false;
      this.playing = false;
    } else if (this.activeTrackId) {
      if (this._pendingStart) {
        const pending = this._pendingStart;
        this._pendingStart = null;
        void this._startBufferNode(pending, this._playToken);
      } else if (this._engine === 'webaudio' && this._ctx) {
        if (this._ctx.state === 'suspended') {
          void this._ctx.resume().then(() => {
            if (!this._destroyed && !this._muted && this._source) {
              this.playing = true;
              this.onStateChange();
            }
          }).catch(() => {});
        } else if (this._source) {
          this.playing = true;
        }
      } else if (this._engine === 'html5') {
        void this._attemptHtmlPlay();
      }
    }
    this.onStateChange();
  }

  fadeOutAndStop(durationSec = 2.2) {
    this._clearFadeOut();
    if (this._destroyed || !this.activeTrackId || this._muted || this._engine === 'none' || !this.playing) {
      this.stop();
      return;
    }
    const dur = Math.max(0.2, Number(durationSec) || 2.2);
    const token = this._playToken;
    if (this._engine === 'webaudio' && this._gain && this._ctx) {
      this._fadingOut = true;
      this._cancelPendingStem();
      try {
        const now = this._ctx.currentTime;
        const cur = Math.max(0, this._gain.gain.value);
        this._gain.gain.cancelScheduledValues(now);
        this._gain.gain.setValueAtTime(cur, now);
        this._gain.gain.linearRampToValueAtTime(0, now + dur);
      } catch {
        this.stop();
        return;
      }
      this._fadeTimer = setTimeout(() => {
        this._fadeTimer = null;
        if (!this._destroyed && token === this._playToken) this.stop();
      }, Math.round(dur * 1000) + 80);
      return;
    }
    if (this._engine === 'html5') {
      this._fadingOut = true;
      const startVol = this.audio.volume;
      const startTime = performance.now();
      const durMs = dur * 1000;
      this._fadeInterval = setInterval(() => {
        const t = Math.min(1, (performance.now() - startTime) / durMs);
        this.audio.volume = Math.max(0, startVol * (1 - t));
        if (t >= 1) {
          this._clearFadeOut();
          if (!this._destroyed && token === this._playToken) this.stop();
        }
      }, 40);
      return;
    }
    this.stop();
  }

  stop() {
    this._clearFadeOut();
    this._clearHtmlLoopTimer();
    this._playToken += 1;
    this._abortFetch();
    this._removeGestureUnlock();
    this._stopSourceNode();
    this._pendingStart = null;
    this._htmlLoopBounds = null;
    this._engine = 'none';
    this.loopInfo = null;
    this.audio.pause();
    this.audio.currentTime = 0;
    this.playing = false;
    this.awaitingGesture = false;
    this.activeTrackId = null;
    this._trackGain = 1;
    this._mood = 'normal';
    this._applyGain();
    if (!this._destroyed) this.onStateChange();
  }

  destroy() {
    if (this._destroyed) return;
    this._destroyed = true;
    this.stop();
    this._bufferCache.clear();
    this._rawCache.clear();
    this._preloadPromises.clear();
    if (this._ctx) {
      try {
        void this._ctx.close();
      } catch {

      }
      this._ctx = null;
      this._gain = null;
    }
    this.audio.removeEventListener('error', this._onError);
    this.audio.removeEventListener('playing', this._onPlaying);
    this.audio.removeEventListener('pause', this._onPause);
    this.audio.removeEventListener('timeupdate', this._onTimeUpdate);
    this.audio.removeEventListener('ended', this._onEnded);
    this.audio.removeAttribute('src');
    this.audio.load();
  }
}
