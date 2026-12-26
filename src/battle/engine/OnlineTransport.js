import { BattleStreams, Teams, TeamValidator } from '@pkmn/sim';
import { TeamGenerators } from '@pkmn/randoms';
import {
  RANDOM_DOUBLES_ID,
  RANDOM_SINGLES_ID,
  buildChampionsTeam,
  buildChaosTeam,
  ensureChampionsFormats,
  isChampionsFormat,
  isChaosFormat,
} from './ChampionsFormat.js';

Teams.setGeneratorFactory(TeamGenerators);
ensureChampionsFormats();

export const PEER_PREFIX = 'minidex-pvp-';
export const ONLINE_SESSION_KEY = 'minidex_online_session_v1';

const SESSION_TTL_MS = 30 * 60 * 1000;
const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const HEARTBEAT_INTERVAL_MS = 4000;
const HEARTBEAT_TIMEOUT_MS = 13000;
const GUEST_SIGNALING_TIMEOUT_MS = 12000;
const GUEST_CONNECT_TIMEOUT_MS = 22000;
const GUEST_RECONNECT_INTERVAL_MS = 3500;
const GUEST_MAX_RECONNECT_MS = 60000;
const MAX_HOST_ID_RETRIES = 3;

const ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'stun:stun1.l.google.com:19302' },
  { urls: 'stun:stun2.l.google.com:19302' },
  { urls: 'stun:stun.cloudflare.com:3478' },
  { urls: 'stun:stun.relay.metered.ca:80' },
];

const PEER_CONFIG = {
  iceServers: ICE_SERVERS,
  sdpSemantics: 'unified-plan',
  iceCandidatePoolSize: 4,
};

const CHOICE_RE = /^(move|switch|team|pass|default)(\s|$)/;

export function generateSeed() {
  const buf = new Uint16Array(4);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < 4; i++) buf[i] = Math.floor(Math.random() * 65536);
  }
  return [buf[0], buf[1], buf[2], buf[3]];
}

export function generateSecret() {
  const buf = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < 12; i++) buf[i] = Math.floor(Math.random() * 256);
  }
  return Array.from(buf, (b) => b.toString(16).padStart(2, '0')).join('');
}

export function saveOnlineSession(snapshot) {
  const payload = JSON.stringify({
    ...snapshot,
    savedAt: Date.now(),
  });
  try {
    sessionStorage.setItem(ONLINE_SESSION_KEY, payload);
  } catch {
    // Ignore storage errors
  }
  try {
    localStorage.setItem(ONLINE_SESSION_KEY, payload);
  } catch {
    // Ignore storage errors
  }
}

export function loadOnlineSession() {
  try {
    // Prefer tab-scoped sessionStorage so two tabs in the same browser keep separate roles.
    const raw = sessionStorage.getItem(ONLINE_SESSION_KEY) || localStorage.getItem(ONLINE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || !parsed.roomCode || !parsed.role) return null;
    if (Date.now() - (Number(parsed.savedAt) || 0) > SESSION_TTL_MS) {
      clearOnlineSession();
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function clearOnlineSession() {
  try {
    const rawTab = sessionStorage.getItem(ONLINE_SESSION_KEY);
    const rawLocal = localStorage.getItem(ONLINE_SESSION_KEY);
    sessionStorage.removeItem(ONLINE_SESSION_KEY);
    if (rawTab && rawLocal) {
      const a = JSON.parse(rawTab);
      const b = JSON.parse(rawLocal);
      if (a?.roomCode === b?.roomCode && a?.role === b?.role) {
        localStorage.removeItem(ONLINE_SESSION_KEY);
      }
    } else {
      localStorage.removeItem(ONLINE_SESSION_KEY);
    }
  } catch {
    try { localStorage.removeItem(ONLINE_SESSION_KEY); } catch { /* ignore */ }
  }
}

export function generateRoomCode() {
  const buf = new Uint8Array(6);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(buf);
  } else {
    for (let i = 0; i < 6; i++) buf[i] = Math.floor(Math.random() * 256);
  }
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += ROOM_ALPHABET[buf[i] % ROOM_ALPHABET.length];
  }
  return code;
}

export function normalizeRoomInput(raw) {
  let str = String(raw || '').trim();
  if (!str) return '';
  const urlMatch = /#\/combate\/([a-z0-9-]{4,16})/i.exec(str);
  if (urlMatch) {
    str = urlMatch[1];
  }
  const clean = str.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (clean.length < 4 || clean.length > 12) return '';
  return clean;
}

export function sanitizeTrainerName(raw, fallback = 'Jugador') {
  const clean = String(raw || '')
    .replace(/\|/g, '')
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 20);
  return clean || fallback;
}

export function formatPeerError(err) {
  const type = err?.type || '';
  switch (type) {
    case 'peer-unavailable':
      return 'No se encontró ninguna sala con ese código. Comprueba que esté bien escrito y que el anfitrión siga esperando.';
    case 'unavailable-id':
      return 'Ese código de sala ya está en uso. Intenta crear la sala de nuevo.';
    case 'invalid-id':
      return 'El código de sala no es válido.';
    case 'network':
      return 'Se ha perdido la conexión con el servidor de señalización. Revisa tu conexión a internet.';
    case 'server-error':
      return 'El servidor de señalización no responde en este momento.';
    case 'disconnected':
      return 'Te has desconectado del servicio de salas.';
    case 'socket-error':
    case 'socket-closed':
      return 'Error en la conexión con el servidor de salas. Inténtalo de nuevo.';
    case 'webrtc':
      return 'No se pudo establecer la conexión directa P2P (WebRTC) entre ambos jugadores.';
    case 'browser-incompatible':
      return 'Tu navegador no es compatible con WebRTC (PeerJS).';
    default:
      return err?.message || 'Error de conexión con la sala online.';
  }
}

function isValidChoice(choice) {
  if (typeof choice !== 'string') return false;
  const trimmed = choice.trim();
  if (!trimmed || trimmed.length > 128) return false;
  return trimmed.split(',').every((part) => CHOICE_RE.test(part.trim()));
}

function validatePackedTeam(packedTeam, formatId) {
  ensureChampionsFormats();
  if (typeof packedTeam !== 'string' || !packedTeam.trim()) {
    return { valid: false, error: 'Debes seleccionar un equipo válido para este formato.' };
  }
  try {
    const unpacked = Teams.unpack(packedTeam);
    if (!unpacked?.length) {
      return { valid: false, error: 'No se pudo leer el equipo enviado.' };
    }
    const clamp50 = isChampionsFormat(formatId);
    const prepared = clamp50 ? unpacked.map((s) => ({ ...s, level: 50 })) : unpacked;
    const problems = new TeamValidator(formatId).validateTeam(prepared);
    if (!problems || !problems.length) return { valid: true, error: '' };
    return { valid: false, error: problems.slice(0, 3).join(' · ') };
  } catch (err) {
    return { valid: false, error: err?.message || 'Equipo no válido.' };
  }
}

function splitLongString(str, maxLen = 9000) {
  if (typeof str !== 'string' || !str) return [];
  if (str.length <= maxLen) return [str];
  const lines = str.split('\n');
  const out = [];
  let buf = '';
  for (const line of lines) {
    const next = buf ? `${buf}\n${line}` : line;
    if (next.length > maxLen && buf) {
      out.push(buf);
      buf = line;
    } else {
      buf = next;
    }
  }
  if (buf) out.push(buf);
  return out;
}

/**
 * Shared connection lifecycle helpers for both Host and Guest WebRTC transports.
 */
class BasePeerTransport {
  constructor({ onStatus, onDisconnect, onError }) {
    this.onStatus = onStatus || (() => {});
    this.onDisconnect = onDisconnect || (() => {});
    this.onError = onError || (() => {});
    this.peer = null;
    this.conn = null;
    this.destroyed = false;
    this._disconnected = false;
    this._lastSeen = 0;
    this._hbTimer = null;
    this._onBeforeUnload = null;
    this._iceHandler = null;
    this._iceDiscTimer = null;
  }

  _ensureChannelOpen(conn = this.conn) {
    // Workaround for PeerJS 1.5.5 cross-browser race where ondatachannel delivers an already-open DataChannel.
    if (conn && !conn.open && conn.dataChannel?.readyState === 'open') {
      try {
        conn.dataChannel.onopen?.();
      } catch {
        // Ignore
      }
    }
  }

  _send(msg) {
    this._ensureChannelOpen();
    if (this.destroyed || !this.conn?.open) return false;
    try {
      this.conn.send(msg);
      return true;
    } catch {
      return false;
    }
  }

  _sendChunkWithType(type, data) {
    for (const part of splitLongString(data, 9000)) {
      this._send({ type, data: part });
    }
  }

  _startHeartbeat(onTimeout, buildPingPayload = null) {
    this._stopHeartbeat();
    this._lastSeen = Date.now();
    this._hbTimer = setInterval(() => {
      if (this.destroyed || this._disconnected) return;
      if (Date.now() - this._lastSeen > HEARTBEAT_TIMEOUT_MS) {
        if (onTimeout) onTimeout('El rival dejó de responder (tiempo de espera agotado).');
        else this._triggerDisconnect('El rival dejó de responder (tiempo de espera agotado).');
        return;
      }
      const extra = buildPingPayload ? (buildPingPayload() || {}) : {};
      this._send({ type: 'ping', t: Date.now(), ...extra });
    }, HEARTBEAT_INTERVAL_MS);

    this._onBeforeUnload = () => {
      try {
        // Send 'suspend' on page reload/tab close so the session stays resumable by code.
        if (this.conn?.open) this.conn.send({ type: 'suspend' });
      } catch {
        // Ignore unload errors
      }
    };
    window.addEventListener('beforeunload', this._onBeforeUnload);
  }

  _stopHeartbeat() {
    if (this._hbTimer) {
      clearInterval(this._hbTimer);
      this._hbTimer = null;
    }
    if (this._onBeforeUnload) {
      window.removeEventListener('beforeunload', this._onBeforeUnload);
      this._onBeforeUnload = null;
    }
  }

  _watchIceState(conn, onFailed) {
    const pc = conn?.peerConnection;
    if (!pc) return;
    this._detachIceState();
    this._iceHandler = () => {
      if (this.destroyed || this._disconnected) return;
      const state = pc.iceConnectionState;
      if (state === 'connected' || state === 'completed') {
        if (this._iceDiscTimer) {
          clearTimeout(this._iceDiscTimer);
          this._iceDiscTimer = null;
        }
        return;
      }
      if (state === 'disconnected') {
        if (!this._iceDiscTimer) {
          this._iceDiscTimer = setTimeout(() => {
            this._iceDiscTimer = null;
            if (this.destroyed || this._disconnected) return;
            if (pc.iceConnectionState === 'disconnected') {
              if (onFailed) onFailed('Se ha perdido la conexión directa (WebRTC) con el rival.');
              else this._triggerDisconnect('Se ha perdido la conexión directa (WebRTC) con el rival.');
            }
          }, 5000);
        }
        return;
      }
      if (state === 'failed' || state === 'closed') {
        if (this._iceDiscTimer) {
          clearTimeout(this._iceDiscTimer);
          this._iceDiscTimer = null;
        }
        if (onFailed) onFailed('Se ha perdido la conexión directa (WebRTC) con el rival.');
        else this._triggerDisconnect('Se ha perdido la conexión directa (WebRTC) con el rival.');
      }
    };
    pc.addEventListener('iceconnectionstatechange', this._iceHandler);
  }

  _detachIceState() {
    if (this._iceDiscTimer) {
      clearTimeout(this._iceDiscTimer);
      this._iceDiscTimer = null;
    }
    if (this.conn?.peerConnection && this._iceHandler) {
      try {
        this.conn.peerConnection.removeEventListener('iceconnectionstatechange', this._iceHandler);
      } catch {
        // Ignore
      }
    }
    this._iceHandler = null;
  }

  _triggerDisconnect(reason) {
    if (this.destroyed || this._disconnected) return;
    this._disconnected = true;
    this._stopHeartbeat();
    this._detachIceState();
    this.onStatus({ status: 'disconnected', roomCode: this.roomCode || '', message: reason });
    this.onDisconnect(reason);
  }

  _closePeer() {
    this._stopHeartbeat();
    this._detachIceState();
    try {
      this.conn?.close();
    } catch {
      // Ignore
    }
    this.conn = null;
    try {
      this.peer?.destroy();
    } catch {
      // Ignore
    }
    this.peer = null;
  }
}

/**
 * Host transport: runs @pkmn/sim BattleStream locally with deterministic seed replay,
 * emits ONLY streams.p1 to host UI, sends ONLY streams.p2 chunks to guest,
 * supports Bo1/Bo3 series, custom team validation, and seamless session reconnection.
 */
export class OnlineHostTransport extends BasePeerTransport {
  constructor({
    formatId = 'gen9randombattle',
    teamMode = 'random',
    bestOf = 1,
    p1Team = null,
    playerName = 'Anfitrión',
    resumeSnapshot = null,
    onStatus,
    onReady,
    onResume,
    onReconnecting,
    onChunk,
    onOpponentReady,
    onOpponentUndo,
    onCancelResult,
    onSeriesUpdate,
    onRematchRequest,
    onRematchStart,
    onDisconnect,
    onError,
  } = {}) {
    super({ onStatus, onDisconnect, onError });
    this.resumeSnapshot = resumeSnapshot;
    this.formatId = resumeSnapshot?.formatId || formatId;
    this.teamMode = resumeSnapshot?.teamMode || teamMode;
    this.bestOf = resumeSnapshot?.bestOf === 3 || bestOf === 3 ? 3 : 1;
    this.playerName = sanitizeTrainerName(resumeSnapshot?.hostName || playerName, 'Anfitrión');
    this.hostName = this.playerName;
    this.guestName = resumeSnapshot?.guestName || 'Invitado';
    this.roomCode = resumeSnapshot?.roomCode || '';
    this.guestSecret = resumeSnapshot?.guestSecret || '';
    this.series = resumeSnapshot?.series
      ? { ...resumeSnapshot.series }
      : { bestOf: this.bestOf, game: 1, p1Wins: 0, p2Wins: 0, winnerSide: null };

    this._seed = resumeSnapshot?.seed || null;
    this._p1Team = resumeSnapshot?.p1Team || p1Team || null;
    this._p2Team = resumeSnapshot?.p2Team || null;
    this._commands = Array.isArray(resumeSnapshot?.commands) ? [...resumeSnapshot.commands] : [];
    this._p1History = [];
    this._p2History = [];
    this._battleEnded = false;
    this._seriesUpdatedForGame = false;
    this._replaying = false;

    this.onReady = onReady || (() => {});
    this.onResume = onResume || (() => {});
    this.onReconnecting = onReconnecting || (() => {});
    this.onChunk = onChunk || (() => {});
    this.onOpponentReady = onOpponentReady || (() => {});
    this.onOpponentUndo = onOpponentUndo || (() => {});
    this.onCancelResult = onCancelResult || (() => {});
    this.onSeriesUpdate = onSeriesUpdate || (() => {});
    this.onRematchRequest = onRematchRequest || (() => {});
    this.onRematchStart = onRematchStart || (() => {});

    this._battleStream = null;
    this.streams = null;
    this.started = false;
    this._retries = 0;
    this._hostRematch = false;
    this._guestRematch = false;
    this._streamGen = 0;
    this._p1ReqSeq = 0;
    this._p2ReqSeq = 0;
    this._signalBackoffMs = 1500;
    this._guestWelcomed = false;
    this._guestDisconnected = false;
    this._reconnectTimer = null;
  }

  _getSyncMeta() {
    const b = this._battleStream?.battle;
    return {
      p2Seq: this._p2History.length,
      p1Chosen: Boolean(b?.p1?.isChoiceDone?.()),
      p2Chosen: Boolean(b?.p2?.isChoiceDone?.()),
      p2ReqSeq: this._p2ReqSeq,
    };
  }

  _saveSnapshot() {
    if (this.destroyed || !this.roomCode || !this._seed) return;
    const inputLog = this._battleStream?.battle?.inputLog;
    const commands = Array.isArray(inputLog) && inputLog.length >= 3
      ? inputLog.slice(3)
      : this._commands;
    saveOnlineSession({
      role: 'host',
      roomCode: this.roomCode,
      hostName: this.hostName,
      guestName: this.guestName,
      guestSecret: this.guestSecret,
      formatId: this.formatId,
      teamMode: this.teamMode,
      bestOf: this.bestOf,
      series: this.series,
      seed: this._seed,
      p1Team: this._p1Team,
      p2Team: this._p2Team,
      commands,
    });
  }

  async start() {
    if (this.started || this.destroyed) return;
    this.started = true;
    this._guestWelcomed = false;
    if (this.resumeSnapshot && this._seed && this._p1Team && this._p2Team) {
      this._guestDisconnected = true;
      await this._startBattleStream({ replay: true });
      if (!this.destroyed) {
        this.onResume({
          side: 'p1',
          hostName: this.hostName,
          guestName: this.guestName,
          roomCode: this.roomCode,
          formatId: this.formatId,
          teamMode: this.teamMode,
          bestOf: this.bestOf,
          series: { ...this.series },
          history: [...this._p1History],
          myChosen: Boolean(this._battleStream?.battle?.p1?.isChoiceDone?.()),
          opponentReady: Boolean(this._battleStream?.battle?.p2?.isChoiceDone?.()),
        });
      }
    }
    this._createPeer();
  }

  reopenRoom() {
    if (this.destroyed) return;
    this._disconnected = false;
    this._guestDisconnected = true;
    this._retries = 0;
    this._signalBackoffMs = 1500;
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
    this._stopHeartbeat();
    this._detachIceState();
    try { this.conn?.close(); } catch { /* ignore */ }
    this.conn = null;
    try { this.peer?.destroy(); } catch { /* ignore */ }
    this.peer = null;
    void this._createPeer({ keepRoomCode: true });
  }

  async _createPeer({ keepRoomCode = false } = {}) {
    if (this.destroyed) return;
    let Peer;
    try {
      ({ Peer } = await import('peerjs'));
    } catch {
      if (!this.destroyed) this.onError(new Error('No se pudo cargar PeerJS.'));
      return;
    }
    if (this.destroyed) return;

    const isResume = Boolean((keepRoomCode || this.resumeSnapshot) && this.roomCode);
    if (!isResume) this.roomCode = generateRoomCode();
    this.onStatus({
      status: isResume ? 'reconnecting' : 'creating',
      roomCode: this.roomCode,
      message: isResume ? `Reabriendo sala ${this.roomCode}…` : 'Creando sala privada…',
    });

    const peer = new Peer(PEER_PREFIX + this.roomCode, {
      debug: 1,
      config: PEER_CONFIG,
    });
    this.peer = peer;

    let opened = false;

    peer.on('open', () => {
      if (this.destroyed || this.peer !== peer) return;
      opened = true;
      this._signalBackoffMs = 1500;
      if (this._guestWelcomed && !this._guestDisconnected && this.conn?.open) return;
      if (isResume || this._guestDisconnected) {
        this.onStatus({
          status: 'reconnecting',
          roomCode: this.roomCode,
          message: `Sala ${this.roomCode} abierta. Esperando a que ${this.guestName} reconecte…`,
        });
      } else {
        this.onStatus({
          status: 'waiting',
          roomCode: this.roomCode,
          message: 'Esperando a que se una tu amigo…',
        });
      }
    });

    peer.on('disconnected', () => {
      if (this.destroyed || this.peer !== peer || peer.destroyed) return;
      if (this._reconnectTimer) clearTimeout(this._reconnectTimer);
      const delay = this._signalBackoffMs;
      this._signalBackoffMs = Math.min(15000, this._signalBackoffMs * 2);
      this._reconnectTimer = setTimeout(() => {
        this._reconnectTimer = null;
        if (this.destroyed || this.peer !== peer || peer.destroyed) return;
        try {
          peer.reconnect();
        } catch {
          // Handled by peer error event
        }
      }, delay);
    });

    peer.on('connection', (conn) => {
      if (this.destroyed || this.peer !== peer) {
        conn.close();
        return;
      }
      // Always allow a returning guest reconnection, reject unrelated third peer if battle is live
      this._attachGuestConnection(conn);
    });

    peer.on('error', (err) => {
      if (this.destroyed || this.peer !== peer) return;
      if (err?.type === 'unavailable-id' && !opened && !isResume && this._retries < MAX_HOST_ID_RETRIES) {
        this._retries += 1;
        try { peer.destroy(); } catch { /* ignore */ }
        this.peer = null;
        void this._createPeer();
        return;
      }
      if (this._guestWelcomed && !this._disconnected && (err?.type === 'network' || err?.type === 'socket-closed' || err?.type === 'socket-error')) {
        return;
      }
      if (isResume && err?.type === 'unavailable-id' && !opened) {
        if (this._retries < 6) {
          this._retries += 1;
          try { peer.destroy(); } catch { /* ignore */ }
          this.peer = null;
          this.onStatus({
            status: 'reconnecting',
            roomCode: this.roomCode,
            message: `Esperando a que se libere el código ${this.roomCode} (${this._retries}/6)…`,
          });
          if (this._reconnectTimer) clearTimeout(this._reconnectTimer);
          this._reconnectTimer = setTimeout(() => {
            this._reconnectTimer = null;
            if (!this.destroyed) void this._createPeer({ keepRoomCode: true });
          }, 2500);
          return;
        }
        const msg = `El código ${this.roomCode} aún no se ha liberado. Espera unos segundos y pulsa Reanudar otra vez.`;
        this.onStatus({ status: 'error', roomCode: this.roomCode, message: msg });
        this.onError(new Error(msg));
        return;
      }
      const msg = formatPeerError(err);
      if (this._guestWelcomed && !this._guestDisconnected) {
        this._markGuestTemporarilyGone(msg);
        return;
      }
      this.onStatus({ status: 'error', roomCode: this.roomCode, message: msg });
      this.onError(new Error(msg));
    });
  }

  _markGuestTemporarilyGone(reason) {
    if (this.destroyed || this._disconnected || this._guestDisconnected) return;
    this._guestDisconnected = true;
    this._stopHeartbeat();
    this._detachIceState();
    try { this.conn?.close(); } catch { /* ignore */ }
    this.conn = null;
    if (!this.peer || this.peer.destroyed) {
      void this._createPeer({ keepRoomCode: true });
    } else if (this.peer.disconnected) {
      try { this.peer.reconnect(); } catch { /* ignore */ }
    }
    const msg = `${reason} Si vuelve a entrar con el código ${this.roomCode}, el combate continuará.`;
    this.onStatus({ status: 'reconnecting', roomCode: this.roomCode, message: msg });
    this.onReconnecting(msg);
  }

  _attachGuestConnection(conn) {
    // Reject extra peer only if another active guest is currently welcomed, open, and recently heard from
    const recentlyAlive = Date.now() - this._lastSeen <= 6000;
    if (this.conn && this.conn !== conn && this._guestWelcomed && !this._guestDisconnected && this.conn.open && recentlyAlive) {
      let checked = false;
      conn.on('data', (msg) => {
        if (checked) return;
        checked = true;
        if (msg?.type === 'hello' && msg.guestSecret && this.guestSecret && msg.guestSecret === this.guestSecret) {
          // Same returning guest whose old socket hadn't closed yet -> replace cleanly!
          this._replaceAndHandleGuest(conn, msg);
          return;
        }
        try {
          conn.send({ type: 'reject', reason: 'La sala ya está llena.' });
        } catch {
          // Ignore
        }
        setTimeout(() => { try { conn.close(); } catch { /* ignore */ } }, 200);
      });
      return;
    }

    if (this.conn && this.conn !== conn) {
      try {
        this.conn.close();
      } catch {
        // Ignore stale connection close errors
      }
    }
    this.conn = conn;
    this._bindGuestConnEvents(conn);
  }

  _replaceAndHandleGuest(conn, initialHello) {
    try {
      this.conn?.close();
    } catch {
      // Ignore
    }
    this.conn = conn;
    this._guestDisconnected = true;
    this._bindGuestConnEvents(conn, initialHello);
  }

  _bindGuestConnEvents(conn, initialHello = null) {
    this._disconnected = false;
    let welcomed = false;
    let awaitingTeam = false;

    const handleHello = (msg) => {
      if (welcomed) return;

      // Case 1: Reconnecting into an active/saved session
      const hasHistory = this._p2History.length > 0;
      if (hasHistory && (this._guestDisconnected || (msg.guestSecret && msg.guestSecret === this.guestSecret))) {
        if (this.guestSecret && msg.guestSecret && msg.guestSecret !== this.guestSecret && !this._guestDisconnected) {
          this._send({ type: 'reject', reason: 'La sala ya está llena.' });
          setTimeout(() => { try { conn.close(); } catch { /* ignore */ } }, 200);
          return;
        }
        welcomed = true;
        this._guestWelcomed = true;
        this._guestDisconnected = false;
        if (!this.guestSecret) this.guestSecret = msg.guestSecret || generateSecret();
        this._startHeartbeat(
          (reason) => this._markGuestTemporarilyGone(reason),
          () => ({ sync: this._getSyncMeta() }),
        );
        this._watchIceState(conn, (reason) => this._markGuestTemporarilyGone(reason));
        this._send({
          type: 'resume-start',
          hostName: this.hostName,
          guestName: this.guestName,
          guestSecret: this.guestSecret,
          formatId: this.formatId,
          teamMode: this.teamMode,
          bestOf: this.bestOf,
          series: this.series,
        });
        for (let i = 0; i < this._p2History.length; i++) {
          this._send({ type: 'resume-chunk', seq: i, data: this._p2History[i] });
        }
        this._send({ type: 'resume-end', ...this._getSyncMeta() });
        this._saveSnapshot();
        this.onStatus({
          status: 'connected',
          roomCode: this.roomCode,
          message: `${this.guestName} se ha reconectado.`,
        });
        return;
      }

      // Prepare guest name
      this.hostName = sanitizeTrainerName(this.playerName, 'Anfitrión');
      let gName = sanitizeTrainerName(msg.name, 'Invitado');
      if (this.hostName.toLowerCase() === gName.toLowerCase()) {
        gName = `${gName.slice(0, 16)} (2)`;
      }
      this.guestName = gName;

      // Case 2: Custom team room -> validate guest team first
      if (this.teamMode === 'custom') {
        if (!msg.team) {
          awaitingTeam = true;
          this._send({
            type: 'need-team',
            hostName: this.hostName,
            formatId: this.formatId,
            bestOf: this.bestOf,
            series: this.series,
            error: '',
          });
          return;
        }
        const check = validatePackedTeam(msg.team, this.formatId);
        if (!check.valid) {
          awaitingTeam = true;
          this._send({
            type: 'need-team',
            hostName: this.hostName,
            formatId: this.formatId,
            bestOf: this.bestOf,
            series: this.series,
            error: check.error,
          });
          return;
        }
        this._p2Team = msg.team;
      }

      completeInitialWelcome();
    };

    const completeInitialWelcome = () => {
      if (welcomed) return;
      welcomed = true;
      awaitingTeam = false;
      this._guestWelcomed = true;
      this._guestDisconnected = false;
      this.guestSecret = generateSecret();
      this._send({
        type: 'welcome',
        hostName: this.hostName,
        guestName: this.guestName,
        guestSecret: this.guestSecret,
        formatId: this.formatId,
        teamMode: this.teamMode,
        bestOf: this.bestOf,
        series: this.series,
        side: 'p2',
      });
      this._startHeartbeat(
        (reason) => this._markGuestTemporarilyGone(reason),
        () => ({ sync: this._getSyncMeta() }),
      );
      this._watchIceState(conn, (reason) => this._markGuestTemporarilyGone(reason));
      this.onStatus({
        status: 'connected',
        roomCode: this.roomCode,
        message: `Conectado con ${this.guestName}.`,
      });
      this.onReady({
        side: 'p1',
        hostName: this.hostName,
        guestName: this.guestName,
        roomCode: this.roomCode,
        formatId: this.formatId,
        teamMode: this.teamMode,
        bestOf: this.bestOf,
        series: { ...this.series },
      });
      void this._startBattleStream({ replay: false });
    };

    const applyGuestChoice = async (clean, reqSeq) => {
      if (this.destroyed || !this.streams) return;
      await this.streams.p2.write(clean);
      const b = this._battleStream?.battle;
      const err = b?.p2?.choice?.error || '';
      this._send({ type: 'choice-ack', reqSeq, ok: !err, sync: this._getSyncMeta() });
      if (!err) {
        this._saveSnapshot();
        if (b?.p2?.isChoiceDone?.()) this.onOpponentReady();
      }
    };

    const applyGuestUndo = async (reqSeq) => {
      const b = this._battleStream?.battle;
      const p2 = b?.p2;
      if (!p2 || (reqSeq != null && reqSeq !== this._p2ReqSeq)) {
        this._send({ type: 'undo-result', ok: false, stale: true, reqSeq, sync: this._getSyncMeta() });
        return;
      }
      if (!p2.isChoiceDone()) {
        this._send({ type: 'undo-result', ok: true, reqSeq, sync: this._getSyncMeta() });
        this.onOpponentUndo();
        return;
      }
      if (p2.choice.cantUndo) {
        this._send({
          type: 'undo-result',
          ok: false,
          reason: 'No se puede cancelar esta jugada en este turno.',
          reqSeq,
          sync: this._getSyncMeta(),
        });
        return;
      }
      await this.streams.p2.write('undo');
      if (!p2.isChoiceDone()) {
        this._saveSnapshot();
        this._send({ type: 'undo-result', ok: true, reqSeq, sync: this._getSyncMeta() });
        this.onOpponentUndo();
      } else {
        this._send({
          type: 'undo-result',
          ok: false,
          reason: 'No se pudo cancelar la jugada.',
          reqSeq,
          sync: this._getSyncMeta(),
        });
      }
    };

    conn.on('data', (msg) => {
      if (this.destroyed || this.conn !== conn) return;
      this._ensureChannelOpen(conn);
      this._lastSeen = Date.now();
      if (!msg || typeof msg !== 'object') return;

      switch (msg.type) {
        case 'ping':
          this._send({ type: 'pong', t: msg.t, sync: this._getSyncMeta() });
          break;
        case 'pong':
          break;
        case 'hello':
          handleHello(msg);
          break;
        case 'sync-missing': {
          if (!welcomed) break;
          const fromSeq = Math.max(0, Number(msg.fromSeq) || 0);
          for (let i = fromSeq; i < this._p2History.length; i++) {
            this._send({ type: 'chunk', seq: i, data: this._p2History[i] });
          }
          break;
        }
        case 'submit-team': {
          if (!awaitingTeam || this.teamMode !== 'custom') break;
          const check = validatePackedTeam(msg.team, this.formatId);
          if (!check.valid) {
            this._send({
              type: 'need-team',
              hostName: this.hostName,
              formatId: this.formatId,
              bestOf: this.bestOf,
              series: this.series,
              error: check.error,
            });
            break;
          }
          this._p2Team = msg.team;
          completeInitialWelcome();
          break;
        }
        case 'choice': {
          if (!welcomed || !this.streams || !isValidChoice(msg.choice)) break;
          if (msg.reqSeq != null && msg.reqSeq !== this._p2ReqSeq) {
            this._send({ type: 'choice-ack', reqSeq: msg.reqSeq, ok: true, stale: true, sync: this._getSyncMeta() });
            break;
          }
          const clean = msg.choice.trim();
          void applyGuestChoice(clean, msg.reqSeq ?? null);
          break;
        }
        case 'undo': {
          if (!welcomed || !this.streams) break;
          void applyGuestUndo(msg.reqSeq ?? null);
          break;
        }
        case 'forfeit': {
          if (!welcomed || !this.streams) break;
          this._commands.push('>forcelose p2');
          this._saveSnapshot();
          void this.streams.omniscient.write('>forcelose p2');
          break;
        }
        case 'rematch-req': {
          if (!welcomed) break;
          this._guestRematch = true;
          if (this._hostRematch) {
            this._launchRematch();
          } else {
            this.onRematchRequest();
          }
          break;
        }
        case 'suspend': {
          if (welcomed) {
            this._markGuestTemporarilyGone(`${this.guestName} se ha desconectado temporalmente.`);
          }
          break;
        }
        case 'leave': {
          clearOnlineSession();
          this._triggerDisconnect(`${this.guestName} salió de la sala.`);
          break;
        }
        default:
          break;
      }
    });

    conn.on('close', () => {
      if (this.destroyed || this.conn !== conn) return;
      if (welcomed) {
        this._markGuestTemporarilyGone(`${this.guestName} se ha desconectado.`);
      } else {
        this.conn = null;
      }
    });

    conn.on('error', (err) => {
      if (this.destroyed || this.conn !== conn) return;
      if (welcomed) {
        this._markGuestTemporarilyGone(formatPeerError(err));
      } else {
        this.conn = null;
      }
    });

    if (initialHello) {
      handleHello(initialHello);
    }
  }

  _recordSeriesResultFromChunk(chunk) {
    if (this._replaying || this._seriesUpdatedForGame) return;
    const lines = chunk.split('\n');
    for (const line of lines) {
      if (line.startsWith('|win|')) {
        const winnerName = line.slice(5).trim();
        this._seriesUpdatedForGame = true;
        this._battleEnded = true;
        if (winnerName === this.hostName) this.series.p1Wins += 1;
        else if (winnerName === this.guestName) this.series.p2Wins += 1;
        const needed = Math.ceil(this.bestOf / 2);
        if (this.series.p1Wins >= needed) this.series.winnerSide = 'p1';
        else if (this.series.p2Wins >= needed) this.series.winnerSide = 'p2';
        this._saveSnapshot();
        this._send({ type: 'series-update', series: this.series });
        this.onSeriesUpdate({ ...this.series });
        break;
      }
      if (line === '|tie' || line.startsWith('|tie|')) {
        this._seriesUpdatedForGame = true;
        this._battleEnded = true;
        this._saveSnapshot();
        this._send({ type: 'series-update', series: this.series });
        this.onSeriesUpdate({ ...this.series });
        break;
      }
    }
  }

  _closeBattleStream() {
    this._streamGen += 1;
    this._battleStream = null;
    if (this.streams) {
      try {
        this.streams.omniscient.writeEnd();
      } catch {
        // Ignore cleanup errors
      }
      this.streams = null;
    }
  }

  _startBattleStream({ replay = false } = {}) {
    this._closeBattleStream();
    if (this.destroyed || this._disconnected) return Promise.resolve();

    const myGen = this._streamGen;
    const battleStream = new BattleStreams.BattleStream();
    const streams = BattleStreams.getPlayerStreams(battleStream);
    this._battleStream = battleStream;
    this.streams = streams;
    this._p1History = [];
    this._p2History = [];
    this._p1ReqSeq = 0;
    this._p2ReqSeq = 0;
    this._battleEnded = false;
    this._seriesUpdatedForGame = false;
    this._replaying = replay;

    ensureChampionsFormats();
    if (!replay) {
      this._seed = generateSeed();
      this._commands = [];
      if (this.teamMode !== 'custom') {
        const genOne = () => {
          if (isChampionsFormat(this.formatId)) return buildChampionsTeam(this.formatId);
          if (isChaosFormat(this.formatId)) return buildChaosTeam();
          if (this.formatId === RANDOM_DOUBLES_ID) return Teams.pack(Teams.generate(RANDOM_DOUBLES_ID));
          return Teams.pack(Teams.generate(RANDOM_SINGLES_ID));
        };
        this._p1Team = genOne();
        this._p2Team = genOne();
      }
    }

    let lastChunkAt = Date.now();

    // Host receives ONLY p1's fog-of-war view
    void (async () => {
      try {
        for await (const chunk of streams.p1) {
          if (this.destroyed || myGen !== this._streamGen) break;
          if (!chunk) continue;
          lastChunkAt = Date.now();
          if (chunk.includes('|request|')) this._p1ReqSeq += 1;
          this._p1History.push(chunk);
          if (!this._replaying) {
            this._recordSeriesResultFromChunk(chunk);
            this.onChunk(chunk);
          }
        }
      } catch (err) {
        if (!this.destroyed && myGen === this._streamGen) this.onError(err);
      }
    })();

    // Guest receives ONLY p2's fog-of-war view over WebRTC
    void (async () => {
      try {
        for await (const chunk of streams.p2) {
          if (this.destroyed || myGen !== this._streamGen || this._disconnected) break;
          if (!chunk) continue;
          lastChunkAt = Date.now();
          if (chunk.includes('|request|')) this._p2ReqSeq += 1;
          const parts = splitLongString(chunk, 9000);
          for (const part of parts) {
            const seq = this._p2History.length;
            this._p2History.push(part);
            if (!this._replaying && !this._guestDisconnected) {
              this._send({ type: 'chunk', seq, data: part });
            }
          }
        }
      } catch (err) {
        if (!this.destroyed && myGen === this._streamGen && !this._disconnected) {
          this.onError(err);
        }
      }
    })();

    // Drain omniscient silently
    void (async () => {
      try {
        for await (const _chunk of streams.omniscient) {
          if (this.destroyed || myGen !== this._streamGen) break;
        }
      } catch {
        // Ignored; surfaced on player streams
      }
    })();

    const spec = { formatid: this.formatId, seed: this._seed };
    const p1spec = { name: this.hostName, team: this._p1Team };
    const p2spec = { name: this.guestName, team: this._p2Team };

    let payload = `>start ${JSON.stringify(spec)}\n` +
      `>player p1 ${JSON.stringify(p1spec)}\n` +
      `>player p2 ${JSON.stringify(p2spec)}`;

    if (replay && this._commands.length) {
      payload += `\n${this._commands.join('\n')}`;
    }

    this._saveSnapshot();
    void streams.omniscient.write(payload);

    if (!replay) return Promise.resolve();

    // Wait briefly until replay stream settles so _p1History and _p2History are complete.
    return new Promise((resolve) => {
      const started = Date.now();
      const check = () => {
        if (this.destroyed || myGen !== this._streamGen) {
          this._replaying = false;
          resolve();
          return;
        }
        const idle = Date.now() - lastChunkAt;
        const elapsed = Date.now() - started;
        if (idle >= 90 || elapsed >= 1500) {
          this._replaying = false;
          const combined = this._p1History.join('\n');
          if (combined.includes('|win|') || combined.includes('|tie')) {
            this._battleEnded = true;
            this._seriesUpdatedForGame = true;
          }
          resolve();
          return;
        }
        setTimeout(check, 30);
      };
      setTimeout(check, 40);
    });
  }

  async sendChoice(choice, reqSeq = null) {
    if (this.destroyed || this._disconnected || !this.streams) return;
    if (reqSeq != null && reqSeq !== this._p1ReqSeq) return;
    const clean = String(choice || '').trim();
    await this.streams.p1.write(clean);
    const b = this._battleStream?.battle;
    const err = b?.p1?.choice?.error || '';
    if (!err) {
      this._saveSnapshot();
      if (b?.p1?.isChoiceDone?.()) {
        this._send({ type: 'opponent-ready', sync: this._getSyncMeta() });
      }
    }
  }

  async cancelChoice(reqSeq = null) {
    const b = this._battleStream?.battle;
    const p1 = b?.p1;
    if (!p1 || (reqSeq != null && reqSeq !== this._p1ReqSeq)) {
      this.onCancelResult({ ok: false, stale: true, reqSeq });
      return;
    }
    if (!p1.isChoiceDone()) {
      this.onCancelResult({ ok: true, reqSeq });
      return;
    }
    if (p1.choice.cantUndo) {
      this.onCancelResult({
        ok: false,
        reason: 'No se puede cancelar esta jugada en este turno.',
        reqSeq,
      });
      return;
    }
    await this.streams.p1.write('undo');
    if (!p1.isChoiceDone()) {
      this._saveSnapshot();
      this._send({ type: 'opponent-undo', sync: this._getSyncMeta() });
      this.onCancelResult({ ok: true, reqSeq });
    } else {
      this.onCancelResult({
        ok: false,
        reason: 'No se pudo cancelar la jugada.',
        reqSeq,
      });
    }
  }

  forfeit() {
    if (this.destroyed || this._disconnected || !this.streams) return;
    this._commands.push('>forcelose p1');
    this._saveSnapshot();
    void this.streams.omniscient.write('>forcelose p1');
  }

  requestRematch() {
    if (this.destroyed || this._disconnected || this._guestDisconnected) return;
    this._hostRematch = true;
    this._send({ type: 'rematch-req' });
    if (this._guestRematch) {
      this._launchRematch();
    }
  }

  _launchRematch() {
    this._hostRematch = false;
    this._guestRematch = false;
    if (this.bestOf === 1 || this.series.winnerSide) {
      this.series = { bestOf: this.bestOf, game: 1, p1Wins: 0, p2Wins: 0, winnerSide: null };
    } else {
      this.series = { ...this.series, game: (this.series.game || 1) + 1 };
    }
    this._send({
      type: 'rematch-start',
      hostName: this.hostName,
      guestName: this.guestName,
      formatId: this.formatId,
      teamMode: this.teamMode,
      bestOf: this.bestOf,
      series: this.series,
    });
    this.onRematchStart({
      hostName: this.hostName,
      guestName: this.guestName,
      series: { ...this.series },
    });
    void this._startBattleStream({ replay: false });
  }

  destroy({ intentional = false } = {}) {
    if (this.destroyed) return;
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
    if (intentional) {
      this._send({ type: 'leave' });
      clearOnlineSession();
    } else {
      this._send({ type: 'suspend' });
    }
    this.destroyed = true;
    this._guestWelcomed = false;
    this._closeBattleStream();
    this._closePeer();
  }
}

/**
 * Guest transport: connects to host room via PeerJS, supports custom team submission,
 * Bo1/Bo3 series updates, and automatic + manual session reconnection.
 */
export class OnlineGuestTransport extends BasePeerTransport {
  constructor({
    roomCode,
    playerName = 'Invitado',
    team = null,
    guestSecret = '',
    resumeSnapshot = null,
    onStatus,
    onReady,
    onResume,
    onNeedTeam,
    onReconnecting,
    onChunk,
    onOpponentReady,
    onOpponentUndo,
    onCancelResult,
    onSyncState,
    onSeriesUpdate,
    onRematchRequest,
    onRematchStart,
    onDisconnect,
    onError,
  } = {}) {
    super({ onStatus, onDisconnect, onError });
    this.resumeSnapshot = resumeSnapshot;
    this.roomCode = normalizeRoomInput(resumeSnapshot?.roomCode || roomCode);
    this.playerName = sanitizeTrainerName(resumeSnapshot?.guestName || playerName, 'Invitado');
    this.team = team || resumeSnapshot?.team || null;
    this.guestSecret = resumeSnapshot?.guestSecret || guestSecret || '';
    this.hostName = resumeSnapshot?.hostName || 'Anfitrión';
    this.guestName = this.playerName;
    this.formatId = resumeSnapshot?.formatId || 'gen9randombattle';
    this.teamMode = resumeSnapshot?.teamMode || 'random';
    this.bestOf = resumeSnapshot?.bestOf === 3 ? 3 : 1;
    this.series = resumeSnapshot?.series
      ? { ...resumeSnapshot.series }
      : { bestOf: this.bestOf, game: 1, p1Wins: 0, p2Wins: 0, winnerSide: null };

    this.onReady = onReady || (() => {});
    this.onResume = onResume || (() => {});
    this.onNeedTeam = onNeedTeam || (() => {});
    this.onReconnecting = onReconnecting || (() => {});
    this.onChunk = onChunk || (() => {});
    this.onOpponentReady = onOpponentReady || (() => {});
    this.onOpponentUndo = onOpponentUndo || (() => {});
    this.onCancelResult = onCancelResult || (() => {});
    this.onSyncState = onSyncState || (() => {});
    this.onSeriesUpdate = onSeriesUpdate || (() => {});
    this.onRematchRequest = onRematchRequest || (() => {});
    this.onRematchStart = onRematchStart || (() => {});

    this.started = false;
    this._everConnected = Boolean(resumeSnapshot);
    this._reconnectStartedAt = 0;
    this._reconnectTimer = null;
    this._signalingTimer = null;
    this._connectTimer = null;
    this._helloRetryTimer = null;
    this._choiceRetryTimer = null;
    this._nextChunkSeq = 0;
    this._reqSeq = 0;
    this._pendingChoice = null;
    this._syncReqCooldown = 0;
    this._leftByHost = false;
  }

  _saveSnapshot() {
    if (this.destroyed || !this.roomCode) return;
    saveOnlineSession({
      role: 'guest',
      roomCode: this.roomCode,
      hostName: this.hostName,
      guestName: this.guestName,
      guestSecret: this.guestSecret,
      formatId: this.formatId,
      teamMode: this.teamMode,
      bestOf: this.bestOf,
      series: this.series,
      team: this.team,
    });
  }

  _clearGuestTimers() {
    for (const key of ['_signalingTimer', '_connectTimer', '_helloRetryTimer', '_reconnectTimer', '_choiceRetryTimer']) {
      if (this[key]) {
        clearTimeout(this[key]);
        this[key] = null;
      }
    }
  }

  _clearPendingChoice() {
    if (this._choiceRetryTimer) {
      clearTimeout(this._choiceRetryTimer);
      this._choiceRetryTimer = null;
    }
    this._pendingChoice = null;
  }

  _scheduleChoiceRetry() {
    if (this._choiceRetryTimer) clearTimeout(this._choiceRetryTimer);
    this._choiceRetryTimer = setTimeout(() => {
      this._choiceRetryTimer = null;
      const pc = this._pendingChoice;
      if (!pc || this.destroyed || this._disconnected) return;
      if (!this.conn?.open) {
        this._scheduleReconnect('Se perdió la conexión al enviar tu jugada.');
        return;
      }
      if (pc.retries >= 3) {
        this._clearPendingChoice();
        return;
      }
      pc.retries += 1;
      this._send({ type: 'choice', choice: pc.choice, reqSeq: pc.reqSeq });
      this._scheduleChoiceRetry();
    }, 2500);
  }

  _requestMissingChunks() {
    const now = Date.now();
    if (now - this._syncReqCooldown < 1500) return;
    this._syncReqCooldown = now;
    this._send({ type: 'sync-missing', fromSeq: this._nextChunkSeq });
  }

  _handleSyncMeta(sync) {
    if (!sync || typeof sync !== 'object') return;
    if (typeof sync.p2Seq === 'number' && sync.p2Seq > this._nextChunkSeq) {
      this._requestMissingChunks();
    }
    if (this._pendingChoice) {
      if (sync.p2Chosen || (typeof sync.p2ReqSeq === 'number' && sync.p2ReqSeq !== this._pendingChoice.reqSeq)) {
        this._clearPendingChoice();
      } else if (typeof sync.p2ReqSeq === 'number' && sync.p2ReqSeq === this._pendingChoice.reqSeq && !sync.p2Chosen) {
        this._send({ type: 'choice', choice: this._pendingChoice.choice, reqSeq: this._pendingChoice.reqSeq });
      }
    }
    this.onSyncState({
      opponentReady: Boolean(sync.p1Chosen),
      myChosen: Boolean(sync.p2Chosen),
      reqSeq: sync.p2ReqSeq,
      hasPendingChoice: Boolean(this._pendingChoice),
    });
  }

  async start() {
    if (this.started || this.destroyed) return;
    this.started = true;
    this._connectAttempt({ isAutoRetry: false });
  }

  reconnectNow() {
    if (this.destroyed || this._leftByHost) return;
    this._disconnected = false;
    this._reconnectStartedAt = Date.now();
    this._clearGuestTimers();
    this._closePeer();
    this._connectAttempt({ isAutoRetry: true });
  }

  _scheduleReconnect(reason) {
    if (this.destroyed || this._disconnected) return;
    this._stopHeartbeat();
    this._detachIceState();
    try { this.conn?.close(); } catch { /* ignore */ }
    this.conn = null;
    try { this.peer?.destroy(); } catch { /* ignore */ }
    this.peer = null;

    if (!this._reconnectStartedAt) this._reconnectStartedAt = Date.now();
    if (Date.now() - this._reconnectStartedAt > GUEST_MAX_RECONNECT_MS) {
      this._triggerDisconnect(`No se pudo reconectar con ${this.hostName}. Puedes intentarlo de nuevo con el código ${this.roomCode}.`);
      return;
    }
    const msg = `${reason} Reintentando reconectar a la sala ${this.roomCode}…`;
    this.onStatus({ status: 'reconnecting', roomCode: this.roomCode, message: msg });
    this.onReconnecting(msg);
    this._reconnectTimer = setTimeout(() => {
      this._reconnectTimer = null;
      if (!this.destroyed && !this._disconnected) {
        this._connectAttempt({ isAutoRetry: true });
      }
    }, GUEST_RECONNECT_INTERVAL_MS);
  }

  async _connectAttempt({ isAutoRetry = false } = {}) {
    if (this.destroyed || this._disconnected) return;

    if (!this.roomCode) {
      const msg = 'Introduce un código de sala válido.';
      this.onStatus({ status: 'error', roomCode: '', message: msg });
      this.onError(new Error(msg));
      return;
    }

    this.onStatus({
      status: isAutoRetry ? 'reconnecting' : 'connecting',
      roomCode: this.roomCode,
      message: isAutoRetry
        ? `Reintentando conexión con la sala ${this.roomCode}…`
        : `Conectando con el servidor de salas para buscar ${this.roomCode}…`,
    });

    let Peer;
    try {
      ({ Peer } = await import('peerjs'));
    } catch {
      if (!this.destroyed) this.onError(new Error('No se pudo cargar PeerJS.'));
      return;
    }
    if (this.destroyed) return;

    const peer = new Peer(undefined, {
      debug: 1,
      config: PEER_CONFIG,
    });
    this.peer = peer;

    let peerOpened = false;
    let connOpened = false;
    let welcomed = false;
    let resumeBuf = [];

    const failBeforeWelcome = (message) => {
      this._clearGuestTimers();
      if (this.destroyed) return;
      if (this._everConnected && !this._disconnected) {
        this._scheduleReconnect(message);
        return;
      }
      this.onStatus({ status: 'error', roomCode: this.roomCode, message });
      this.onError(new Error(message));
      this._closePeer();
    };

    this._signalingTimer = setTimeout(() => {
      if (!peerOpened && !this.destroyed) {
        failBeforeWelcome('El servidor de salas (PeerJS) no respondió a tiempo (sin respuesta de 0.peerjs.com). Comprueba tu conexión o desactiva bloqueadores/VPN.');
      }
    }, GUEST_SIGNALING_TIMEOUT_MS);

    peer.on('open', () => {
      if (this.destroyed || this.peer !== peer) return;
      peerOpened = true;
      if (this._signalingTimer) {
        clearTimeout(this._signalingTimer);
        this._signalingTimer = null;
      }

      let lastIceState = 'new';

      this.onStatus({
        status: isAutoRetry ? 'reconnecting' : 'connecting',
        roomCode: this.roomCode,
        message: 'Sala localizada, negociando conexión WebRTC…',
      });

      this._connectTimer = setTimeout(() => {
        if (!welcomed && !this.destroyed) {
          failBeforeWelcome(
            `No se pudo establecer la conexión directa con la sala ${this.roomCode} (PeerJS OK · ICE: ${lastIceState}). Comprueba el código, que el anfitrión siga dentro, o si tu red bloquea WebRTC P2P.`
          );
        }
      }, GUEST_CONNECT_TIMEOUT_MS);

      const conn = peer.connect(PEER_PREFIX + this.roomCode, {
        reliable: true,
        serialization: 'json',
      });
      this.conn = conn;

      const handlePreWelcomeIce = (iceState) => {
        if (iceState) lastIceState = iceState;
        if (welcomed || this.destroyed || this.conn !== conn) return;
        if (iceState === 'checking') {
          this.onStatus({
            status: isAutoRetry ? 'reconnecting' : 'connecting',
            roomCode: this.roomCode,
            message: 'Negociando conexión directa WebRTC con el anfitrión…',
          });
        } else if (iceState === 'failed') {
          failBeforeWelcome(
            'No se pudo atravesar la red entre ambos dispositivos (PeerJS OK · ICE: failed). Suele ocurrir en redes 4G/5G (CGNAT) o routers que bloquean P2P directo sin servidor TURN.'
          );
        }
      };

      if (conn.on) conn.on('iceStateChanged', handlePreWelcomeIce);
      const pc = conn.peerConnection;
      if (pc) {
        handlePreWelcomeIce(pc.iceConnectionState);
        pc.addEventListener('iceconnectionstatechange', () => {
          handlePreWelcomeIce(pc.iceConnectionState);
        });
      }

      conn.on('open', () => {
        if (this.destroyed || this.conn !== conn) return;
        connOpened = true;
        this.onStatus({
          status: isAutoRetry ? 'reconnecting' : 'connecting',
          roomCode: this.roomCode,
          message: 'Canal abierto, sincronizando combate…',
        });
        const sendHello = () => {
          this._send({
            type: 'hello',
            name: this.playerName,
            team: this.team,
            guestSecret: this.guestSecret || undefined,
            resume: Boolean(this._everConnected),
          });
        };
        sendHello();
        this._helloRetryTimer = setTimeout(() => {
          this._helloRetryTimer = null;
          if (!welcomed && !this.destroyed && connOpened && this.conn === conn && conn.open) {
            sendHello();
          }
        }, 1200);
      });

      conn.on('data', (msg) => {
        if (this.destroyed || this.conn !== conn) return;
        this._ensureChannelOpen(conn);
        this._lastSeen = Date.now();
        if (!msg || typeof msg !== 'object') return;

        switch (msg.type) {
          case 'ping':
            this._send({ type: 'pong', t: msg.t });
            if (welcomed) this._handleSyncMeta(msg.sync);
            break;
          case 'pong':
            if (welcomed) this._handleSyncMeta(msg.sync);
            break;
          case 'reject':
            this._everConnected = false;
            failBeforeWelcome(msg.reason || 'No se pudo entrar en la sala.');
            break;
          case 'need-team':
            this._clearGuestTimers();
            this.hostName = sanitizeTrainerName(msg.hostName, 'Anfitrión');
            this.formatId = msg.formatId || 'gen9ou';
            this.teamMode = 'custom';
            this.bestOf = msg.bestOf === 3 ? 3 : 1;
            if (msg.series) this.series = { ...msg.series };
            this.onStatus({
              status: 'need-team',
              roomCode: this.roomCode,
              message: msg.error || 'Elige un equipo válido para entrar a la sala.',
            });
            this.onNeedTeam({
              hostName: this.hostName,
              formatId: this.formatId,
              bestOf: this.bestOf,
              series: { ...this.series },
              error: msg.error || '',
            });
            break;
          case 'welcome': {
            if (welcomed) break;
            welcomed = true;
            this._everConnected = true;
            this._reconnectStartedAt = 0;
            this._nextChunkSeq = 0;
            this._reqSeq = 0;
            this._clearPendingChoice();
            this._clearGuestTimers();
            this.hostName = sanitizeTrainerName(msg.hostName, 'Anfitrión');
            this.guestName = sanitizeTrainerName(msg.guestName, this.playerName);
            this.guestSecret = msg.guestSecret || this.guestSecret;
            this.formatId = msg.formatId || this.formatId;
            this.teamMode = msg.teamMode || 'random';
            this.bestOf = msg.bestOf === 3 ? 3 : 1;
            if (msg.series) this.series = { ...msg.series };
            this._saveSnapshot();
            this._startHeartbeat((reason) => this._scheduleReconnect(reason));
            this._watchIceState(conn, (reason) => this._scheduleReconnect(reason));
            this.onStatus({
              status: 'connected',
              roomCode: this.roomCode,
              message: `Conectado con ${this.hostName}.`,
            });
            this.onReady({
              side: 'p2',
              hostName: this.hostName,
              guestName: this.guestName,
              roomCode: this.roomCode,
              formatId: this.formatId,
              teamMode: this.teamMode,
              bestOf: this.bestOf,
              series: { ...this.series },
            });
            break;
          }
          case 'resume-start': {
            resumeBuf = [];
            this._nextChunkSeq = 0;
            this._reqSeq = 0;
            this._clearPendingChoice();
            this.hostName = sanitizeTrainerName(msg.hostName, this.hostName);
            this.guestName = sanitizeTrainerName(msg.guestName, this.guestName);
            this.guestSecret = msg.guestSecret || this.guestSecret;
            this.formatId = msg.formatId || this.formatId;
            this.teamMode = msg.teamMode || this.teamMode;
            this.bestOf = msg.bestOf === 3 ? 3 : 1;
            if (msg.series) this.series = { ...msg.series };
            break;
          }
          case 'resume-chunk':
            if (typeof msg.data === 'string' && msg.data) {
              resumeBuf.push(msg.data);
              if (msg.data.includes('|request|')) this._reqSeq += 1;
            }
            break;
          case 'resume-end': {
            welcomed = true;
            this._everConnected = true;
            this._reconnectStartedAt = 0;
            this._nextChunkSeq = typeof msg.p2Seq === 'number' ? msg.p2Seq : resumeBuf.length;
            if (typeof msg.p2ReqSeq === 'number') this._reqSeq = msg.p2ReqSeq;
            this._clearGuestTimers();
            this._saveSnapshot();
            this._startHeartbeat((reason) => this._scheduleReconnect(reason));
            this._watchIceState(conn, (reason) => this._scheduleReconnect(reason));
            this.onStatus({
              status: 'connected',
              roomCode: this.roomCode,
              message: `Reconectado con ${this.hostName}.`,
            });
            this.onResume({
              side: 'p2',
              hostName: this.hostName,
              guestName: this.guestName,
              roomCode: this.roomCode,
              formatId: this.formatId,
              teamMode: this.teamMode,
              bestOf: this.bestOf,
              series: { ...this.series },
              history: resumeBuf,
              myChosen: Boolean(msg.p2Chosen),
              opponentReady: Boolean(msg.p1Chosen),
            });
            resumeBuf = [];
            break;
          }
          case 'chunk':
            if (welcomed && typeof msg.data === 'string' && msg.data) {
              if (typeof msg.seq === 'number') {
                if (msg.seq < this._nextChunkSeq) break;
                if (msg.seq > this._nextChunkSeq) {
                  this._requestMissingChunks();
                  break;
                }
                this._nextChunkSeq = msg.seq + 1;
              }
              if (msg.data.includes('|request|')) {
                this._reqSeq += 1;
                this._clearPendingChoice();
              }
              this.onChunk(msg.data);
            }
            break;
          case 'choice-ack':
            if (this._pendingChoice && msg.reqSeq === this._pendingChoice.reqSeq) {
              this._clearPendingChoice();
            }
            if (welcomed) this._handleSyncMeta(msg.sync);
            break;
          case 'opponent-ready':
            if (welcomed) {
              this._handleSyncMeta(msg.sync);
              this.onOpponentReady();
            }
            break;
          case 'opponent-undo':
            if (welcomed) {
              this._handleSyncMeta(msg.sync);
              this.onOpponentUndo();
            }
            break;
          case 'undo-result':
            if (welcomed) {
              this._handleSyncMeta(msg.sync);
              this.onCancelResult(msg);
            }
            break;
          case 'series-update':
            if (msg.series) {
              this.series = { ...msg.series };
              this._saveSnapshot();
              this.onSeriesUpdate({ ...this.series });
            }
            break;
          case 'rematch-req':
            if (welcomed) this.onRematchRequest();
            break;
          case 'rematch-start':
            if (welcomed) {
              this._nextChunkSeq = 0;
              this._reqSeq = 0;
              this._clearPendingChoice();
              this.hostName = sanitizeTrainerName(msg.hostName, this.hostName);
              this.guestName = sanitizeTrainerName(msg.guestName, this.guestName);
              if (msg.series) this.series = { ...msg.series };
              this._saveSnapshot();
              this.onRematchStart({
                hostName: this.hostName,
                guestName: this.guestName,
                series: { ...this.series },
              });
            }
            break;
          case 'suspend':
            if (welcomed) {
              this._scheduleReconnect(`${this.hostName} se ha desconectado temporalmente.`);
            }
            break;
          case 'leave':
            this._leftByHost = true;
            clearOnlineSession();
            this._clearGuestTimers();
            this._triggerDisconnect(`${this.hostName} cerró la sala.`);
            break;
          default:
            break;
        }
      });

      conn.on('close', () => {
        this._clearGuestTimers();
        if (this.destroyed || this.conn !== conn) return;
        if (welcomed || this._everConnected) {
          this._scheduleReconnect(`Se perdió la conexión con ${this.hostName}.`);
        } else {
          failBeforeWelcome('La sala se cerró antes de completar la conexión.');
        }
      });

      conn.on('error', (err) => {
        this._clearGuestTimers();
        if (this.destroyed || this.conn !== conn) return;
        if (welcomed || this._everConnected) {
          this._scheduleReconnect(formatPeerError(err));
        } else {
          failBeforeWelcome(formatPeerError(err));
        }
      });
    });

    peer.on('error', (err) => {
      if (this.destroyed || this.peer !== peer) return;
      if (welcomed && !this._disconnected && (err?.type === 'network' || err?.type === 'socket-closed' || err?.type === 'socket-error')) {
        return;
      }
      if (welcomed || this._everConnected) {
        this._scheduleReconnect(formatPeerError(err));
      } else {
        failBeforeWelcome(formatPeerError(err));
      }
    });
  }

  submitTeam(packedTeam) {
    this.team = packedTeam;
    this._send({ type: 'submit-team', team: packedTeam });
  }

  sendChoice(choice, reqSeq = null) {
    if (this.destroyed || this._disconnected) return;
    const targetReqSeq = reqSeq ?? this._reqSeq;
    this._pendingChoice = { choice, reqSeq: targetReqSeq, retries: 0 };
    if (!this._send({ type: 'choice', choice, reqSeq: targetReqSeq })) {
      this._scheduleReconnect('Se perdió la conexión al enviar tu jugada.');
      return;
    }
    this._scheduleChoiceRetry();
  }

  cancelChoice(reqSeq = null) {
    if (this.destroyed) return;
    this._clearPendingChoice();
    const ok = this._send({ type: 'undo', reqSeq: reqSeq ?? this._reqSeq });
    if (!ok) {
      this.onCancelResult({ ok: false, reason: 'Sin conexión con la sala.' });
      this._scheduleReconnect('Se perdió la conexión al cancelar la jugada.');
    }
  }

  forfeit() {
    if (this.destroyed || this._disconnected) return;
    this._send({ type: 'forfeit' });
  }

  requestRematch() {
    if (this.destroyed || this._disconnected) return;
    this._send({ type: 'rematch-req' });
  }

  destroy({ intentional = false } = {}) {
    if (this.destroyed) return;
    this._clearGuestTimers();
    if (intentional) {
      this._send({ type: 'leave' });
      clearOnlineSession();
    } else {
      this._send({ type: 'suspend' });
    }
    this.destroyed = true;
    this._closePeer();
  }
}
