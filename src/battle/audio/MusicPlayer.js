const SHOWDOWN_AUDIO_BASE = 'https://play.pokemonshowdown.com/audio/';
const AUDIO_DB_NAME = 'minidex_battle_audio';
const AUDIO_STORE = 'tracks';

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
    localFile: './audio/swsh-trainer.mp3',
    builtIn: false,
  },
  {
    id: 'gen9',
    label: 'Gen IX · Paldea',
    sub: 'Escarlata / Púrpura',
    icon: '🍇',
    localFile: './audio/sv-trainer.mp3',
    builtIn: false,
  },
  {
    id: 'champions',
    label: 'Pokémon Champions',
    sub: 'Versus Entrenador',
    icon: '🏆',
    localFile: './audio/champions-trainer.mp3',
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

export class MusicPlayer {
  constructor({ volume = 0.1, muted = false, onStateChange } = {}) {
    this.audio = new Audio();
    this.audio.loop = true;
    this.audio.preload = 'auto';
    this.audio.volume = Math.max(0, Math.min(1, Number(volume) || 0.1));
    this.audio.muted = Boolean(muted);
    this.onStateChange = onStateChange || (() => {});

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
      if (this._destroyed) return;
      this.playing = true;
      this.awaitingGesture = false;
      this._removeGestureUnlock();
      this.onStateChange();
    };
    this._onPause = () => {
      if (this._destroyed) return;
      this.playing = false;
      this.onStateChange();
    };

    this.audio.addEventListener('error', this._onError);
    this.audio.addEventListener('playing', this._onPlaying);
    this.audio.addEventListener('pause', this._onPause);

    this.ready = this._initSources();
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

  async attachCustomFile(trackId, file) {
    if (!file || this._destroyed) return false;
    const ok = await idbSet(trackId, { name: file.name, blob: file });
    if (!ok) return false;
    const prev = this.customTracks.get(trackId);
    if (prev?.url) URL.revokeObjectURL(prev.url);
    this.customTracks.set(trackId, { name: file.name, url: URL.createObjectURL(file) });
    this.onStateChange();
    return true;
  }

  async removeCustomFile(trackId) {
    const prev = this.customTracks.get(trackId);
    if (prev?.url) URL.revokeObjectURL(prev.url);
    this.customTracks.delete(trackId);
    await idbDelete(trackId);
    if (this.activeTrackId === trackId && !this.hasSource(trackId)) {
      this.stop();
    }
    this.onStateChange();
  }

  _resolveUrl(trackId, preferOgg = false) {
    const custom = this.customTracks.get(trackId);
    if (custom?.url) return custom.url;
    const meta = getTrackMeta(trackId);
    if (this.localAvailable.has(trackId) && meta.localFile) return meta.localFile;
    if (meta.file) {
      return `${SHOWDOWN_AUDIO_BASE}${meta.file}.${preferOgg ? 'ogg' : 'mp3'}`;
    }
    return null;
  }

  _handleAudioError() {
    if (this._destroyed || !this.activeTrackId) return;
    const meta = getTrackMeta(this.activeTrackId);
    if (!this._triedOgg && meta?.file && !this.customTracks.has(this.activeTrackId)) {
      this._triedOgg = true;
      const oggUrl = this._resolveUrl(this.activeTrackId, true);
      if (oggUrl) {
        this.audio.src = oggUrl;
        void this._attemptPlay();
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
      if (!this.audio.muted && this.audio.paused) {
        void this._attemptPlay();
      } else {
        this._removeGestureUnlock();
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

  async _attemptPlay() {
    if (this._destroyed || this.audio.muted || !this.audio.src) return;
    const tok = ++this._playToken;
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

  playTrack(trackId) {
    if (this._destroyed) return;
    const id = trackId === 'random' ? this.pickRandomTrack(this.activeTrackId) : trackId;
    const url = this._resolveUrl(id, false);
    if (!url) return;

    this.activeTrackId = id;
    this._triedOgg = false;
    if (this.audio.src !== url) {
      this.audio.src = url;
      this.audio.currentTime = 0;
    }
    if (!this.audio.muted) {
      void this._attemptPlay();
    } else {
      this.onStateChange();
    }
  }

  setVolume(vol) {
    const v = Math.max(0, Math.min(1, Number(vol)));
    this.audio.volume = Number.isFinite(v) ? v : 0.1;
    if (this.audio.volume > 0 && this.audio.muted) {
      this.setMuted(false);
      return;
    }
    this.onStateChange();
  }

  setMuted(muted) {
    this.audio.muted = Boolean(muted);
    if (this.audio.muted) {
      this.audio.pause();
      this._removeGestureUnlock();
    } else if (this.activeTrackId) {
      void this._attemptPlay();
    }
    this.onStateChange();
  }

  stop() {
    this._playToken += 1;
    this._removeGestureUnlock();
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
    this.audio.removeEventListener('error', this._onError);
    this.audio.removeEventListener('playing', this._onPlaying);
    this.audio.removeEventListener('pause', this._onPause);
    this.audio.removeAttribute('src');
    this.audio.load();
    for (const rec of this.customTracks.values()) {
      if (rec?.url) URL.revokeObjectURL(rec.url);
    }
    this.customTracks.clear();
  }
}
