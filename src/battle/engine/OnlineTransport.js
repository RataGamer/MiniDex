import { BattleStreams, Teams } from '@pkmn/sim';
import { TeamGenerators } from '@pkmn/randoms';

Teams.setGeneratorFactory(TeamGenerators);

export const PEER_PREFIX = 'minidex-pvp-';

const ROOM_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const HEARTBEAT_INTERVAL_MS = 4000;
const HEARTBEAT_TIMEOUT_MS = 13000;
const GUEST_SIGNALING_TIMEOUT_MS = 12000;
const GUEST_CONNECT_TIMEOUT_MS = 22000;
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
  return typeof choice === 'string' && choice.length > 0 && choice.length <= 64 && CHOICE_RE.test(choice.trim());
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

  _startHeartbeat() {
    this._stopHeartbeat();
    this._lastSeen = Date.now();
    this._hbTimer = setInterval(() => {
      if (this.destroyed || this._disconnected) return;
      if (Date.now() - this._lastSeen > HEARTBEAT_TIMEOUT_MS) {
        this._triggerDisconnect('El rival dejó de responder (tiempo de espera agotado).');
        return;
      }
      this._send({ type: 'ping', t: Date.now() });
    }, HEARTBEAT_INTERVAL_MS);

    this._onBeforeUnload = () => {
      try {
        if (this.conn?.open) this.conn.send({ type: 'leave' });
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

  _watchIceState(conn) {
    const pc = conn?.peerConnection;
    if (!pc) return;
    this._detachIceState();
    this._iceHandler = () => {
      if (this.destroyed || this._disconnected) return;
      const state = pc.iceConnectionState;
      if (state === 'failed' || state === 'closed') {
        this._triggerDisconnect('Se ha perdido la conexión directa (WebRTC) con el rival.');
      }
    };
    pc.addEventListener('iceconnectionstatechange', this._iceHandler);
  }

  _detachIceState() {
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
 * Host transport: runs @pkmn/sim BattleStream locally, emits ONLY streams.p1
 * to the host UI, and sends ONLY streams.p2 chunks to the guest over WebRTC.
 */
export class OnlineHostTransport extends BasePeerTransport {
  constructor({
    formatId = 'gen9randombattle',
    playerName = 'Anfitrión',
    onStatus,
    onReady,
    onChunk,
    onOpponentReady,
    onRematchRequest,
    onRematchStart,
    onDisconnect,
    onError,
  } = {}) {
    super({ onStatus, onDisconnect, onError });
    this.formatId = formatId;
    this.playerName = sanitizeTrainerName(playerName, 'Anfitrión');
    this.onReady = onReady || (() => {});
    this.onChunk = onChunk || (() => {});
    this.onOpponentReady = onOpponentReady || (() => {});
    this.onRematchRequest = onRematchRequest || (() => {});
    this.onRematchStart = onRematchStart || (() => {});
    this.roomCode = '';
    this.hostName = this.playerName;
    this.guestName = 'Invitado';
    this.streams = null;
    this.started = false;
    this._retries = 0;
    this._hostRematch = false;
    this._guestRematch = false;
    this._streamGen = 0;
    this._guestWelcomed = false;
    this._reconnectTimer = null;
  }

  async start() {
    if (this.started || this.destroyed) return;
    this.started = true;
    this._guestWelcomed = false;
    this._createPeer();
  }

  async _createPeer() {
    if (this.destroyed) return;
    let Peer;
    try {
      ({ Peer } = await import('peerjs'));
    } catch (err) {
      if (!this.destroyed) this.onError(new Error('No se pudo cargar PeerJS.'));
      return;
    }
    if (this.destroyed) return;

    this.roomCode = generateRoomCode();
    this.onStatus({
      status: 'creating',
      roomCode: this.roomCode,
      message: 'Creando sala privada…',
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
      this.onStatus({
        status: 'waiting',
        roomCode: this.roomCode,
        message: 'Esperando a que se una tu amigo…',
      });
    });

    peer.on('disconnected', () => {
      if (this.destroyed || this.peer !== peer || this._guestWelcomed || peer.destroyed) return;
      if (this._reconnectTimer) clearTimeout(this._reconnectTimer);
      this._reconnectTimer = setTimeout(() => {
        this._reconnectTimer = null;
        if (this.destroyed || this.peer !== peer || this._guestWelcomed || peer.destroyed) return;
        try {
          peer.reconnect();
        } catch {
          // Handled by peer error event
        }
      }, 1500);
    });

    peer.on('connection', (conn) => {
      if (this.destroyed || this.peer !== peer) {
        conn.close();
        return;
      }
      if (this._guestWelcomed && this.conn?.open && !this._disconnected) {
        conn.on('open', () => {
          try {
            conn.send({ type: 'reject', reason: 'La sala ya está llena.' });
          } catch {
            // Ignore
          }
          setTimeout(() => conn.close(), 200);
        });
        return;
      }

      if (this.conn && this.conn !== conn) {
        try {
          this.conn.close();
        } catch {
          // Ignore stale connection close errors
        }
        this.conn = null;
        this._guestWelcomed = false;
      }

      this._attachGuestConnection(conn);
    });

    peer.on('error', (err) => {
      if (this.destroyed || this.peer !== peer) return;
      if (err?.type === 'unavailable-id' && !opened && this._retries < MAX_HOST_ID_RETRIES) {
        this._retries += 1;
        try { peer.destroy(); } catch { /* ignore */ }
        this.peer = null;
        void this._createPeer();
        return;
      }
      if (this.conn && !this._disconnected && (err?.type === 'network' || err?.type === 'socket-closed' || err?.type === 'socket-error')) {
        // Signaling dropped, P2P DataChannel may still be alive; don't abort active match.
        return;
      }
      if (this.conn && !this._disconnected) {
        this._triggerDisconnect(formatPeerError(err));
        return;
      }
      const msg = formatPeerError(err);
      this.onStatus({ status: 'error', roomCode: this.roomCode, message: msg });
      this.onError(new Error(msg));
    });
  }

  _attachGuestConnection(conn) {
    this.conn = conn;
    this._disconnected = false;
    let welcomed = false;

    conn.on('data', (msg) => {
      if (this.destroyed || this.conn !== conn) return;
      this._ensureChannelOpen(conn);
      this._lastSeen = Date.now();
      if (!msg || typeof msg !== 'object') return;

      switch (msg.type) {
        case 'ping':
          this._send({ type: 'pong', t: msg.t });
          break;
        case 'pong':
          break;
        case 'hello': {
          if (welcomed) break;
          welcomed = true;
          this._guestWelcomed = true;
          this.hostName = sanitizeTrainerName(this.playerName, 'Anfitrión');
          let gName = sanitizeTrainerName(msg.name, 'Invitado');
          if (this.hostName.toLowerCase() === gName.toLowerCase()) {
            gName = `${gName.slice(0, 16)} (2)`;
          }
          this.guestName = gName;
          this._send({
            type: 'welcome',
            hostName: this.hostName,
            guestName: this.guestName,
            formatId: this.formatId,
            side: 'p2',
          });
          this._startHeartbeat();
          this._watchIceState(conn);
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
          });
          this._startBattleStream();
          break;
        }
        case 'choice': {
          if (!welcomed || !this.streams || !isValidChoice(msg.choice)) break;
          void this.streams.p2.write(msg.choice.trim());
          this.onOpponentReady();
          break;
        }
        case 'forfeit': {
          if (!welcomed || !this.streams) break;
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
        case 'leave': {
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
        this._triggerDisconnect(`${this.guestName} se ha desconectado.`);
      } else {
        this._guestWelcomed = false;
        this.conn = null;
      }
    });

    conn.on('error', (err) => {
      if (this.destroyed || this.conn !== conn) return;
      if (welcomed) {
        this._triggerDisconnect(formatPeerError(err));
      } else {
        this._guestWelcomed = false;
        this.conn = null;
      }
    });
  }

  _closeBattleStream() {
    this._streamGen += 1;
    if (this.streams) {
      try {
        this.streams.omniscient.writeEnd();
      } catch {
        // Ignore cleanup errors
      }
      this.streams = null;
    }
  }

  _sendChunk(data) {
    if (typeof data !== 'string' || !data) return;
    if (data.length <= 10000) {
      this._send({ type: 'chunk', data });
      return;
    }
    const lines = data.split('\n');
    let buf = '';
    for (const line of lines) {
      const next = buf ? `${buf}\n${line}` : line;
      if (next.length > 10000 && buf) {
        this._send({ type: 'chunk', data: buf });
        buf = line;
      } else {
        buf = next;
      }
    }
    if (buf) this._send({ type: 'chunk', data: buf });
  }

  _startBattleStream() {
    this._closeBattleStream();
    if (this.destroyed || this._disconnected) return;

    const myGen = this._streamGen;
    const battleStream = new BattleStreams.BattleStream();
    const streams = BattleStreams.getPlayerStreams(battleStream);
    this.streams = streams;

    const p1Team = Teams.pack(Teams.generate(this.formatId));
    const p2Team = Teams.pack(Teams.generate(this.formatId));

    // Host receives ONLY p1's fog-of-war view
    void (async () => {
      try {
        for await (const chunk of streams.p1) {
          if (this.destroyed || myGen !== this._streamGen) break;
          if (chunk) this.onChunk(chunk);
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
          if (chunk) this._sendChunk(chunk);
        }
      } catch (err) {
        if (!this.destroyed && myGen === this._streamGen && !this._disconnected) {
          this.onError(err);
        }
      }
    })();

    // Drain omniscient silently so internal stream never backs up
    void (async () => {
      try {
        for await (const _chunk of streams.omniscient) {
          if (this.destroyed || myGen !== this._streamGen) break;
        }
      } catch {
        // Ignored; surfaced on player streams
      }
    })();

    const spec = { formatid: this.formatId };
    const p1spec = { name: this.hostName, team: p1Team };
    const p2spec = { name: this.guestName, team: p2Team };

    void streams.omniscient.write(
      `>start ${JSON.stringify(spec)}\n` +
      `>player p1 ${JSON.stringify(p1spec)}\n` +
      `>player p2 ${JSON.stringify(p2spec)}`
    );
  }

  sendChoice(choice) {
    if (this.destroyed || this._disconnected || !this.streams) return;
    void this.streams.p1.write(choice);
    this._send({ type: 'opponent-ready' });
  }

  forfeit() {
    if (this.destroyed || this._disconnected || !this.streams) return;
    void this.streams.omniscient.write('>forcelose p1');
  }

  requestRematch() {
    if (this.destroyed || this._disconnected) return;
    this._hostRematch = true;
    this._send({ type: 'rematch-req' });
    if (this._guestRematch) {
      this._launchRematch();
    }
  }

  _launchRematch() {
    this._hostRematch = false;
    this._guestRematch = false;
    this._send({
      type: 'rematch-start',
      hostName: this.hostName,
      guestName: this.guestName,
      formatId: this.formatId,
    });
    this.onRematchStart({ hostName: this.hostName, guestName: this.guestName });
    this._startBattleStream();
  }

  destroy() {
    if (this.destroyed) return;
    if (this._reconnectTimer) {
      clearTimeout(this._reconnectTimer);
      this._reconnectTimer = null;
    }
    this._send({ type: 'leave' });
    this.destroyed = true;
    this._guestWelcomed = false;
    this._closeBattleStream();
    this._closePeer();
  }
}

/**
 * Guest transport: connects to host room via PeerJS and relays ONLY p2's
 * filtered protocol chunks and choices.
 */
export class OnlineGuestTransport extends BasePeerTransport {
  constructor({
    roomCode,
    playerName = 'Invitado',
    onStatus,
    onReady,
    onChunk,
    onOpponentReady,
    onRematchRequest,
    onRematchStart,
    onDisconnect,
    onError,
  } = {}) {
    super({ onStatus, onDisconnect, onError });
    this.roomCode = normalizeRoomInput(roomCode);
    this.playerName = sanitizeTrainerName(playerName, 'Invitado');
    this.onReady = onReady || (() => {});
    this.onChunk = onChunk || (() => {});
    this.onOpponentReady = onOpponentReady || (() => {});
    this.onRematchRequest = onRematchRequest || (() => {});
    this.onRematchStart = onRematchStart || (() => {});
    this.hostName = 'Anfitrión';
    this.guestName = this.playerName;
    this.started = false;
    this._signalingTimer = null;
    this._connectTimer = null;
    this._helloRetryTimer = null;
  }

  _clearGuestTimers() {
    if (this._signalingTimer) {
      clearTimeout(this._signalingTimer);
      this._signalingTimer = null;
    }
    if (this._connectTimer) {
      clearTimeout(this._connectTimer);
      this._connectTimer = null;
    }
    if (this._helloRetryTimer) {
      clearTimeout(this._helloRetryTimer);
      this._helloRetryTimer = null;
    }
  }

  async start() {
    if (this.started || this.destroyed) return;
    this.started = true;

    if (!this.roomCode) {
      const msg = 'Introduce un código de sala válido.';
      this.onStatus({ status: 'error', roomCode: '', message: msg });
      this.onError(new Error(msg));
      return;
    }

    this.onStatus({
      status: 'connecting',
      roomCode: this.roomCode,
      message: `Conectando con el servidor de salas para buscar ${this.roomCode}…`,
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

    const failBeforeWelcome = (message) => {
      this._clearGuestTimers();
      if (this.destroyed) return;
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
        status: 'connecting',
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
            status: 'connecting',
            roomCode: this.roomCode,
            message: 'Negociando conexión directa WebRTC con el anfitrión…',
          });
        } else if (iceState === 'failed') {
          failBeforeWelcome(
            'No se pudo atravesar la red entre ambos dispositivos (PeerJS OK · ICE: failed). Suele ocurrir en redes 4G/5G (CGNAT) o routers que bloquean P2P directo sin servidor TURN.'
          );
        }
      };

      if (conn.on) {
        conn.on('iceStateChanged', handlePreWelcomeIce);
      }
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
          status: 'connecting',
          roomCode: this.roomCode,
          message: 'Canal abierto, sincronizando combate…',
        });
        this._send({ type: 'hello', name: this.playerName });
        this._helloRetryTimer = setTimeout(() => {
          this._helloRetryTimer = null;
          if (!welcomed && !this.destroyed && connOpened && this.conn === conn && conn.open) {
            this._send({ type: 'hello', name: this.playerName });
          }
        }, 1200);
      });

      conn.on('data', (msg) => {
        if (this.destroyed || this.conn !== conn) return;
        this._lastSeen = Date.now();
        if (!msg || typeof msg !== 'object') return;

        switch (msg.type) {
          case 'ping':
            this._send({ type: 'pong', t: msg.t });
            break;
          case 'pong':
            break;
          case 'reject':
            failBeforeWelcome(msg.reason || 'No se pudo entrar en la sala.');
            break;
          case 'welcome': {
            if (welcomed) break;
            welcomed = true;
            this._clearGuestTimers();
            this.hostName = sanitizeTrainerName(msg.hostName, 'Anfitrión');
            this.guestName = sanitizeTrainerName(msg.guestName, this.playerName);
            this._startHeartbeat();
            this._watchIceState(conn);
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
            });
            break;
          }
          case 'chunk':
            if (welcomed && typeof msg.data === 'string' && msg.data) {
              this.onChunk(msg.data);
            }
            break;
          case 'opponent-ready':
            if (welcomed) this.onOpponentReady();
            break;
          case 'rematch-req':
            if (welcomed) this.onRematchRequest();
            break;
          case 'rematch-start':
            if (welcomed) {
              this.hostName = sanitizeTrainerName(msg.hostName, this.hostName);
              this.guestName = sanitizeTrainerName(msg.guestName, this.guestName);
              this.onRematchStart({ hostName: this.hostName, guestName: this.guestName });
            }
            break;
          case 'leave':
            this._triggerDisconnect(`${this.hostName} cerró la sala.`);
            break;
          default:
            break;
        }
      });

      conn.on('close', () => {
        this._clearGuestTimers();
        if (this.destroyed || this.conn !== conn) return;
        if (welcomed) {
          this._triggerDisconnect(`Se perdió la conexión con ${this.hostName}.`);
        } else {
          failBeforeWelcome('La sala se cerró antes de completar la conexión.');
        }
      });

      conn.on('error', (err) => {
        this._clearGuestTimers();
        if (this.destroyed || this.conn !== conn) return;
        if (welcomed) {
          this._triggerDisconnect(formatPeerError(err));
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
      if (welcomed) {
        this._triggerDisconnect(formatPeerError(err));
      } else {
        failBeforeWelcome(formatPeerError(err));
      }
    });
  }

  sendChoice(choice) {
    if (this.destroyed || this._disconnected) return;
    this._send({ type: 'choice', choice });
  }

  forfeit() {
    if (this.destroyed || this._disconnected) return;
    this._send({ type: 'forfeit' });
  }

  requestRematch() {
    if (this.destroyed || this._disconnected) return;
    this._send({ type: 'rematch-req' });
  }

  destroy() {
    if (this.destroyed) return;
    this._clearGuestTimers();
    this._send({ type: 'leave' });
    this.destroyed = true;
    this._closePeer();
  }
}
