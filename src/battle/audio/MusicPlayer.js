const SHOWDOWN_AUDIO_BASE = 'https://play.pokemonshowdown.com/audio/';
const AUDIO_DB_NAME = 'minidex_battle_audio';
const AUDIO_STORE = 'tracks';
const AUDIO_CACHE_NAME = 'minidex-audio-v2';
const MAX_CACHED_BUFFERS = 6;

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
    builtIn: true,
  },
  {
    id: 'gen2',
    label: 'Gen II · Johto',
    sub: 'Oro / Plata / Cristal (HGSS)',
    icon: '🟡',
    file: 'hgss-johto-trainer',
    builtIn: true,
  },
  {
    id: 'gen3',
    label: 'Gen III · Hoenn',
    sub: 'Rubí / Zafiro / Esmeralda (ROZA)',
    icon: '🟢',
    file: 'oras-trainer',
    builtIn: true,
  },
  {
    id: 'gen4',
    label: 'Gen IV · Sinnoh',
    sub: 'Diamante / Perla / Platino',
    icon: '💎',
    file: 'dpp-trainer',
    builtIn: true,
  },
  {
    id: 'gen5',
    label: 'Gen V · Teselia',
    sub: 'Negro / Blanco',
    icon: '⚫',
    file: 'bw-trainer',
    builtIn: true,
  },
  {
    id: 'gen6',
    label: 'Gen VI · Kalos',
    sub: 'X / Y',
    icon: '🔵',
    file: 'xy-trainer',
    builtIn: true,
  },
  {
    id: 'gen7',
    label: 'Gen VII · Alola',
    sub: 'Sol / Luna',
    icon: '🟠',
    file: 'sm-trainer',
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
    builtIn: false,
  },
];

export function getTrackMeta(id) {
  return MUSIC_TRACKS.find((t) => t.id === id) || MUSIC_TRACKS[0];
}

function openAudioDb() {
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(AUDIO_DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(AUDIO_STORE)) {
          req.result.createObjectStore(AUDIO_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbGet(key) {
  const db = await openAudioDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(AUDIO_STORE, 'readonly');
      const q = tx.objectStore(AUDIO_STORE).get(key);
      q.onsuccess = () => resolve(q.result || null);
      q.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function idbSet(key, val) {
  const db = await openAudioDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      const q = tx.objectStore(AUDIO_STORE).put(val, key);
      q.onsuccess = () => resolve(true);
      q.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

async function idbDelete(key) {
  const db = await openAudioDb();
  if (!db) return false;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(AUDIO_STORE, 'readwrite');
      const q = tx.objectStore(AUDIO_STORE).delete(key);
      q.onsuccess = () => resolve(true);
      q.onerror = () => resolve(false);
    } catch {
      resolve(false);
    }
  });
}

function detectTrimmedBounds(buffer) {
  const dur = buffer?.duration || 0;
  if (!buffer || dur <= 1.0) return { start: 0, end: dur };
  const sr = buffer.sampleRate;
  const ch0 = buffer.getChannelData(0);
  const threshold = 0.002; // ~ -54 dB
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
    this.onStateChange = onStateChange || (() => {});

    // Web Audio API (primary gapless loopStart/loopEnd engine)
    this._ctx = null;
    this._gain = null;
    this._source = null;
    this._bufferCache = new Map(); // url -> AudioBuffer (LRU)
    this._rawCache = new Map(); // url -> ArrayBuffer (preloaded before AudioContext)
    this._preloadPromises = new Map(); // url -> Promise
    this._abortCtrl = null;
    this._pendingStart = null; // { id, buffer, startOffset, loopStart, loopEnd }
    this._engine = 'none'; // 'webaudio' | 'html5' | 'none'
    this.loopInfo = null; // { engine, loopStart, loopEnd, duration }

    // HTML5 Audio fallback (when Web Audio or CORS fetch is unavailable)
    this.audio = new Audio();
    this.audio.loop = true;
    this.audio.preload = 'auto';
    this.audio.volume = this._volume;
    this.audio.muted = this._muted;
    this._htmlLoopBounds = null; // { loopStart, loopEnd } | null

    this.activeTrackId = null;
    this.awaitingGesture = false;
    this.playing = false;
    this.customTracks = new Map(); // id -> { name, url }
    this.localAvailable = new Set(); // ids whose ./audio/*.mp3 exists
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
      this.onStateChange();
    };
    this._onPause = () => {
      if (this._destroyed || this._engine !== 'html5') return;
      this.playing = false;
      this.onStateChange();
    };
    this._onTimeUpdate = () => {
      if (this._destroyed || this._engine !== 'html5' || !this._htmlLoopBounds) return;
      const { loopStart, loopEnd } = this._htmlLoopBounds;
      if (this.audio.currentTime >= loopEnd - 0.05) {
        this.audio.currentTime = loopStart;
      }
    };

    this.audio.addEventListener('error', this._onError);
    this.audio.addEventListener('playing', this._onPlaying);
    this.audio.addEventListener('pause', this._onPause);
    this.audio.addEventListener('timeupdate', this._onTimeUpdate);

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

  _applyGain() {
    const target = this._muted ? 0 : this._volume;
    if (this._gain && this._ctx) {
      try {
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
    // Refresh LRU order
    this._bufferCache.delete(url);
    this._bufferCache.set(url, buf);
    return buf;
  }

  _stopSourceNode() {
    if (this._source) {
      try {
        this._source.onended = null;
        this._source.stop();
      } catch {
        // Ignore already-stopped node
      }
      try {
        this._source.disconnect();
      } catch {
        // Ignore disconnect errors
      }
      this._source = null;
    }
  }

  _abortFetch() {
    if (this._abortCtrl) {
      try {
        this._abortCtrl.abort();
      } catch {
        // Ignore abort errors
      }
      this._abortCtrl = null;
    }
  }

  async _initSources() {
    const customIds = MUSIC_TRACKS.filter((t) => t.id !== 'random').map((t) => t.id);
    await Promise.all(customIds.map(async (id) => {
      const rec = await idbGet(id);
      if (rec?.blob && !this._destroyed) {
        const url = URL.createObjectURL(rec.blob);
        this.customTracks.set(id, { name: rec.name || 'Audio personalizado', url });
      }
    }));

    // Probe optional static files in public/audio/ for Gen 8, Gen 9 & Champions
    await Promise.all(MUSIC_TRACKS.filter((t) => t.localFile).map(async (t) => {
      try {
        const res = await fetch(t.localFile, { method: 'HEAD' });
        const ct = res.headers.get('content-type') || '';
        if (res.ok && !ct.includes('text/html') && !this._destroyed) {
          this.localAvailable.add(t.id);
        }
      } catch {
        // Optional file not present
      }
    }));

    if (!this._destroyed) this.onStateChange();
  }

  hasSource(trackId) {
    if (trackId === 'random') return true;
    const meta = getTrackMeta(trackId);
    if (!meta || meta.id === 'random') return false;
    return Boolean(this.customTracks.has(trackId) || this.localAvailable.has(trackId) || meta.builtIn);
  }

  hasCustom(trackId) {
    return this.customTracks.has(trackId);
  }

  customName(trackId) {
    return this.customTracks.get(trackId)?.name || '';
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
        try {
          await cache.put(url, res.clone());
        } catch {
          // Ignore quota / private mode cache errors
        }
        return await res.arrayBuffer();
      } catch (err) {
        if (err?.name === 'AbortError') throw err;
        // Fall through to plain fetch if Cache API throws
      }
    }
    const res = await fetch(url, { signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return await res.arrayBuffer();
  }

  async preloadTrack(trackId) {
    if (this._destroyed || !trackId || trackId === 'random') return false;
    const resolved = this._resolveUrl(trackId, false);
    if (!resolved?.url || (!resolved.isLocal && !resolved.isCustom)) return false;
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
            return true;
          } catch {
            // Keep raw bytes to decode later if needed
          }
        }
        this._rawCache.set(url, arr);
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

  async attachCustomFile(trackId, file) {
    if (!file || this._destroyed) return false;
    const ok = await idbSet(trackId, { name: file.name, blob: file });
    if (!ok) return false;
    const prev = this.customTracks.get(trackId);
    if (prev?.url) {
      this._bufferCache.delete(prev.url);
      this._rawCache.delete(prev.url);
      URL.revokeObjectURL(prev.url);
    }
    this.customTracks.set(trackId, { name: file.name, url: URL.createObjectURL(file) });
    this.onStateChange();
    return true;
  }

  async removeCustomFile(trackId) {
    const prev = this.customTracks.get(trackId);
    if (prev?.url) {
      this._bufferCache.delete(prev.url);
      this._rawCache.delete(prev.url);
      URL.revokeObjectURL(prev.url);
    }
    this.customTracks.delete(trackId);
    await idbDelete(trackId);
    if (this.activeTrackId === trackId && !this.hasSource(trackId)) {
      this.stop();
    }
    this.onStateChange();
  }

  _resolveUrl(trackId, preferOgg = false) {
    const custom = this.customTracks.get(trackId);
    if (custom?.url) return { url: custom.url, isLocal: false, isCustom: true };
    const meta = getTrackMeta(trackId);
    if (this.localAvailable.has(trackId) && meta.localFile) {
      return { url: meta.localFile, isLocal: true, isCustom: false };
    }
    if (meta.file) {
      return {
        url: `${SHOWDOWN_AUDIO_BASE}${meta.file}.${preferOgg ? 'ogg' : 'mp3'}`,
        isLocal: false,
        isCustom: false,
      };
    }
    return null;
  }

  _computeLoopParams(trackId, buffer, useExplicitLoop) {
    const meta = getTrackMeta(trackId);
    const dur = buffer?.duration || 0;
    if (
      useExplicitLoop &&
      Number.isFinite(meta?.loopStart) &&
      Number.isFinite(meta?.loopEnd) &&
      meta.loopStart >= 0 &&
      meta.loopEnd > meta.loopStart &&
      meta.loopEnd <= dur
    ) {
      // Play opening intro once from 0:00, then loop seamlessly [loopStart, loopEnd)
      return { startOffset: 0, loopStart: meta.loopStart, loopEnd: meta.loopEnd };
    }
    const trimmed = detectTrimmedBounds(buffer);
    return { startOffset: trimmed.start, loopStart: trimmed.start, loopEnd: trimmed.end };
  }

  _handleAudioError() {
    if (this._destroyed || !this.activeTrackId || this._engine !== 'html5') return;
    const meta = getTrackMeta(this.activeTrackId);
    if (!this._triedOgg && meta?.file && !this.customTracks.has(this.activeTrackId)) {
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
    if (this._gestureHandler || this._destroyed) return;
    this._gestureHandler = () => {
      if (this._destroyed || !this.activeTrackId) {
        this._removeGestureUnlock();
        return;
      }
      if (this._pendingStart && !this._muted) {
        const pending = this._pendingStart;
        this._pendingStart = null;
        void this._startBufferNode(pending, this._playToken);
        return;
      }
      if (this._engine === 'html5' && !this._muted && this.audio.paused) {
        void this._attemptHtmlPlay();
        return;
      }
      this._removeGestureUnlock();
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
        // Autoplay blocked until user gesture
      }
      if (this._destroyed || token !== this._playToken) return;
    }

    if (ctx.state === 'suspended') {
      this._pendingStart = params;
      this.awaitingGesture = true;
      this.playing = false;
      this._engine = 'webaudio';
      this.loopInfo = {
        engine: 'webaudio',
        loopStart: params.loopStart,
        loopEnd: params.loopEnd,
        duration: params.buffer.duration,
      };
      this._attachGestureUnlock();
      this.onStateChange();
      return;
    }

    this._stopSourceNode();
    this._removeGestureUnlock();
    this._pendingStart = null;

    const src = ctx.createBufferSource();
    src.buffer = params.buffer;
    src.loop = true;
    src.loopStart = params.loopStart;
    src.loopEnd = params.loopEnd;
    src.connect(this._gain);
    this._applyGain();
    src.start(0, params.startOffset);

    this._source = src;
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

  async _playWebAudio(id, url, token, useExplicitLoop) {
    const ctx = this._ensureContext();
    if (!ctx) return false;

    let buffer = this._cacheGet(url);
    if (!buffer) {
      const ctrl = new AbortController();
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
        buffer = await ctx.decodeAudioData(arr);
        if (this._destroyed || token !== this._playToken) return true;
        this._cacheSet(url, buffer);
      } catch (err) {
        if (err?.name === 'AbortError' || this._destroyed || token !== this._playToken) return true;
        return false; // Fall back cleanly to HTML5 <audio>
      } finally {
        if (this._abortCtrl === ctrl) this._abortCtrl = null;
      }
    }

    if (this._destroyed || token !== this._playToken) return true;
    const { startOffset, loopStart, loopEnd } = this._computeLoopParams(id, buffer, useExplicitLoop);
    await this._startBufferNode({ id, buffer, startOffset, loopStart, loopEnd }, token);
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

  _playHtmlFallback(id, url, token, useExplicitLoop) {
    if (this._destroyed || token !== this._playToken) return;
    this._stopSourceNode();
    this._pendingStart = null;
    this._engine = 'html5';
    this._triedOgg = false;

    const meta = getTrackMeta(id);
    if (
      useExplicitLoop &&
      Number.isFinite(meta?.loopStart) &&
      Number.isFinite(meta?.loopEnd) &&
      meta.loopEnd > meta.loopStart
    ) {
      this._htmlLoopBounds = { loopStart: meta.loopStart, loopEnd: meta.loopEnd };
      this.loopInfo = { engine: 'html5', loopStart: meta.loopStart, loopEnd: meta.loopEnd, duration: null };
    } else {
      this._htmlLoopBounds = null;
      this.loopInfo = { engine: 'html5', loopStart: 0, loopEnd: null, duration: null };
    }

    if (this.audio.src !== new URL(url, window.location.href).href) {
      this.audio.src = url;
      this.audio.currentTime = 0;
    }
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

    const useExplicitLoop = Boolean(resolved.isLocal && !resolved.isCustom);
    const canWebAudioFetch = Boolean(resolved.isLocal || resolved.isCustom);

    if (!canWebAudioFetch) {
      this._playHtmlFallback(id, resolved.url, token, false);
      return;
    }

    void this._playWebAudio(id, resolved.url, token, useExplicitLoop).then((handled) => {
      if (handled || this._destroyed || token !== this._playToken) return;
      this._playHtmlFallback(id, resolved.url, token, useExplicitLoop);
    });
  }

  setVolume(vol) {
    const v = Math.max(0, Math.min(1, Number(vol)));
    this._volume = Number.isFinite(v) ? v : 0.1;
    if (this._volume > 0 && this._muted) {
      this.setMuted(false);
      return;
    }
    this._applyGain();
    this.onStateChange();
  }

  setMuted(muted) {
    this._muted = Boolean(muted);
    this._applyGain();
    if (this._muted) {
      if (this._engine === 'html5') this.audio.pause();
      this._removeGestureUnlock();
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

  stop() {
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
        // Ignore close errors
      }
      this._ctx = null;
      this._gain = null;
    }
    this.audio.removeEventListener('error', this._onError);
    this.audio.removeEventListener('playing', this._onPlaying);
    this.audio.removeEventListener('pause', this._onPause);
    this.audio.removeEventListener('timeupdate', this._onTimeUpdate);
    this.audio.removeAttribute('src');
    this.audio.load();
    for (const rec of this.customTracks.values()) {
      if (rec?.url) URL.revokeObjectURL(rec.url);
    }
    this.customTracks.clear();
  }
}
