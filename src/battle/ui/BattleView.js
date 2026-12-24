import { Dex } from '@pkmn/sim';
import { BattleState } from '../engine/BattleState.js';
import { LocalBotTransport } from '../engine/LocalBotTransport.js';
import {
  OnlineHostTransport,
  OnlineGuestTransport,
  normalizeRoomInput,
  sanitizeTrainerName,
} from '../engine/OnlineTransport.js';
import { TurnQueue } from '../engine/TurnQueue.js';
import { SpanishDex, CAT_ES, STATUS_ES } from '../i18n/SpanishDex.js';
import { formatEvent } from './LogFormatter.js';
import { Stage2D } from './Stage2D.js';
import { Stage3D } from '../stage3d/Stage3D.js';
import { SCENARIOS, pickRandomScenario, getScenarioMeta } from '../stage3d/scenarios.js';
import { SCENARIOS_2D, getScenario2DMeta } from './backdrops2d.js';
import { MusicPlayer, MUSIC_TRACKS, getTrackMeta } from '../audio/MusicPlayer.js';
import { SfxPlayer } from '../audio/SfxPlayer.js';
import { TooltipCard } from './TooltipCard.js';

const SETTINGS_KEY = 'minidex_battle_settings_v3';
const TRAINER_NAME_KEY = 'minidex_trainer_name';
const LEGACY_SETTINGS_KEYS = ['minidex_battle_settings_v2', 'minidex_battle_settings_v1'];
const DEFAULT_SETTINGS = {
  scenario: 'random',
  speed: 'normal',
  cameraMotion: true,
  renderer: '3d',
  effects2d: 'full',
  music: 'random',
  volume: 0.1,
  muted: false,
  sfxVolume: 0.1,
  sfxMuted: false,
};

function loadSettings() {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return { ...DEFAULT_SETTINGS, ...parsed };
    }
    for (const key of LEGACY_SETTINGS_KEYS) {
      const legacyRaw = localStorage.getItem(key);
      if (!legacyRaw) continue;
      const legacy = JSON.parse(legacyRaw);
      const migrated = {
        ...DEFAULT_SETTINGS,
        scenario: legacy.scenario ?? DEFAULT_SETTINGS.scenario,
        speed: legacy.speed ?? DEFAULT_SETTINGS.speed,
        cameraMotion: legacy.cameraMotion ?? DEFAULT_SETTINGS.cameraMotion,
        renderer: legacy.renderer ?? DEFAULT_SETTINGS.renderer,
        music: legacy.music ?? DEFAULT_SETTINGS.music,
      };
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(migrated));
      return migrated;
    }
    return { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

function saveSettings(s) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(s));
  } catch {
    // Ignore storage errors
  }
}

function loadTrainerName() {
  try {
    return sanitizeTrainerName(localStorage.getItem(TRAINER_NAME_KEY), 'Jugador');
  } catch {
    return 'Jugador';
  }
}

function saveTrainerName(name) {
  try {
    localStorage.setItem(TRAINER_NAME_KEY, sanitizeTrainerName(name, 'Jugador'));
  } catch {
    // Ignore storage errors
  }
}

function extractInviteCodeFromHash() {
  const m = /^#\/combate\/([a-z0-9-]{4,16})$/i.exec(location.hash || '');
  return m ? normalizeRoomInput(m[1]) : '';
}

const GEAR_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
const GLOBE_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';
const VOL_ON_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
const VOL_OFF_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

function esc(str) {
  return String(str ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function hpColor(pct) {
  if (pct > 50) return '#4fd17a';
  if (pct > 20) return '#f2c94c';
  return '#ff6b5e';
}

export class BattleView {
  constructor(container, bridge) {
    this.container = container;
    this.bridge = bridge || window.__MINIDEX__;
    this.dex = new SpanishDex(this.bridge);
    this.state = null;
    this.transport = null;
    this.stage = null;
    this.tooltip = new TooltipCard(() => this.state, this.dex, this.bridge);
    this.teraArmed = false;
    this.busy = false;
    this.waitingChoice = false;
    this.mobileTab = 'battle';
    this.screen = 'lobby';
    this.mode = 'bot';
    this.trainerName = loadTrainerName();
    this._pendingJoinCode = extractInviteCodeFromHash();
    this._lobbyError = '';
    this._copyFeedback = '';
    this._copyTimer = null;
    this.online = this._emptyOnlineState();
    this._unsubState = null;
    this._unsubDex = null;
    this._destroyed = false;
    this._lastSeenEventCount = 0;
    this._lastCalloutEventCount = 0;

    this.settings = loadSettings();
    this.activeScenarioId = this.settings.scenario === 'random'
      ? pickRandomScenario()
      : this.settings.scenario;
    this.webglFailed = false;

    this.music = new MusicPlayer({
      volume: this.settings.volume,
      muted: this.settings.muted,
      onStateChange: () => {
        if (this._destroyed) return;
        this._syncAudioUi();
      },
    });
    this.sfx = new SfxPlayer({
      volume: this.settings.sfxVolume,
      muted: this.settings.sfxMuted,
    });

    this.turnQueue = new TurnQueue({
      speed: this.settings.speed === 'fast' ? 0.62 : 1,
      onBeat: (lines, isVisualBeat) => {
        if (this._destroyed || !this.state) return;
        const hasReq = lines.some((l) => l.startsWith('|request|'));
        const hasTurn = lines.some((l) => l.startsWith('|turn|'));
        this.state.applyLines(lines);
        if ((hasReq && !this.state.waiting) || this.state.ended) {
          this.waitingChoice = false;
        }
        if (hasTurn || (hasReq && !this.state.waiting) || this.state.ended) {
          this.online.opponentReady = false;
        }
        if (isVisualBeat) {
          this._updateCalloutFromLatest();
        }
      },
      onIdle: () => {
        if (this._destroyed || !this.state) return;
        this.busy = false;
        this._renderDock();
      },
    });

    this._renderShell();
    this.tooltip.attach(this.container);
    this._unsubDex = this.dex.onReady(() => {
      if (!this._destroyed && this.state) this._renderAll();
    });
    this._showLobby();
  }

  _emptyOnlineState() {
    return {
      role: null,
      roomCode: '',
      status: 'idle',
      statusMessage: '',
      error: '',
      hostName: '',
      guestName: '',
      disconnectReason: '',
      rematch: 'idle',
      opponentReady: false,
    };
  }

  _foeDisplayName() {
    if (this.mode === 'online') {
      return this.online.role === 'host'
        ? (this.online.guestName || 'Rival')
        : (this.online.hostName || 'Rival');
    }
    return this.state?.getFoeSide()?.name || 'Bot MiniDex';
  }

  _renderShell() {
    this.container.innerHTML = `
      <div class="bt-wrap">
        <section class="bt-lobby" id="bt-lobby"></section>

        <div class="bt-battle-screen" id="bt-battle-screen" hidden>
          <div class="bt-toolbar">
            <div class="bt-title-grp">
              <button type="button" class="btn bt-btn-ghost bt-back-btn" id="bt-back-lobby" aria-label="Volver a elegir modo de combate">← Modos</button>
              <h1 id="bt-title">Combate Aleatorio 6v6</h1>
              <span class="bt-badge" id="bt-mode-badge">Individuales · Gen 9 · vs Bot</span>
            </div>
            <div class="bt-actions">
              <div class="bt-audio-ctl" title="Música de combate">
                <button type="button" class="bt-mute-btn" id="bt-mute-btn" aria-label="Silenciar música"></button>
                <input type="range" id="bt-vol-slider" min="0" max="100" step="1" aria-label="Volumen de la música">
              </div>
              <button type="button" class="btn bt-btn-ghost bt-gear-btn bt-online-btn" id="bt-online-btn" aria-haspopup="dialog">${GLOBE_SVG}<span>Online</span></button>
              <button type="button" class="btn bt-btn-ghost bt-gear-btn" id="bt-settings-btn" aria-haspopup="dialog">${GEAR_SVG}<span>Ajustes</span></button>
              <button type="button" class="btn bt-btn-ghost" id="bt-forfeit">Rendirse</button>
              <button type="button" class="btn" id="bt-new">Nuevo combate</button>
            </div>
          </div>

          <div class="bt-mobile-tabs" role="tablist">
            <button type="button" class="on" data-tab="battle" role="tab">Combate</button>
            <button type="button" data-tab="log" role="tab">Registro <span class="bt-log-cnt" id="bt-log-cnt">0</span></button>
          </div>

          <div class="bt-layout" data-tab="battle">
            <section class="bt-main-col">
              <div class="bt-stage-host" id="bt-stage-host"></div>
              <div class="bt-dock cr" id="bt-dock"></div>
            </section>

            <aside class="bt-log-col cr" aria-label="Registro de combate">
              <div class="bt-log-hd">
                <span class="eyb">Registro de turnos</span>
                <span class="bt-log-hint">Pasa el ratón (o mantén pulsado) para ver fichas</span>
              </div>
              <div class="bt-log-body" id="bt-log-body"></div>
            </aside>
          </div>
        </div>

        <div class="bt-settings-backdrop" id="bt-online-modal" hidden>
          <div class="bt-settings-card cr" role="dialog" aria-modal="true" aria-labelledby="bt-online-title">
            <div class="bt-settings-hd">
              <h2 id="bt-online-title">Salas privadas online</h2>
              <button type="button" class="bt-settings-close" id="bt-online-close" aria-label="Cerrar salas online">×</button>
            </div>
            <div class="bt-settings-body" id="bt-online-body"></div>
          </div>
        </div>

        <div class="bt-settings-backdrop" id="bt-settings-modal" hidden>
          <div class="bt-settings-card cr" role="dialog" aria-modal="true" aria-labelledby="bt-settings-title">
            <div class="bt-settings-hd">
              <h2 id="bt-settings-title">Ajustes del combate</h2>
              <button type="button" class="bt-settings-close" id="bt-settings-close" aria-label="Cerrar ajustes">×</button>
            </div>
            <div class="bt-settings-body" id="bt-settings-body"></div>
          </div>
        </div>

        <div class="bt-credits">
          <b>Créditos y aviso legal:</b> Proyecto de fans sin ánimo de lucro, no afiliado a Nintendo, Creatures Inc., GAME FREAK inc. ni The Pokémon Company. Motor: <a href="https://github.com/pkmn/ps" target="_blank" rel="noopener">@pkmn/sim y @pkmn/randoms</a> (MIT). Online P2P: <a href="https://peerjs.com" target="_blank" rel="noopener">PeerJS</a> (MIT). 3D: <a href="https://threejs.org" target="_blank" rel="noopener">Three.js</a> (MIT). Audio: <a href="https://play.pokemonshowdown.com/audio/" target="_blank" rel="noopener">Pokémon Showdown</a>. Datos y sprites: <a href="https://pokeapi.co" target="_blank" rel="noopener">PokéAPI</a>.
        </div>
      </div>
    `;

    this.lobbyEl = this.container.querySelector('#bt-lobby');
    this.battleScreenEl = this.container.querySelector('#bt-battle-screen');
    this.stageHost = this.container.querySelector('#bt-stage-host');
    this.dockEl = this.container.querySelector('#bt-dock');
    this.logBody = this.container.querySelector('#bt-log-body');
    this.layoutEl = this.container.querySelector('.bt-layout');
    this.titleEl = this.container.querySelector('#bt-title');
    this.modeBadgeEl = this.container.querySelector('#bt-mode-badge');
    this.onlineBtn = this.container.querySelector('#bt-online-btn');
    this.onlineModal = this.container.querySelector('#bt-online-modal');
    this.onlineBody = this.container.querySelector('#bt-online-body');
    this.newBtn = this.container.querySelector('#bt-new');
    this.forfeitBtn = this.container.querySelector('#bt-forfeit');
    this.logCntEl = this.container.querySelector('#bt-log-cnt');
    this.settingsModal = this.container.querySelector('#bt-settings-modal');
    this.settingsBody = this.container.querySelector('#bt-settings-body');
    this.muteBtn = this.container.querySelector('#bt-mute-btn');
    this.volSlider = this.container.querySelector('#bt-vol-slider');

    this._syncAudioUi();
    this._syncToolbarUi();

    this.container.querySelector('#bt-back-lobby')?.addEventListener('click', () => this._showLobby());

    this.muteBtn?.addEventListener('click', () => {
      this.settings.muted = !this.settings.muted;
      saveSettings(this.settings);
      this.music.setMuted(this.settings.muted);
    });
    this.volSlider?.addEventListener('input', (e) => {
      const vol = Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100;
      this.settings.volume = vol;
      if (vol > 0 && this.settings.muted) this.settings.muted = false;
      saveSettings(this.settings);
      this.music.setVolume(vol);
    });

    this.onlineBtn?.addEventListener('click', () => this._openOnlineModal());
    this.container.querySelector('#bt-online-close')?.addEventListener('click', () => this._closeOnlineModal());
    this.onlineModal?.addEventListener('click', (e) => {
      if (e.target === this.onlineModal) this._closeOnlineModal();
    });

    this.container.querySelector('#bt-settings-btn')?.addEventListener('click', () => this._openSettings());
    this.container.querySelector('#bt-settings-close')?.addEventListener('click', () => this._closeSettings());
    this.settingsModal?.addEventListener('click', (e) => {
      if (e.target === this.settingsModal) this._closeSettings();
    });
    this._onEscSettings = (e) => {
      if (e.key !== 'Escape') return;
      if (this.onlineModal && !this.onlineModal.hidden) this._closeOnlineModal();
      else if (this.settingsModal && !this.settingsModal.hidden) this._closeSettings();
    };
    document.addEventListener('keydown', this._onEscSettings);

    this.newBtn?.addEventListener('click', () => {
      if (this.mode === 'online') {
        this._leaveOnlineRoom({ startBot: false });
      } else {
        this.startNewBattle();
      }
    });
    this.forfeitBtn?.addEventListener('click', () => {
      if (!this.state || this.state.ended) return;
      if (this.mode === 'online' && this.online.status !== 'connected') return;
      this.transport?.forfeit();
    });

    this.container.querySelector('.bt-mobile-tabs')?.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-tab]');
      if (!btn) return;
      this.mobileTab = btn.dataset.tab;
      this.layoutEl.dataset.tab = this.mobileTab;
      this.container.querySelectorAll('.bt-mobile-tabs button').forEach((b) => {
        b.classList.toggle('on', b === btn);
      });
    });

    this.dockEl.addEventListener('click', (e) => this._handleDockClick(e));
  }

  _countEvents() {
    if (!this.state) return 0;
    let total = 0;
    for (const b of this.state.turns) total += b.events.length;
    return total;
  }

  _updateCalloutFromLatest() {
    if (!this.state) return;
    const allEvents = [];
    for (const b of this.state.turns) {
      for (const ev of b.events) allEvents.push(ev);
    }
    const fresh = allEvents.slice(this._lastCalloutEventCount);
    this._lastCalloutEventCount = allEvents.length;
    if (!fresh.length) return;
    const tmp = document.createElement('div');
    for (const ev of fresh) {
      const formatted = formatEvent(ev, this.dex, this.state.mySide);
      if (!formatted?.html) continue;
      tmp.innerHTML = formatted.html;
      const plain = tmp.textContent.replace(/\s+/g, ' ').trim();
      if (plain) this.stage?.pushCallout?.(plain, formatted.cls || '');
    }
  }

  _syncAudioUi() {
    if (!this.muteBtn || !this.volSlider) return;
    const muted = Boolean(this.settings.muted) || this.settings.volume <= 0;
    const volPct = Math.round((this.settings.volume ?? 0.1) * 100);
    this.muteBtn.innerHTML = muted ? VOL_OFF_SVG : VOL_ON_SVG;
    this.muteBtn.classList.toggle('muted', muted);
    const activeMeta = this.music?.activeTrackId ? getTrackMeta(this.music.activeTrackId) : null;
    const trackLabel = activeMeta ? activeMeta.label : 'Sin pista';
    const gestureHint = this.music?.awaitingGesture ? ' (haz clic para iniciar audio)' : '';
    this.muteBtn.title = muted
      ? `Activar música (${trackLabel})`
      : `Silenciar música: ${trackLabel}${gestureHint}`;
    this.muteBtn.setAttribute('aria-label', muted ? 'Activar música' : 'Silenciar música');
    this.volSlider.value = String(volPct);

    const setMute = this.settingsBody?.querySelector('#bt-set-mute');
    const setVol = this.settingsBody?.querySelector('#bt-set-vol');
    const setVolLbl = this.settingsBody?.querySelector('#bt-set-vol-lbl');
    if (setMute) {
      setMute.innerHTML = muted ? VOL_OFF_SVG : VOL_ON_SVG;
      setMute.classList.toggle('muted', muted);
      setMute.setAttribute('aria-label', muted ? 'Activar música' : 'Silenciar música');
    }
    if (setVol && document.activeElement !== setVol) setVol.value = String(volPct);
    if (setVolLbl) setVolLbl.textContent = `${volPct}%`;

    const sfxMuted = Boolean(this.settings.sfxMuted) || this.settings.sfxVolume <= 0;
    const sfxPct = Math.round((this.settings.sfxVolume ?? 0.1) * 100);
    const setSfxMute = this.settingsBody?.querySelector('#bt-set-sfx-mute');
    const setSfxVol = this.settingsBody?.querySelector('#bt-set-sfx-vol');
    const setSfxLbl = this.settingsBody?.querySelector('#bt-set-sfx-lbl');
    if (setSfxMute) {
      setSfxMute.innerHTML = sfxMuted ? VOL_OFF_SVG : VOL_ON_SVG;
      setSfxMute.classList.toggle('muted', sfxMuted);
      setSfxMute.setAttribute('aria-label', sfxMuted ? 'Activar efectos y gritos' : 'Silenciar efectos y gritos');
    }
    if (setSfxVol && document.activeElement !== setSfxVol) setSfxVol.value = String(sfxPct);
    if (setSfxLbl) setSfxLbl.textContent = `${sfxPct}%`;
  }

  _initStage() {
    this.stage?.destroy();
    this.stage = null;
    if (this.settings.renderer === '3d' && !this.webglFailed) {
      try {
        this.stage = new Stage3D(this.stageHost, this.dex, {
          scenarioId: this.activeScenarioId,
          cameraMotion: this.settings.cameraMotion,
        });
        return;
      } catch (err) {
        console.warn('WebGL no disponible, usando estadio 2D:', err);
        this.webglFailed = true;
      }
    }
    this.stage = new Stage2D(this.stageHost, this.dex, {
      scenarioId: this.activeScenarioId,
      effects2d: this.settings.effects2d || 'full',
    });
  }

  _openSettings() {
    if (!this.settingsModal) return;
    this.tooltip.hide();
    this._renderSettings();
    this.settingsModal.hidden = false;
  }

  _closeSettings() {
    if (!this.settingsModal) return;
    this.settingsModal.hidden = true;
  }

  _renderSettings() {
    if (!this.settingsBody) return;
    const is2D = this.settings.renderer === '2d' || this.webglFailed;
    const scenarioList = is2D ? SCENARIOS_2D : SCENARIOS;
    const activeMeta = is2D
      ? getScenario2DMeta(this.activeScenarioId)
      : getScenarioMeta(this.activeScenarioId);
    const scenCards = scenarioList.map((sc) => {
      const on = this.settings.scenario === sc.id;
      const sub = sc.id === 'random'
        ? `${sc.desc} (ahora: ${activeMeta.name})`
        : sc.desc;
      return `
        <button type="button" class="bt-sc-btn${on ? ' on' : ''}" data-sc="${sc.id}">
          <span class="bt-sc-ic">${sc.icon}</span>
          <span class="bt-sc-tx"><b>${esc(sc.name)}</b><small>${esc(sub)}</small></span>
        </button>
      `;
    }).join('');

    const playingMeta = this.music?.activeTrackId ? getTrackMeta(this.music.activeTrackId) : null;
    const musicCards = MUSIC_TRACKS.map((tr) => {
      const on = this.settings.music === tr.id;
      const available = this.music.hasSource(tr.id);
      const custom = this.music.hasCustom(tr.id);
      let sub = tr.sub;
      if (tr.id === 'random' && playingMeta) {
        sub = `${tr.sub} (ahora: ${playingMeta.label})`;
      } else if (custom) {
        sub = `Archivo local: ${this.music.customName(tr.id)}`;
      }
      const uploadHtml = tr.id !== 'random' && !tr.builtIn && (!this.music.localAvailable.has(tr.id) || custom)
        ? `<div class="bt-tr-actions">
             <label class="bt-tr-up" title="Adjuntar MP3/OGG/WAV local">${custom ? 'Cambiar' : 'Subir audio'}<input type="file" accept="audio/*" data-up-track="${tr.id}" hidden></label>
             ${custom ? `<button type="button" class="bt-tr-del" data-del-track="${tr.id}">Quitar</button>` : ''}
           </div>`
        : '';
      return `
        <div class="bt-tr-item${on ? ' on' : ''}${available ? '' : ' unavailable'}">
          <button type="button" class="bt-tr-btn" data-track="${tr.id}" ${available ? '' : 'disabled'}>
            <span class="bt-sc-ic">${tr.icon}</span>
            <span class="bt-sc-tx">
              <b>${esc(tr.label)}${!available ? ' <em class="bt-tr-miss">Sin archivo</em>' : ''}</b>
              <small>${esc(sub)}</small>
            </span>
          </button>
          ${uploadHtml}
        </div>
      `;
    }).join('');

    this.settingsBody.innerHTML = `
      <div class="bt-set-row bt-set-mode-row">
        <div>
          <b>Modo de escenario</b>
          <small class="mu">${this.webglFailed ? 'WebGL no está disponible en este navegador (usando 2D).' : 'Elige entre estadio 3D con Three.js o fondos ilustrados estilo Showdown en 2D'}</small>
        </div>
        <div class="sw2">
          <button type="button" data-ren="3d" class="${!is2D ? 'on' : ''}" ${this.webglFailed ? 'disabled' : ''}>Estadio 3D</button>
          <button type="button" data-ren="2d" class="${is2D ? 'on' : ''}">Escenario 2D</button>
        </div>
      </div>

      <div class="bt-set-sec bt-set-divider">
        <span class="eyb">${is2D ? 'Fondo y efectos 2D' : 'Escenario y efectos 3D'}</span>
        <div class="bt-sc-grid">${scenCards}</div>
      </div>

      <div class="bt-set-sec bt-set-divider">
        <span class="eyb">Volumen (música y efectos)</span>
        <div class="bt-vol-grid">
          <div class="bt-vol-card">
            <div class="bt-vol-lbl">
              <b>Música</b>
              <span id="bt-set-vol-lbl">${Math.round((this.settings.volume ?? 0.1) * 100)}%</span>
            </div>
            <div class="bt-set-vol">
              <button type="button" class="bt-mute-btn sm${this.settings.muted || this.settings.volume <= 0 ? ' muted' : ''}" id="bt-set-mute" aria-label="${this.settings.muted || this.settings.volume <= 0 ? 'Activar música' : 'Silenciar música'}">${this.settings.muted || this.settings.volume <= 0 ? VOL_OFF_SVG : VOL_ON_SVG}</button>
              <input type="range" id="bt-set-vol" min="0" max="100" step="1" value="${Math.round((this.settings.volume ?? 0.1) * 100)}" aria-label="Volumen de música">
            </div>
          </div>
          <div class="bt-vol-card">
            <div class="bt-vol-lbl">
              <b>Efectos y gritos</b>
              <span id="bt-set-sfx-lbl">${Math.round((this.settings.sfxVolume ?? 0.1) * 100)}%</span>
            </div>
            <div class="bt-set-vol">
              <button type="button" class="bt-mute-btn sm${this.settings.sfxMuted || this.settings.sfxVolume <= 0 ? ' muted' : ''}" id="bt-set-sfx-mute" aria-label="${this.settings.sfxMuted || this.settings.sfxVolume <= 0 ? 'Activar efectos y gritos' : 'Silenciar efectos y gritos'}">${this.settings.sfxMuted || this.settings.sfxVolume <= 0 ? VOL_OFF_SVG : VOL_ON_SVG}</button>
              <input type="range" id="bt-set-sfx-vol" min="0" max="100" step="1" value="${Math.round((this.settings.sfxVolume ?? 0.1) * 100)}" aria-label="Volumen de efectos y gritos">
            </div>
          </div>
        </div>
      </div>

      <div class="bt-set-sec bt-set-divider">
        <div class="bt-set-music-hd">
          <span class="eyb">Música de combate (VS Entrenador)</span>
        </div>
        <div class="bt-sc-grid">${musicCards}</div>
        <p class="bt-music-note mu">${
          this.music.hasSource('gen8') && this.music.hasSource('gen9') && this.music.hasSource('champions')
            ? 'Todas las generaciones (Gen I–IX) y Pokémon Champions disponibles.'
            : 'Gen I–VII se reproducen desde Pokémon Showdown. Para Gen VIII, Gen IX y Pokémon Champions puedes subir tu propio MP3/OGG (se guarda solo en tu navegador).'
        }</p>
      </div>

      <div class="bt-set-row">
        <div>
          <b>Velocidad de animaciones</b>
          <small class="mu">Duración de cada acción del turno</small>
        </div>
        <div class="sw2">
          <button type="button" data-speed="normal" class="${this.settings.speed === 'normal' ? 'on' : ''}">Normal</button>
          <button type="button" data-speed="fast" class="${this.settings.speed === 'fast' ? 'on' : ''}">Rápida</button>
        </div>
      </div>

      ${is2D ? `
      <div class="bt-set-row">
        <div>
          <b>Efectos de combate 2D</b>
          <small class="mu">Nivel de animaciones y partículas en el modo 2D</small>
        </div>
        <div class="sw2">
          <button type="button" data-fx2d="full" class="${(this.settings.effects2d || 'full') === 'full' ? 'on' : ''}">Completos</button>
          <button type="button" data-fx2d="simple" class="${this.settings.effects2d === 'simple' ? 'on' : ''}">Sencillos</button>
        </div>
      </div>
      ` : `
      <div class="bt-set-row">
        <div>
          <b>Cámara dinámica</b>
          <small class="mu">Movimiento suave de cámara en el estadio 3D</small>
        </div>
        <div class="sw2">
          <button type="button" data-cam="on" class="${this.settings.cameraMotion ? 'on' : ''}">Activada</button>
          <button type="button" data-cam="off" class="${!this.settings.cameraMotion ? 'on' : ''}">Fija</button>
        </div>
      </div>
      `}
    `;

    this.settingsBody.querySelectorAll('[data-sc]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const next = btn.dataset.sc;
        this.settings.scenario = next;
        saveSettings(this.settings);
        this.activeScenarioId = next === 'random'
          ? pickRandomScenario(this.activeScenarioId)
          : next;
        this.stage?.setScenario?.(this.activeScenarioId);
        this._renderSettings();
      });
    });

    this.settingsBody.querySelectorAll('[data-track]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        const next = btn.dataset.track;
        this.settings.music = next;
        saveSettings(this.settings);
        this.music.playTrack(next);
        this._syncAudioUi();
        this._renderSettings();
      });
    });

    this.settingsBody.querySelectorAll('[data-up-track]').forEach((input) => {
      input.addEventListener('change', async () => {
        const file = input.files?.[0];
        if (!file) return;
        const id = input.dataset.upTrack;
        const ok = await this.music.attachCustomFile(id, file);
        if (ok) {
          this.settings.music = id;
          saveSettings(this.settings);
          this.music.playTrack(id);
          this._syncAudioUi();
          this._renderSettings();
        }
      });
    });

    this.settingsBody.querySelectorAll('[data-del-track]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.dataset.delTrack;
        await this.music.removeCustomFile(id);
        if (this.settings.music === id && !this.music.hasSource(id)) {
          this.settings.music = 'random';
          saveSettings(this.settings);
          this.music.playTrack('random');
        }
        this._syncAudioUi();
        this._renderSettings();
      });
    });

    this.settingsBody.querySelector('#bt-set-mute')?.addEventListener('click', () => {
      this.settings.muted = !this.settings.muted;
      saveSettings(this.settings);
      this.music.setMuted(this.settings.muted);
    });

    this.settingsBody.querySelector('#bt-set-vol')?.addEventListener('input', (e) => {
      const vol = Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100;
      this.settings.volume = vol;
      if (vol > 0 && this.settings.muted) this.settings.muted = false;
      saveSettings(this.settings);
      this.music.setVolume(vol);
      this._syncAudioUi();
    });

    this.settingsBody.querySelector('#bt-set-sfx-mute')?.addEventListener('click', () => {
      this.settings.sfxMuted = !this.settings.sfxMuted;
      saveSettings(this.settings);
      this.sfx.setMuted(this.settings.sfxMuted);
      this._syncAudioUi();
    });

    this.settingsBody.querySelector('#bt-set-sfx-vol')?.addEventListener('input', (e) => {
      const vol = Math.max(0, Math.min(100, Number(e.target.value) || 0)) / 100;
      this.settings.sfxVolume = vol;
      if (vol > 0 && this.settings.sfxMuted) this.settings.sfxMuted = false;
      saveSettings(this.settings);
      this.sfx.setVolume(vol);
      this.sfx.setMuted(this.settings.sfxMuted);
      this._syncAudioUi();
    });

    this.settingsBody.querySelectorAll('[data-speed]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.speed = btn.dataset.speed;
        saveSettings(this.settings);
        this.turnQueue.setSpeed(this.settings.speed === 'fast' ? 0.62 : 1);
        this._renderSettings();
      });
    });

    this.settingsBody.querySelectorAll('[data-fx2d]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.effects2d = btn.dataset.fx2d;
        saveSettings(this.settings);
        this.stage?.setEffectsLevel?.(this.settings.effects2d);
        this._renderSettings();
      });
    });

    this.settingsBody.querySelectorAll('[data-cam]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.settings.cameraMotion = btn.dataset.cam === 'on';
        saveSettings(this.settings);
        this.stage?.setCameraMotion?.(this.settings.cameraMotion);
        this._renderSettings();
      });
    });

    this.settingsBody.querySelectorAll('[data-ren]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        const next = btn.dataset.ren;
        if (next === this.settings.renderer) return;
        this.settings.renderer = next;
        saveSettings(this.settings);
        if (this.screen === 'battle') {
          this._initStage();
          if (this.state) this.stage?.render(this.state);
        }
        this._renderSettings();
      });
    });
  }

  _syncToolbarUi() {
    if (!this.titleEl || !this.modeBadgeEl || !this.onlineBtn || !this.newBtn) return;
    const o = this.online;
    if (this.mode === 'online' || o.status === 'creating' || o.status === 'waiting' || o.status === 'connecting') {
      this.titleEl.textContent = 'Combate Online 6v6';
      this.newBtn.textContent = 'Salir de sala';
      this.modeBadgeEl.className = 'bt-badge';
      if (o.status === 'connected') {
        this.modeBadgeEl.classList.add('online');
        this.modeBadgeEl.textContent = `En línea · Sala ${o.roomCode}`;
        this.onlineBtn.innerHTML = `<span class="bt-online-dot on"></span><span>Sala ${esc(o.roomCode)}</span>`;
      } else if (o.status === 'waiting' || o.status === 'creating' || o.status === 'connecting') {
        this.modeBadgeEl.classList.add('waiting');
        this.modeBadgeEl.textContent = o.roomCode ? `Esperando rival · Sala ${o.roomCode}` : 'Conectando…';
        this.onlineBtn.innerHTML = `<span class="bt-online-dot wait"></span><span>${o.roomCode ? `Sala ${esc(o.roomCode)}` : 'Conectando'}</span>`;
      } else if (o.status === 'disconnected') {
        this.modeBadgeEl.classList.add('offline');
        this.modeBadgeEl.textContent = `Desconectado · Sala ${o.roomCode}`;
        this.onlineBtn.innerHTML = `<span class="bt-online-dot off"></span><span>Desconectado</span>`;
      } else {
        this.modeBadgeEl.textContent = 'Salas online · Gen 9';
        this.onlineBtn.innerHTML = `${GLOBE_SVG}<span>Online</span>`;
      }
    } else {
      this.titleEl.textContent = 'Combate Aleatorio 6v6';
      this.modeBadgeEl.className = 'bt-badge';
      this.modeBadgeEl.textContent = 'Individuales · Gen 9 · vs Bot';
      this.onlineBtn.innerHTML = `${GLOBE_SVG}<span>Online</span>`;
      this.newBtn.textContent = 'Nuevo combate';
    }
    if (this.forfeitBtn && this.state) {
      this.forfeitBtn.disabled = this.state.ended || (this.mode === 'online' && this.online.status !== 'connected');
    }
  }

  _enterBattleScreen() {
    this.screen = 'battle';
    if (this.lobbyEl) this.lobbyEl.hidden = true;
    if (this.battleScreenEl) this.battleScreenEl.hidden = false;
    if (!this.stage) {
      this._initStage();
    }
  }

  _showLobby() {
    this._unsubState?.();
    this._unsubState = null;
    this.turnQueue?.clear();
    this.transport?.destroy();
    this.transport = null;
    this.tooltip.hide();
    this.music?.stop();
    this.stage?.destroy();
    this.stage = null;

    this.state = null;
    this.mode = 'bot';
    this.waitingChoice = false;
    this.busy = false;
    this.teraArmed = false;
    this.online = this._emptyOnlineState();
    this._closeOnlineModal();
    this._closeSettings();

    if (!this._pendingJoinCode && location.hash.startsWith('#/combate/')) {
      history.replaceState(null, '', '#/combate');
    }

    this.screen = 'lobby';
    if (this.battleScreenEl) this.battleScreenEl.hidden = true;
    if (this.lobbyEl) this.lobbyEl.hidden = false;
    this._syncToolbarUi();
    this._renderLobby();
  }

  _renderLobby() {
    if (!this.lobbyEl) return;
    const safeName = esc(this.trainerName);
    const prefill = esc(this._pendingJoinCode || '');
    const inviteHtml = this._pendingJoinCode
      ? `<div class="bt-lobby-invite">Invitación detectada: sala <b>${prefill}</b></div>`
      : '';
    const errHtml = this._lobbyError
      ? `<div class="bt-online-err" role="alert">${esc(this._lobbyError)}</div>`
      : '';

    this.lobbyEl.innerHTML = `
      <div class="bt-lobby-inner">
        <div class="bt-lobby-hero">
          <div class="bt-lobby-hero-tx">
            <span class="eyb">Arena de Combate · Gen 9</span>
            <h1>Elige modo de combate</h1>
            <p class="mu">Combates individuales 6 contra 6 con reglas reales de @pkmn/sim, estadio 3D o 2D, música de todas las generaciones y niebla de guerra.</p>
          </div>
          <button type="button" class="btn bt-btn-ghost bt-gear-btn" id="bt-lobby-settings" aria-haspopup="dialog">${GEAR_SVG}<span>Ajustes</span></button>
        </div>

        <div class="bt-lobby-grid">
          <article class="bt-lobby-card cr">
            <span class="bt-badge">Individuales 6v6 · Aleatorio</span>
            <h2>Combate contra Bot</h2>
            <p class="mu">Empieza al instante una partida rápida contra el bot local de MiniDex con equipos aleatorios equilibrados.</p>
            <div class="bt-lobby-pills">
              <span>Equipos aleatorios</span>
              <span>Estadio 3D / 2D</span>
              <span>Registro y fichas</span>
            </div>
            <div class="bt-lobby-card-foot">
              <button type="button" class="btn on bt-lobby-cta" id="bt-lobby-bot">Jugar contra Bot</button>
            </div>
          </article>

          <article class="bt-lobby-card cr online">
            <span class="bt-badge online">PeerJS WebRTC · Sala privada</span>
            <h2>Combate Online</h2>
            <p class="mu">Juega contra un amigo creando una sala privada con código o uniéndote con el enlace que te compartan.</p>
            ${inviteHtml}
            ${errHtml}
            <div class="bt-set-sec">
              <label class="eyb" for="bt-lobby-name">Tu nombre de entrenador</label>
              <input type="text" class="bt-online-input" id="bt-lobby-name" maxlength="20" value="${safeName}" placeholder="Jugador" autocomplete="nickname">
            </div>
            <button type="button" class="btn on bt-lobby-cta" id="bt-lobby-create">Crear sala privada</button>
            <div class="bt-lobby-or"><span>o únete con código</span></div>
            <form id="bt-lobby-join-form" class="bt-lobby-join">
              <input type="text" class="bt-online-input bt-code-input" id="bt-lobby-code" value="${prefill}" placeholder="Ej: K7M9P2" autocomplete="off" spellcheck="false">
              <button type="submit" class="btn" id="bt-lobby-join">Unirse</button>
            </form>
          </article>
        </div>
      </div>
    `;

    const nameInput = this.lobbyEl.querySelector('#bt-lobby-name');
    const codeInput = this.lobbyEl.querySelector('#bt-lobby-code');

    this.lobbyEl.querySelector('#bt-lobby-settings')?.addEventListener('click', () => this._openSettings());

    this.lobbyEl.querySelector('#bt-lobby-bot')?.addEventListener('click', () => {
      this._lobbyError = '';
      this._pendingJoinCode = '';
      this._enterBattleScreen();
      this.startNewBattle();
    });

    nameInput?.addEventListener('input', () => {
      this.trainerName = sanitizeTrainerName(nameInput.value, 'Jugador');
    });

    this.lobbyEl.querySelector('#bt-lobby-create')?.addEventListener('click', () => {
      const name = sanitizeTrainerName(nameInput?.value, 'Anfitrión');
      this.trainerName = name;
      saveTrainerName(name);
      this._lobbyError = '';
      this._pendingJoinCode = '';
      this._createOnlineRoom(name);
    });

    this.lobbyEl.querySelector('#bt-lobby-join-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = sanitizeTrainerName(nameInput?.value, 'Invitado');
      const code = normalizeRoomInput(codeInput?.value || '');
      if (!code) {
        this._lobbyError = 'Introduce un código válido de 4 a 12 caracteres (o pega el enlace de sala).';
        this._renderLobby();
        return;
      }
      this.trainerName = name;
      saveTrainerName(name);
      this._lobbyError = '';
      this._pendingJoinCode = '';
      this._joinOnlineRoom(code, name);
    });

    if (this._pendingJoinCode) {
      nameInput?.focus();
    }
  }

  _openOnlineModal() {
    if (!this.onlineModal) return;
    this.tooltip.hide();
    this._renderOnlineModal();
    this.onlineModal.hidden = false;
  }

  _closeOnlineModal() {
    if (!this.onlineModal) return;
    this.onlineModal.hidden = true;
  }

  _setCopyFeedback(msg) {
    this._copyFeedback = msg;
    if (this._copyTimer) clearTimeout(this._copyTimer);
    this._copyTimer = setTimeout(() => {
      this._copyFeedback = '';
      if (!this._destroyed && this.onlineModal && !this.onlineModal.hidden) this._renderOnlineModal();
    }, 2000);
    if (this.onlineModal && !this.onlineModal.hidden) this._renderOnlineModal();
  }

  async _copyText(text, label) {
    try {
      await navigator.clipboard.writeText(text);
      this._setCopyFeedback(`${label} copiado`);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
        this._setCopyFeedback(`${label} copiado`);
      } catch {
        this._setCopyFeedback('No se pudo copiar automáticamente');
      }
      ta.remove();
    }
  }

  _renderOnlineModal() {
    if (!this.onlineBody) return;
    const o = this.online;
    const safeName = esc(this.trainerName);
    const errBox = o.error ? `<div class="bt-online-err" role="alert">${esc(o.error)}</div>` : '';
    const inviteUrl = o.roomCode
      ? `${location.origin}${location.pathname}#/combate/${o.roomCode}`
      : '';

    if (o.status === 'creating' || o.status === 'waiting') {
      this.onlineBody.innerHTML = `
        <div class="bt-online-status-card">
          <div class="bt-online-st-hd">
            <span class="bt-online-dot wait"></span>
            <b>${o.status === 'creating' ? 'Creando sala privada…' : 'Esperando a tu rival'}</b>
          </div>
          <p class="mu">Comparte este código o el enlace de invitación para que tu amigo entre directamente.</p>
          <div class="bt-code-box">
            <code class="bt-room-code">${esc(o.roomCode || '…')}</code>
            <div class="bt-code-actions">
              <button type="button" class="btn" id="bt-copy-code">Copiar código</button>
              <button type="button" class="btn bt-btn-ghost" id="bt-copy-link">Copiar enlace</button>
            </div>
          </div>
          ${this._copyFeedback ? `<div class="bt-copy-ok">${esc(this._copyFeedback)}</div>` : ''}
          <div class="bt-online-wait"><span class="bt-dot"></span>${o.status === 'creating' ? 'Conectando con PeerJS…' : 'Cuando se una tu amigo empezará el combate automáticamente.'}</div>
          <div class="bt-online-foot">
            <button type="button" class="btn bt-btn-ghost" id="bt-online-cancel">Cancelar sala</button>
          </div>
        </div>
      `;
      this.onlineBody.querySelector('#bt-copy-code')?.addEventListener('click', () => this._copyText(o.roomCode, 'Código'));
      this.onlineBody.querySelector('#bt-copy-link')?.addEventListener('click', () => this._copyText(inviteUrl, 'Enlace'));
      this.onlineBody.querySelector('#bt-online-cancel')?.addEventListener('click', () => this._leaveOnlineRoom({ startBot: false }));
      return;
    }

    if (o.status === 'connecting') {
      this.onlineBody.innerHTML = `
        <div class="bt-online-status-card">
          <div class="bt-online-st-hd">
            <span class="bt-online-dot wait"></span>
            <b>Conectando con la sala ${esc(o.roomCode)}…</b>
          </div>
          <p class="mu">${esc(o.statusMessage || 'Estableciendo conexión directa WebRTC (PeerJS) con el anfitrión.')}</p>
          <div class="bt-online-wait"><span class="bt-dot"></span>Por favor espera unos segundos…</div>
          <div class="bt-online-foot">
            <button type="button" class="btn bt-btn-ghost" id="bt-online-cancel">Cancelar</button>
          </div>
        </div>
      `;
      this.onlineBody.querySelector('#bt-online-cancel')?.addEventListener('click', () => this._leaveOnlineRoom({ startBot: false }));
      return;
    }

    if (o.status === 'connected') {
      const roleLabel = o.role === 'host' ? 'Anfitrión (p1)' : 'Invitado (p2)';
      const foeName = this._foeDisplayName();
      this.onlineBody.innerHTML = `
        <div class="bt-online-status-card">
          <div class="bt-online-st-hd">
            <span class="bt-online-dot on"></span>
            <b>Conectado · Sala ${esc(o.roomCode)}</b>
          </div>
          <div class="bt-online-meta">
            <div><span class="mu">Tu rol</span><b>${esc(roleLabel)}</b></div>
            <div><span class="mu">Rival</span><b>${esc(foeName)}</b></div>
            <div><span class="mu">Conexión</span><b>WebRTC P2P</b></div>
          </div>
          <p class="mu bt-music-note">El anfitrión ejecuta el simulador @pkmn/sim y envía a cada jugador únicamente su propia vista con niebla de guerra.</p>
          <div class="bt-code-actions">
            <button type="button" class="btn bt-btn-ghost" id="bt-copy-code">Copiar código</button>
            <button type="button" class="btn bt-btn-ghost" id="bt-online-leave">Salir de la sala</button>
          </div>
          ${this._copyFeedback ? `<div class="bt-copy-ok">${esc(this._copyFeedback)}</div>` : ''}
        </div>
      `;
      this.onlineBody.querySelector('#bt-copy-code')?.addEventListener('click', () => this._copyText(o.roomCode, 'Código'));
      this.onlineBody.querySelector('#bt-online-leave')?.addEventListener('click', () => this._leaveOnlineRoom({ startBot: false }));
      return;
    }

    if (o.status === 'disconnected') {
      this.onlineBody.innerHTML = `
        <div class="bt-online-status-card">
          <div class="bt-online-st-hd">
            <span class="bt-online-dot off"></span>
            <b>Conexión perdida</b>
          </div>
          <p class="mu">${esc(o.disconnectReason || 'El otro jugador se desconectó de la sala.')}</p>
          <div class="bt-code-actions">
            <button type="button" class="btn on" id="bt-online-newroom">Crear nueva sala</button>
            <button type="button" class="btn bt-btn-ghost" id="bt-online-retry-ui">Unirse a otra</button>
            <button type="button" class="btn bt-btn-ghost" id="bt-online-to-bot">Volver vs Bot</button>
          </div>
        </div>
      `;
      this.onlineBody.querySelector('#bt-online-newroom')?.addEventListener('click', () => this._createOnlineRoom(this.trainerName));
      this.onlineBody.querySelector('#bt-online-retry-ui')?.addEventListener('click', () => {
        this.online = this._emptyOnlineState();
        this._syncToolbarUi();
        this._renderOnlineModal();
      });
      this.onlineBody.querySelector('#bt-online-to-bot')?.addEventListener('click', () => this._leaveOnlineRoom({ startBot: true }));
      return;
    }

    const prefill = esc(this._pendingJoinCode || '');
    this.onlineBody.innerHTML = `
      ${errBox}
      <div class="bt-set-sec">
        <label class="eyb" for="bt-trainer-name">Tu nombre de entrenador</label>
        <input type="text" class="bt-online-input" id="bt-trainer-name" maxlength="20" value="${safeName}" placeholder="Jugador" autocomplete="nickname">
      </div>
      <div class="bt-online-grid">
        <div class="bt-online-card">
          <b>Crear sala privada</b>
          <p class="mu">Genera un código único de 6 caracteres. Tú ejecutas el simulador y compartes el código con tu amigo.</p>
          <button type="button" class="btn on" id="bt-create-room">Crear sala</button>
        </div>
        <div class="bt-online-card">
          <b>Unirse con código</b>
          <p class="mu">Escribe el código de la sala o pega el enlace de invitación completo.</p>
          <form id="bt-join-form" class="bt-join-form">
            <input type="text" class="bt-online-input bt-code-input" id="bt-join-code" value="${prefill}" placeholder="Ej: K7M9P2" autocomplete="off" spellcheck="false">
            <button type="submit" class="btn" id="bt-join-room">Unirse a sala</button>
          </form>
        </div>
      </div>
      <p class="bt-music-note mu">Conexión directa entre navegadores mediante PeerJS (WebRTC). Si alguno usa una red muy restrictiva, puede que la conexión directa no logre establecerse.</p>
    `;

    const nameInput = this.onlineBody.querySelector('#bt-trainer-name');
    const codeInput = this.onlineBody.querySelector('#bt-join-code');

    nameInput?.addEventListener('input', () => {
      this.trainerName = sanitizeTrainerName(nameInput.value, 'Jugador');
    });

    this.onlineBody.querySelector('#bt-create-room')?.addEventListener('click', () => {
      const name = sanitizeTrainerName(nameInput?.value, 'Anfitrión');
      this.trainerName = name;
      saveTrainerName(name);
      this._pendingJoinCode = '';
      this._createOnlineRoom(name);
    });

    this.onlineBody.querySelector('#bt-join-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const name = sanitizeTrainerName(nameInput?.value, 'Invitado');
      const code = normalizeRoomInput(codeInput?.value || '');
      if (!code) {
        this.online.error = 'Introduce un código válido de 4 a 12 caracteres (o pega el enlace de sala).';
        this._renderOnlineModal();
        return;
      }
      this.trainerName = name;
      saveTrainerName(name);
      this._pendingJoinCode = '';
      this._joinOnlineRoom(code, name);
    });

    if (this._pendingJoinCode) {
      nameInput?.focus();
    }
  }

  _resetOnlineMatchState(side, hostName, guestName) {
    this._unsubState?.();
    this.turnQueue?.clear();
    this.tooltip.hide();

    if (this.settings.scenario === 'random') {
      this.activeScenarioId = pickRandomScenario(this.activeScenarioId);
      this.stage?.setScenario?.(this.activeScenarioId);
    }

    const desiredMusic = this.settings.music || 'random';
    if (desiredMusic === 'random' || !this.music.hasSource(desiredMusic)) {
      this.music.playTrack('random');
    } else {
      this.music.playTrack(desiredMusic);
    }
    this._syncAudioUi();

    this.teraArmed = false;
    this.busy = false;
    this.waitingChoice = false;
    this.online.rematch = 'idle';
    this.online.opponentReady = false;
    this.online.hostName = hostName;
    this.online.guestName = guestName;
    this._lastSeenEventCount = 0;
    this._lastCalloutEventCount = 0;
    this.stage?.clearCallouts?.();

    this.state = new BattleState(side);
    this.state.sides.p1.name = hostName;
    this.state.sides.p2.name = guestName;
    this._unsubState = this.state.subscribe(() => {
      if (this._destroyed) return;
      const totalEvents = this._countEvents();
      this._lastSeenEventCount = totalEvents;
      this.busy = this.turnQueue.isPlaying();
      this._renderAll();
      const anims = this.state.consumeAnimEvents();
      if (anims.length) {
        this.stage?.triggerAnimations(anims, this.state.mySide);
        this._playAnimAudio(anims);
      }
    });

    this._syncToolbarUi();
    this._renderAll();
  }

  _createOnlineRoom(name) {
    this._unsubState?.();
    this.turnQueue?.clear();
    this.transport?.destroy();
    this.tooltip.hide();

    this.mode = 'online';
    this.waitingChoice = false;
    this.online = {
      ...this._emptyOnlineState(),
      role: 'host',
      status: 'creating',
      hostName: name,
    };
    this._syncToolbarUi();
    this._openOnlineModal();

    const transport = new OnlineHostTransport({
      formatId: 'gen9randombattle',
      playerName: name,
      onStatus: ({ status, roomCode, message }) => {
        if (this._destroyed || this.transport !== transport) return;
        this.online.status = status;
        this.online.statusMessage = message || '';
        if (roomCode) this.online.roomCode = roomCode;
        if (status === 'error' && message) this.online.error = message;
        this._syncToolbarUi();
        if (!this.onlineModal.hidden) this._renderOnlineModal();
      },
      onReady: ({ side, hostName, guestName, roomCode }) => {
        if (this._destroyed || this.transport !== transport) return;
        this.online.status = 'connected';
        this.online.roomCode = roomCode;
        this.online.error = '';
        this._closeOnlineModal();
        this._enterBattleScreen();
        this._resetOnlineMatchState(side, hostName, guestName);
        this.stage?.pushCallout?.(`¡Conectado con ${guestName}!`, 'ev-tera');
      },
      onChunk: (chunk) => {
        if (!this._destroyed && this.transport === transport) this.turnQueue.enqueue(chunk);
      },
      onOpponentReady: () => {
        if (this._destroyed || this.transport !== transport || !this.state || this.state.ended) return;
        this.online.opponentReady = true;
        this._renderDock();
      },
      onRematchRequest: () => {
        if (this._destroyed || this.transport !== transport) return;
        this.online.rematch = 'rival-requested';
        this._renderDock();
      },
      onRematchStart: ({ hostName, guestName }) => {
        if (this._destroyed || this.transport !== transport) return;
        this._resetOnlineMatchState('p1', hostName, guestName);
        this.stage?.pushCallout?.('¡Comienza la revancha!', 'ev-tera');
      },
      onDisconnect: (reason) => {
        if (this._destroyed || this.transport !== transport) return;
        this._handleOnlineDisconnect(reason);
      },
      onError: (err) => {
        if (this._destroyed || this.transport !== transport) return;
        this.online.status = 'error';
        this.online.error = err?.message || 'Error al crear la sala online.';
        this.mode = 'bot';
        this.transport?.destroy();
        this.transport = null;
        this._syncToolbarUi();
        this._openOnlineModal();
      },
    });
    this.transport = transport;
    void transport.start();
  }

  _joinOnlineRoom(code, name) {
    this._unsubState?.();
    this.turnQueue?.clear();
    this.transport?.destroy();
    this.tooltip.hide();

    this.mode = 'online';
    this.waitingChoice = false;
    this.online = {
      ...this._emptyOnlineState(),
      role: 'guest',
      roomCode: code,
      status: 'connecting',
      guestName: name,
    };
    this._syncToolbarUi();
    this._openOnlineModal();

    const transport = new OnlineGuestTransport({
      roomCode: code,
      playerName: name,
      onStatus: ({ status, roomCode, message }) => {
        if (this._destroyed || this.transport !== transport) return;
        this.online.status = status;
        this.online.statusMessage = message || '';
        if (roomCode) this.online.roomCode = roomCode;
        if (status === 'error' && message) this.online.error = message;
        this._syncToolbarUi();
        if (!this.onlineModal.hidden) this._renderOnlineModal();
      },
      onReady: ({ side, hostName, guestName, roomCode }) => {
        if (this._destroyed || this.transport !== transport) return;
        this.online.status = 'connected';
        this.online.roomCode = roomCode;
        this.online.error = '';
        this._closeOnlineModal();
        this._enterBattleScreen();
        this._resetOnlineMatchState(side, hostName, guestName);
        this.stage?.pushCallout?.(`¡Conectado con ${hostName}!`, 'ev-tera');
      },
      onChunk: (chunk) => {
        if (!this._destroyed && this.transport === transport) this.turnQueue.enqueue(chunk);
      },
      onOpponentReady: () => {
        if (this._destroyed || this.transport !== transport || !this.state || this.state.ended) return;
        this.online.opponentReady = true;
        this._renderDock();
      },
      onRematchRequest: () => {
        if (this._destroyed || this.transport !== transport) return;
        this.online.rematch = 'rival-requested';
        this._renderDock();
      },
      onRematchStart: ({ hostName, guestName }) => {
        if (this._destroyed || this.transport !== transport) return;
        this._resetOnlineMatchState('p2', hostName, guestName);
        this.stage?.pushCallout?.('¡Comienza la revancha!', 'ev-tera');
      },
      onDisconnect: (reason) => {
        if (this._destroyed || this.transport !== transport) return;
        this._handleOnlineDisconnect(reason);
      },
      onError: (err) => {
        if (this._destroyed || this.transport !== transport) return;
        this.online.status = 'error';
        this.online.error = err?.message || 'No se pudo conectar a la sala.';
        this.mode = 'bot';
        this.transport?.destroy();
        this.transport = null;
        this._syncToolbarUi();
        this._openOnlineModal();
      },
    });
    this.transport = transport;
    void transport.start();
  }

  _handleOnlineDisconnect(reason) {
    this.waitingChoice = false;
    this.busy = false;
    this.online.status = 'disconnected';
    this.online.disconnectReason = reason || 'El otro jugador se desconectó.';
    this.online.opponentReady = false;
    this.turnQueue?.clear();
    if (this.state) {
      this.state._pushEvent({ type: 'error', text: this.online.disconnectReason });
    }
    this.stage?.pushCallout?.(this.online.disconnectReason, 'ev-faint');
    this._syncToolbarUi();
    this._renderAll();
    if (this.onlineModal && !this.onlineModal.hidden) this._renderOnlineModal();
  }

  _leaveOnlineRoom({ startBot = false } = {}) {
    this.transport?.destroy();
    this.transport = null;
    this.mode = 'bot';
    this.waitingChoice = false;
    this.online = this._emptyOnlineState();
    this._closeOnlineModal();
    if (location.hash.startsWith('#/combate/')) {
      history.replaceState(null, '', '#/combate');
    }
    this._syncToolbarUi();
    if (startBot) {
      this._enterBattleScreen();
      this.startNewBattle();
    } else {
      this._showLobby();
    }
  }

  startNewBattle({ keepOnlineState = false } = {}) {
    this._unsubState?.();
    this.turnQueue?.clear();
    this.transport?.destroy();
    this.tooltip.hide();

    this.mode = 'bot';
    this.waitingChoice = false;
    if (!keepOnlineState) {
      this.online = this._emptyOnlineState();
    }
    this._syncToolbarUi();

    if (this.settings.scenario === 'random') {
      this.activeScenarioId = pickRandomScenario(this.activeScenarioId);
      this.stage?.setScenario?.(this.activeScenarioId);
    }

    const desiredMusic = this.settings.music || 'random';
    if (desiredMusic === 'random' || !this.music.hasSource(desiredMusic)) {
      this.music.playTrack('random');
    } else {
      this.music.playTrack(desiredMusic);
    }
    void this.music.ready.then(() => {
      if (this._destroyed) return;
      if (desiredMusic !== 'random' && this.music.hasSource(desiredMusic) && this.music.activeTrackId !== desiredMusic) {
        this.music.playTrack(desiredMusic);
      }
      if (this.settingsModal && !this.settingsModal.hidden) this._renderSettings();
    });
    this._syncAudioUi();

    this.teraArmed = false;
    this.busy = false;
    this._lastSeenEventCount = 0;
    this._lastCalloutEventCount = 0;
    this.stage?.clearCallouts?.();
    this.state = new BattleState('p1');
    this._unsubState = this.state.subscribe(() => {
      if (this._destroyed) return;
      const totalEvents = this._countEvents();
      this._lastSeenEventCount = totalEvents;
      this.busy = this.turnQueue.isPlaying();
      this._renderAll();
      const anims = this.state.consumeAnimEvents();
      if (anims.length) {
        this.stage?.triggerAnimations(anims, this.state.mySide);
        this._playAnimAudio(anims);
      }
    });

    this.transport = new LocalBotTransport({
      formatId: 'gen9randombattle',
      playerName: 'Tú',
      botName: 'Bot MiniDex',
      onChunk: (chunk) => {
        if (!this._destroyed) this.turnQueue.enqueue(chunk);
      },
      onError: (err) => {
        console.error('Error en el simulador:', err);
        if (!this._destroyed) {
          this.turnQueue.clear();
          this.busy = false;
          this.state.error = err?.message || 'Error del simulador.';
          this._renderAll();
        }
      },
    });

    this._renderAll();
    this.transport.start();
  }

  _handleDockClick(e) {
    if (!this.state || this.state.ended || this.busy || this.waitingChoice) return;
    if (this.mode === 'online' && this.online.status !== 'connected') return;

    const teraBtn = e.target.closest('#bt-tera-btn');
    if (teraBtn && !teraBtn.disabled) {
      this.teraArmed = !this.teraArmed;
      this._renderDock();
      return;
    }

    const mvBtn = e.target.closest('button[data-move-slot]');
    if (mvBtn && !mvBtn.disabled) {
      const slot = mvBtn.dataset.moveSlot;
      const choice = `move ${slot}${this.teraArmed ? ' terastallize' : ''}`;
      this.teraArmed = false;
      this.busy = true;
      if (this.mode === 'online') this.waitingChoice = true;
      this.tooltip.hide();
      this._renderDock();
      this.transport?.sendChoice(choice);
      return;
    }

    const swBtn = e.target.closest('button[data-switch-slot]');
    if (swBtn && !swBtn.disabled) {
      const slot = swBtn.dataset.switchSlot;
      this.teraArmed = false;
      this.busy = true;
      if (this.mode === 'online') this.waitingChoice = true;
      this.tooltip.hide();
      this._renderDock();
      this.transport?.sendChoice(`switch ${slot}`);
    }
  }

  _renderAll() {
    if (!this.state) return;
    this.forfeitBtn.disabled = this.state.ended || (this.mode === 'online' && this.online.status !== 'connected');
    this.stage?.render(this.state);
    this._renderDock();
    this._renderLog();
  }

  _renderActiveInfoStrip() {
    const selfAct = this.state.getMyActive(0);
    const foeAct = this.state.getFoeActive(0);
    const chips = [];

    if (selfAct) {
      if (selfAct.ability) {
        chips.push(
          `<span class="bt-info-chip self" data-tip-kind="ability" data-tip-id="${esc(selfAct.abilityId)}">` +
          `<small>Tu habilidad</small><b>${esc(this.dex.abilityName(selfAct.ability))}</b></span>`
        );
      }
      if (selfAct.item) {
        chips.push(
          `<span class="bt-info-chip self" data-tip-kind="item" data-tip-id="${esc(selfAct.itemId)}">` +
          `<small>Tu objeto</small><b>${esc(this.dex.itemName(selfAct.item))}</b></span>`
        );
      }
    }

    if (foeAct) {
      chips.push(
        foeAct.ability
          ? `<span class="bt-info-chip foe" data-tip-kind="ability" data-tip-id="${esc(foeAct.abilityId)}">` +
            `<small>Hab. rival</small><b>${esc(this.dex.abilityName(foeAct.ability))}</b></span>`
          : `<span class="bt-info-chip foe dim" data-tip-kind="pokemon" data-tip-side="${foeAct.side}" data-tip-species="${esc(foeAct.species)}">` +
            `<small>Hab. rival</small><b>Sin revelar</b></span>`
      );
      chips.push(
        foeAct.item
          ? `<span class="bt-info-chip foe" data-tip-kind="item" data-tip-id="${esc(foeAct.itemId)}">` +
            `<small>Obj. rival</small><b>${esc(this.dex.itemName(foeAct.item))}</b></span>`
          : foeAct.itemConsumed && foeAct.lastItemAction
            ? `<span class="bt-info-chip foe dim" data-tip-kind="item" data-tip-id="${esc(foeAct.lastItemAction.toLowerCase().replace(/[^a-z0-9]/g, ''))}">` +
              `<small>Obj. rival</small><b>Usó ${esc(this.dex.itemName(foeAct.lastItemAction))}</b></span>`
            : `<span class="bt-info-chip foe dim" data-tip-kind="pokemon" data-tip-side="${foeAct.side}" data-tip-species="${esc(foeAct.species)}">` +
              `<small>Obj. rival</small><b>Sin revelar</b></span>`
      );
    }

    return chips.length ? `<div class="bt-info-strip">${chips.join('')}</div>` : '';
  }

  _renderDock() {
    const s = this.state;
    const req = s.request;
    const infoStrip = this._renderActiveInfoStrip();

    if (this.mode === 'online' && this.online.status === 'disconnected' && !s.ended) {
      this.dockEl.innerHTML = `
        ${infoStrip}
        <div class="bt-end-card lose">
          <div>
            <h2>Conexión perdida</h2>
            <p class="mu">${esc(this.online.disconnectReason || 'El otro jugador se desconectó de la sala.')}</p>
          </div>
          <div class="bt-end-actions">
            <button type="button" class="btn on" id="bt-disc-lobby">Volver a modos</button>
            <button type="button" class="btn bt-btn-ghost" id="bt-disc-bot">Jugar vs Bot</button>
          </div>
        </div>
      `;
      this.dockEl.querySelector('#bt-disc-lobby')?.addEventListener('click', () => this._showLobby());
      this.dockEl.querySelector('#bt-disc-bot')?.addEventListener('click', () => this._leaveOnlineRoom({ startBot: true }));
      return;
    }

    if (s.ended) {
      const isWin = s.winnerSide === s.mySide;
      const isTie = s.winnerSide == null;
      const foeName = this._foeDisplayName();
      if (this.mode === 'online') {
        const disconnected = this.online.status !== 'connected';
        const rematchLabel = this.online.rematch === 'requested'
          ? 'Esperando revancha…'
          : this.online.rematch === 'rival-requested'
            ? 'Aceptar revancha'
            : 'Pedir revancha';
        const rematchDisabled = disconnected || this.online.rematch === 'requested';
        const rivalNote = disconnected
          ? ` ${this.online.disconnectReason || 'El rival se desconectó.'}`
          : this.online.rematch === 'rival-requested'
            ? ` ${foeName} quiere la revancha.`
            : '';
        this.dockEl.innerHTML = `
          ${infoStrip}
          <div class="bt-end-card ${isTie ? 'tie' : isWin ? 'win' : 'lose'}">
            <div>
              <h2>${isTie ? '¡Empate!' : isWin ? '¡Victoria!' : 'Derrota'}</h2>
              <p class="mu">${isTie ? 'El combate ha terminado en empate.' : isWin ? `Has derrotado a ${esc(foeName)}.` : `${esc(s.winner || foeName)} se ha llevado el combate.`}${esc(rivalNote)}</p>
            </div>
            <div class="bt-end-actions">
              <button type="button" class="btn on" id="bt-rematch-btn" ${rematchDisabled ? 'disabled' : ''}>${rematchLabel}</button>
              <button type="button" class="btn bt-btn-ghost" id="bt-leave-online">Salir de la sala</button>
            </div>
          </div>
        `;
        this.dockEl.querySelector('#bt-rematch-btn')?.addEventListener('click', () => {
          if (rematchDisabled) return;
          this.online.rematch = 'requested';
          this._renderDock();
          this.transport?.requestRematch();
        });
        this.dockEl.querySelector('#bt-leave-online')?.addEventListener('click', () => this._leaveOnlineRoom({ startBot: false }));
        return;
      }
      this.dockEl.innerHTML = `
        ${infoStrip}
        <div class="bt-end-card ${isTie ? 'tie' : isWin ? 'win' : 'lose'}">
          <div>
            <h2>${isTie ? '¡Empate!' : isWin ? '¡Victoria!' : 'Derrota'}</h2>
            <p class="mu">${isTie ? 'El combate ha terminado en empate.' : isWin ? 'Has derrotado al Bot MiniDex.' : `${esc(s.winner)} se ha llevado el combate.`} Puedes repasar el registro de turnos a la derecha.</p>
          </div>
          <button type="button" class="btn on" id="bt-play-again">Jugar otro combate</button>
        </div>
      `;
      this.dockEl.querySelector('#bt-play-again')?.addEventListener('click', () => this.startNewBattle());
      return;
    }

    if (!req || s.waiting || this.busy || this.waitingChoice) {
      if (s.error) {
        this.dockEl.innerHTML = `
          ${infoStrip}
          <div class="bt-end-card lose">
            <div>
              <h2>Error en el simulador</h2>
              <p class="mu">${esc(s.error)}</p>
            </div>
            <button type="button" class="btn on" id="bt-play-again">${this.mode === 'online' ? 'Salir de la sala' : 'Reintentar'}</button>
          </div>
        `;
        this.dockEl.querySelector('#bt-play-again')?.addEventListener('click', () => {
          if (this.mode === 'online') this._leaveOnlineRoom({ startBot: false });
          else this.startNewBattle();
        });
        return;
      }
      const waitMsg = this.mode === 'online' && !this.turnQueue.isPlaying()
        ? (req ? `Esperando la jugada de ${esc(this._foeDisplayName())}…` : 'Preparando equipos online…')
        : 'Resolviendo turno…';
      this.dockEl.innerHTML = `
        ${infoStrip}
        <div class="bt-wait"><span class="bt-dot"></span>${waitMsg}</div>
      `;
      return;
    }

    const forceSwitch = Boolean(req.forceSwitch?.[0]);
    const activeReq = req.active?.[0] || null;
    const trapped = Boolean(activeReq?.trapped || activeReq?.maybeTrapped);
    const foeAct = s.getFoeActive(0);
    const foeTypes = foeAct ? s.getEffectiveTypes(foeAct) : [];
    const myPokeList = s.getMySide().pokemon;

    // 2x2 Move grid
    let movesHtml = '';
    if (!forceSwitch && activeReq?.moves?.length) {
      const moveBtns = activeReq.moves.map((m, idx) => {
        const mv = Dex.moves.get(m.id || m.move);
        const [tName, tColor] = this.dex.typeInfo(mv.type);
        const esName = this.dex.moveName(mv.id || m.move);
        const disabled = Boolean(m.disabled) || m.pp === 0;
        let effBadge = '';
        if (foeTypes.length && mv.category !== 'Status' && mv.basePower > 0) {
          const mult = this.dex.effectiveness(mv.type, foeTypes);
          if (mult === 0) effBadge = '<span class="bt-eff eff-0">×0</span>';
          else if (mult >= 4) effBadge = '<span class="bt-eff eff-4">×4</span>';
          else if (mult >= 2) effBadge = '<span class="bt-eff eff-2">×2</span>';
          else if (mult <= 0.25) effBadge = '<span class="bt-eff eff-q">×¼</span>';
          else if (mult <= 0.5) effBadge = '<span class="bt-eff eff-h">×½</span>';
        }
        return `
          <button type="button"
                  class="bt-mv-btn"
                  data-move-slot="${idx + 1}"
                  data-tip-kind="move"
                  data-tip-id="${esc(mv.id)}"
                  style="--tc:${tColor}"
                  ${disabled ? 'disabled' : ''}>
            <div class="bt-mv-top">
              <b>${esc(esName)}</b>
              ${effBadge}
            </div>
            <div class="bt-mv-meta">
              <span class="bt-mv-tp"><i style="background:${tColor}"></i>${esc(tName)}</span>
              <span class="bt-mv-cat">${this.bridge?.ic?.(mv.category.toLowerCase(), 12) || ''} ${esc(CAT_ES[mv.category] || mv.category)}</span>
              <span class="bt-mv-pw">${mv.basePower ? `Pot. ${mv.basePower}` : '—'}</span>
              <span class="bt-mv-pp">${m.pp}/${m.maxpp} PP</span>
            </div>
          </button>
        `;
      }).join('');

      const teraType = activeReq.canTerastallize;
      const teraBtn = teraType
        ? (() => {
            const [tn, tc] = this.dex.typeInfo(teraType);
            return `
              <button type="button"
                      id="bt-tera-btn"
                      class="bt-tera-btn${this.teraArmed ? ' on' : ''}"
                      style="--tc:${tc}">
                <span>✦ Teracristalizar</span>
                <b>${esc(tn)}</b>
              </button>
            `;
          })()
        : '';

      const rivalReadyBadge = this.mode === 'online' && this.online.opponentReady
        ? `<span class="bt-rival-ready">${esc(this._foeDisplayName())} ya eligió jugada</span>`
        : '';

      movesHtml = `
        <div class="bt-dock-sec">
          <div class="bt-dock-hd">
            <span class="eyb">Elige un movimiento ${rivalReadyBadge}</span>
            ${teraBtn}
          </div>
          <div class="bt-mv-grid-btn">${moveBtns}</div>
        </div>
      `;
    } else if (forceSwitch) {
      const rivalReadyBadge = this.mode === 'online' && this.online.opponentReady
        ? `<span class="bt-rival-ready">${esc(this._foeDisplayName())} ya eligió jugada</span>`
        : '';
      movesHtml = `
        <div class="bt-force-banner">
          <b>Debes cambiar de Pokémon ${rivalReadyBadge}</b>
          <span>Selecciona un compañero disponible para entrar al combate.</span>
        </div>
      `;
    }

    // 6-slot Switch team bar
    const switchBtns = myPokeList.map((p, idx) => {
      const esName = this.dex.speciesName(p.species);
      const urls = this.dex.spriteUrl(p.species, { side: 'front', shiny: p.shiny });
      const canSwitch = !p.active && !p.fainted && (forceSwitch || !trapped);
      const st = STATUS_ES[p.status];
      return `
        <button type="button"
                class="bt-sw-btn${p.active ? ' active' : ''}${p.fainted ? ' fnt' : ''}"
                data-switch-slot="${idx + 1}"
                data-tip-kind="pokemon"
                data-tip-side="${p.side}"
                data-tip-slot="${idx}"
                ${canSwitch ? '' : 'disabled'}>
          <img src="${esc(urls.fallback || urls.artFallback)}" alt="" loading="lazy">
          <div class="bt-sw-tx">
            <b>${esc(esName)}</b>
            <div class="bt-sw-hp">
              <div class="bt-hpb"><i style="width:${p.hpPercent}%;background:${hpColor(p.hpPercent)}"></i></div>
              <span>${p.fainted ? 'DEB' : `${Math.round(p.hpPercent)}%`}</span>
            </div>
          </div>
          ${st ? `<span class="bt-st sm" style="--stc:${st.color}">${esc(st.short)}</span>` : ''}
        </button>
      `;
    }).join('');

    this.dockEl.innerHTML = `
      ${infoStrip}
      ${movesHtml}
      <div class="bt-dock-sec">
        <div class="bt-dock-hd">
          <span class="eyb">Equipo${trapped && !forceSwitch ? ' · Atrapado' : ''}</span>
        </div>
        <div class="bt-sw-grid">${switchBtns}</div>
      </div>
    `;
  }

  _renderLog() {
    if (!this.state) return;
    const htmlParts = [];
    let eventCount = 0;

    for (const bucket of this.state.turns) {
      if (!bucket.events.length) continue;
      if (bucket.turn > 0) {
        htmlParts.push(`<div class="bt-turn-sep"><span>Turno ${bucket.turn}</span></div>`);
      } else {
        htmlParts.push('<div class="bt-turn-sep start"><span>Inicio del combate</span></div>');
      }
      for (const ev of bucket.events) {
        const formatted = formatEvent(ev, this.dex, this.state.mySide);
        if (!formatted) continue;
        eventCount += 1;
        htmlParts.push(`<div class="bt-log-line ${formatted.cls}">${formatted.html}</div>`);
      }
    }

    const wasNearBottom =
      this.logBody.scrollHeight - this.logBody.scrollTop - this.logBody.clientHeight < 90;

    this.logBody.innerHTML = htmlParts.length
      ? htmlParts.join('')
      : '<p class="mu bt-log-empty">Aquí aparecerá todo lo que ocurra en cada turno.</p>';

    if (this.logCntEl) this.logCntEl.textContent = String(this.state.turn || 0);

    if (wasNearBottom || eventCount < 6) {
      this.logBody.scrollTop = this.logBody.scrollHeight;
    }
  }

  _playAnimAudio(anims) {
    if (!this.sfx) return;
    const is3D = this.settings.renderer === '3d' && !this.webglFailed;
    const bigHit = anims.some((ev) => ev.kind === 'crit' || ev.kind === 'supereffective');
    for (const ev of anims) {
      if (ev.kind === 'switch') {
        if (is3D) this.sfx.playBallPop(320);
        this.sfx.playCry(ev.species, this.dex, is3D ? 380 : 60);
      } else if (ev.kind === 'damage') {
        this.sfx.playHit(bigHit ? 'super' : 'normal');
      } else if (ev.kind === 'heal') {
        this.sfx.playHeal();
      } else if (ev.kind === 'boost' || ev.kind === 'unboost') {
        this.sfx.playBoost(ev.kind === 'boost');
      } else if (ev.kind === 'tera') {
        this.sfx.playTera();
      } else if (ev.kind === 'faint') {
        this.sfx.playFaint();
      }
    }
  }

  destroy() {
    this._destroyed = true;
    this._unsubState?.();
    this._unsubDex?.();
    if (this._copyTimer) clearTimeout(this._copyTimer);
    if (this._onEscSettings) document.removeEventListener('keydown', this._onEscSettings);
    this.turnQueue?.clear();
    this.transport?.destroy();
    this.music?.destroy();
    this.sfx?.destroy();
    this.tooltip?.destroy();
    this.stage?.destroy();
    this.container.innerHTML = '';
  }
}
