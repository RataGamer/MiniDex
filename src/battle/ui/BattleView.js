import { Dex } from '@pkmn/sim';
import { BattleState } from '../engine/BattleState.js';
import { LocalBotTransport } from '../engine/LocalBotTransport.js';
import {
  CHAMPIONS_VGC_ID,
  CHAMPIONS_REG_MD_ID,
  REGULATION_GROUPS,
  getMegaTargetForSet,
  getRegulationMeta,
  isChampionsFormat,
  isChaosFormat,
} from '../engine/ChampionsFormat.js';
import {
  OnlineHostTransport,
  OnlineGuestTransport,
  clearOnlineSession,
  loadOnlineSession,
  normalizeRoomInput,
  sanitizeTrainerName,
} from '../engine/OnlineTransport.js';
import {
  CUSTOM_FORMATS,
  buildBotOpponentTeam,
  getFormatMeta,
  loadTeams,
  packSets,
  validateTeamForFormat,
} from '../teambuilder/TeamStorage.js';
import { TeamBuilderView } from '../teambuilder/TeamBuilderView.js';
import { bindSpriteFallbacks, resolveChainStart } from './spriteFallback.js';
import { esc, hpColor } from './utils.js';
import { TurnQueue } from '../engine/TurnQueue.js';
import { SpanishDex, CAT_ES, STATUS_ES, MOVE_TARGET_ES } from '../i18n/SpanishDex.js';
import { formatEvent } from './LogFormatter.js';
import { Stage2D } from './Stage2D.js';
import { SCENARIOS_2D, getScenario2DMeta, normalizeScenarioId, pickRandomScenario } from './backdrops2d.js';
import { MusicPlayer, MUSIC_TRACKS, MUSIC_GROUPS, getTrackMeta } from '../audio/MusicPlayer.js';
import { SfxPlayer } from '../audio/SfxPlayer.js';
import { TooltipCard } from './TooltipCard.js';

const SETTINGS_KEY = 'minidex_battle_settings_v3';
const TRAINER_NAME_KEY = 'minidex_trainer_name';
const BOT_AI_KEY = 'minidex_bot_ai_v1';
const BOT_AI_OPTIONS = [
  {
    id: 'random',
    icon: '🎲',
    name: 'Aleatorio',
    badge: 'Fácil',
    desc: 'Movimientos al azar sin cambiar de Pokémon',
  },
  {
    id: 'normal',
    icon: '⚔️',
    name: 'Normal',
    badge: 'Media',
    desc: 'Ataca con criterio y tabla de tipos · Niebla de guerra justa',
  },
  {
    id: 'smart',
    icon: '🧠',
    name: 'Táctica',
    badge: 'Recomendada',
    desc: 'Cambia de Pokémon, calcula daño y juega VGC · Niebla de guerra justa',
  },
];

function normalizeBotAi(val) {
  return val === 'random' || val === 'normal' || val === 'smart' ? val : 'smart';
}

function loadBotAi() {
  try {
    return normalizeBotAi(localStorage.getItem(BOT_AI_KEY));
  } catch {
    return 'smart';
  }
}

function saveBotAi(level) {
  try {
    localStorage.setItem(BOT_AI_KEY, normalizeBotAi(level));
  } catch {

  }
}

function botAiLabel(level) {
  if (level === 'random') return 'Bot Aleatorio';
  if (level === 'normal') return 'Bot Normal';
  return 'Bot Táctico';
}
const LEGACY_SETTINGS_KEYS = ['minidex_battle_settings_v2', 'minidex_battle_settings_v1'];
const DEFAULT_SETTINGS = {
  scenario: 'random',
  speed: 'normal',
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
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        scenario: normalizeScenarioId(parsed.scenario || DEFAULT_SETTINGS.scenario),
      };
    }
    for (const key of LEGACY_SETTINGS_KEYS) {
      const legacyRaw = localStorage.getItem(key);
      if (!legacyRaw) continue;
      const legacy = JSON.parse(legacyRaw);
      const migrated = {
        ...DEFAULT_SETTINGS,
        scenario: normalizeScenarioId(legacy.scenario ?? DEFAULT_SETTINGS.scenario),
        speed: legacy.speed ?? DEFAULT_SETTINGS.speed,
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

  }
}

function loadTrainerName() {
  try {
    const clean = sanitizeTrainerName(localStorage.getItem(TRAINER_NAME_KEY), '');
    return (clean === 'Jugador' || clean === 'Anfitrión' || clean === 'Invitado') ? '' : clean;
  } catch {
    return '';
  }
}

function saveTrainerName(name) {
  try {
    const clean = sanitizeTrainerName(name, '');
    if (!clean || clean === 'Jugador' || clean === 'Anfitrión' || clean === 'Invitado') {
      localStorage.removeItem(TRAINER_NAME_KEY);
    } else {
      localStorage.setItem(TRAINER_NAME_KEY, clean);
    }
  } catch {

  }
}

const RESERVED_BATTLE_ROUTES = new Set(['bot', 'online', 'equipos']);

function extractInviteCodeFromHash() {
  const m = /^#\/combate\/([a-z0-9-]{4,16})$/i.exec(location.hash || '');
  if (!m || RESERVED_BATTLE_ROUTES.has(m[1].toLowerCase())) return '';
  return normalizeRoomInput(m[1]);
}

function extractInitialActionFromHash() {
  const m = /^#\/combate\/(bot|online|equipos)$/i.exec(location.hash || '');
  return m ? m[1].toLowerCase() : '';
}

const TEAM_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/></svg>';
const GEAR_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
const GLOBE_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>';
const VOL_ON_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
const VOL_OFF_SVG = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';
const GYM_BADGE_SVG = '<svg class="bt-tr-gym-svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 2.5 19.5 6.2v5.8c0 4.8-3.2 8.2-7.5 9.6-4.3-1.4-7.5-4.8-7.5-9.6V6.2L12 2.5z"/><path d="m12 7.8 1.35 2.75 3.05.45-2.2 2.15.52 3.05L12 14.75 9.28 16.2l.52-3.05-2.2-2.15 3.05-.45L12 7.8z"/></svg>';
const SKULL_BADGE_SVG = '<svg class="bt-tr-gym-svg" viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a7.5 7.5 0 0 0-7.5 7.5c0 2.5 1.2 4.7 3.1 6v2.2c0 .7.6 1.3 1.3 1.3h6.2c.7 0 1.3-.6 1.3-1.3v-2.2c1.9-1.3 3.1-3.5 3.1-6A7.5 7.5 0 0 0 12 3z"/><circle cx="9.3" cy="11.2" r="1.35" fill="currentColor" stroke="none"/><circle cx="14.7" cy="11.2" r="1.35" fill="currentColor" stroke="none"/><path d="M10.5 16.5v3M13.5 16.5v3"/></svg>';

export class BattleView {
  constructor(container, bridge) {
    this.container = container;
    this.bridge = bridge || window.__MINIDEX__;
    this.dex = new SpanishDex(this.bridge);
    this.state = null;
    this.transport = null;
    this.stage = null;
    this.tooltip = new TooltipCard(() => this.state, this.dex, this.bridge);
    this._uiSpriteCache = new Map();
    this.teraArmed = false;
    this.megaArmed = false;
    this._tpSelection = [];
    this._dChoices = [];
    this._dSlot = 0;
    this._dPendingMove = null;
    this._dMegaSlot = null;
    this._dTeraSlot = null;
    this._dReqKey = '';
    this.busy = false;
    this.waitingChoice = false;
    this._cancellingChoice = false;
    this._lastMovesHtml = '';
    this._lastWaitDockKey = '';
    this.mobileTab = 'battle';
    this.screen = 'lobby';
    this.setupSection = 'online';
    this.mode = 'bot';
    this.trainerName = loadTrainerName();
    this._pendingJoinCode = extractInviteCodeFromHash();
    this._lobbyError = '';
    this._teams = loadTeams();
    this._tbView = null;
    this._lobbyOpts = {
      botRegulation: CHAMPIONS_VGC_ID,
      botTeamMode: 'random',
      botTeamId: this._teams[0]?.id || '',
      botAi: loadBotAi(),
      onlineRegulation: CHAMPIONS_VGC_ID,
      onlineTeamMode: 'random',
      onlineFormatId: CHAMPIONS_VGC_ID,
      onlineTeamId: this._teams[0]?.id || '',
      onlineBestOf: 1,
    };
    this._botConfig = null;
    this._needTeamInfo = null;
    this._copyFeedback = '';
    this._copyTimer = null;
    this.online = this._emptyOnlineState();
    this._unsubState = null;
    this._unsubDex = null;
    this._destroyed = false;
    this._musicStartedForBattle = false;
    this._pendingBattleTrackId = null;
    this._lastPointerType = 'mouse';
    this._touchArmedKey = null;
    this._lastCalloutEventCount = 0;
    this._pendingOnlineTransport = null;
    this._modalReturnFocus = null;
    this._logRenderedCount = 0;
    this._logLastTurn = -1;
    this._logNeedsRebuild = true;

    this.settings = loadSettings();
    this.activeScenarioId = this.settings.scenario === 'random'
      ? pickRandomScenario()
      : normalizeScenarioId(this.settings.scenario);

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
      speed: this.settings.speed === 'fast' ? 0.52 : 1,
      onBeat: (lines, isVisualBeat) => {
        if (this._destroyed || !this.state) return;
        const hasReq = lines.some((l) => l.startsWith('|request|'));
        const hasTurn = lines.some((l) => l.startsWith('|turn|'));
        const hasChoiceErr = lines.some((l) => l.startsWith('|error|[Invalid choice]') || l.startsWith('|error|[Unavailable choice]'));
        const wasEnded = this.state.ended;
        this.state.applyLines(lines);
        if (!this._musicStartedForBattle && this.state.started && !this.state.ended) {
          this._startBattleMusic();
        }
        if (this.state.started && !this.state.ended) {
          this._syncDynamicMusicMood(lines);
        }
        if (!wasEnded && this.state.ended) {
          this.music?.fadeOutAndStop(2.2);
          this._syncAudioUi();
        }
        if (hasChoiceErr) {
          const isCantUndo = lines.some((l) => l.includes("Can't undo"));
          if (isCantUndo) {
            this._cancellingChoice = false;
            this.stage?.pushCallout?.('No se puede cancelar esta jugada en este turno.', 'ev-miss');
          } else {
            this.waitingChoice = false;
            this._cancellingChoice = false;
            this.busy = this.turnQueue.isPlaying();
            this._resetDoublesTurn();
            this.stage?.pushCallout?.('Jugada no disponible, elige otra opción.', 'ev-miss');
          }
        }
        if ((hasReq && !this.state.waiting) || this.state.ended) {
          this.waitingChoice = false;
          this._cancellingChoice = false;
          this.busy = this.turnQueue.isPlaying();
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
    this.tooltip.setOnHide(() => this._clearTouchArmed());
    this.tooltip.attach(this.container);
    this._unsubDex = this.dex.onReady(() => {
      if (!this._destroyed && this.state) {
        this._logNeedsRebuild = true;
        this._renderAll();
      }
    });
    const initAction = extractInitialActionFromHash();
    if (initAction === 'equipos') {
      this._showTeamBuilder();
    } else if (initAction === 'bot') {
      this._showLobby({ section: 'bot' });
    } else {
      this._showLobby({ section: 'online' });
      if (initAction === 'online') {
        requestAnimationFrame(() => {
          this.lobbyEl?.querySelector('#bt-lobby-code')?.focus({ preventScroll: true });
        });
      }
    }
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
      formatId: 'gen9randombattle',
      teamMode: 'random',
      bestOf: 1,
      series: { bestOf: 1, game: 1, p1Wins: 0, p2Wins: 0, winnerSide: null },
      disconnectReason: '',
      intentionalLeave: false,
      rematch: 'idle',
      opponentReady: false,
    };
  }

  _seriesScoreText(series = this.online.series) {
    if (!series || series.bestOf !== 3) return '';
    const myWins = this.online.role === 'guest' ? (series.p2Wins || 0) : (series.p1Wins || 0);
    const foeWins = this.online.role === 'guest' ? (series.p1Wins || 0) : (series.p2Wins || 0);
    return `BO3 J${series.game || 1} (${myWins}–${foeWins})`;
  }

  _validTeamsForFormat(formatId = null) {
    return this._teams.filter((t) => (
      (!formatId || t.formatId === formatId) && validateTeamForFormat(t.sets, t.formatId).valid
    ));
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
        <section class="bt-tb-screen" id="bt-teambuilder" hidden></section>

        <div class="bt-battle-screen" id="bt-battle-screen" hidden>
          <header class="bt-toolbar">
            <div class="bt-tb-left">
              <button type="button" class="bt-tb-back" id="bt-back-lobby" aria-label="Volver a la configuración" title="Volver">
                <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18l-6-6 6-6"/></svg>
                <span>Volver</span>
              </button>
              <span class="bt-tb-div" aria-hidden="true"></span>
              <div class="bt-title-grp">
                <h1 id="bt-title">Gen 9 Individual 6v6</h1>
              </div>
            </div>
            <div class="bt-actions">
              <div class="bt-audio-ctl" title="Música de combate">
                <button type="button" class="bt-mute-btn" id="bt-mute-btn" aria-label="Silenciar música"></button>
                <input type="range" id="bt-vol-slider" min="0" max="100" step="1" aria-label="Volumen de la música">
              </div>
              <div class="bt-tb-seg">
                <button type="button" class="bt-tb-btn bt-online-btn" id="bt-online-btn" aria-haspopup="dialog">${GLOBE_SVG}<span>Online</span></button>
                <button type="button" class="bt-tb-btn" id="bt-settings-btn" aria-haspopup="dialog">${GEAR_SVG}<span>Ajustes</span></button>
              </div>
              <div class="bt-tb-match">
                <button type="button" class="bt-tb-btn danger" id="bt-forfeit">Rendirse</button>
                <button type="button" class="bt-tb-btn primary" id="bt-new">Nuevo combate</button>
              </div>
            </div>
          </header>

          <div class="bt-mobile-tabs" role="tablist">
            <button type="button" class="on" data-tab="battle" role="tab" aria-selected="true" aria-controls="bt-main-panel">Combate</button>
            <button type="button" data-tab="log" role="tab" aria-selected="false" aria-controls="bt-log-panel">Registro <span class="bt-log-cnt" id="bt-log-cnt">0</span></button>
          </div>

          <div class="bt-layout" data-tab="battle">
            <section class="bt-main-col" id="bt-main-panel" role="tabpanel">
              <div class="bt-stage-host" id="bt-stage-host"></div>
              <div class="bt-dock cr" id="bt-dock"></div>
            </section>

            <aside class="bt-log-col cr" id="bt-log-panel" role="tabpanel" aria-label="Registro de combate">
              <div class="bt-log-hd">
                <span class="eyb">Registro</span>
                <span class="bt-log-hint">Hover · fichas</span>
              </div>
              <div class="bt-log-body" id="bt-log-body" role="log" aria-live="off"></div>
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
          Proyecto de fans sin ánimo de lucro, no afiliado a Nintendo, Creatures Inc., GAME FREAK inc. ni The Pokémon Company. Motor: <a href="https://github.com/pkmn/ps" target="_blank" rel="noopener noreferrer">@pkmn/sim y @pkmn/randoms</a> (MIT). Online P2P: <a href="https://peerjs.com" target="_blank" rel="noopener noreferrer">PeerJS</a> (MIT). Audio y fondos: <a href="https://play.pokemonshowdown.com/" target="_blank" rel="noopener noreferrer">Pokémon Showdown</a>. Datos y sprites: <a href="https://pokeapi.co" target="_blank" rel="noopener noreferrer">PokéAPI</a>.
        </div>
      </div>
    `;

    this.lobbyEl = this.container.querySelector('#bt-lobby');
    this.tbEl = this.container.querySelector('#bt-teambuilder');
    this.battleScreenEl = this.container.querySelector('#bt-battle-screen');
    this.stageHost = this.container.querySelector('#bt-stage-host');
    this.dockEl = this.container.querySelector('#bt-dock');
    this.logBody = this.container.querySelector('#bt-log-body');
    this.layoutEl = this.container.querySelector('.bt-layout');
    this.titleEl = this.container.querySelector('#bt-title');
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

    this.container.querySelector('#bt-back-lobby')?.addEventListener('click', () => {
      this._showLobby({ section: this.mode === 'online' ? 'online' : 'bot', intentional: false });
    });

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
      const openModal = (this.onlineModal && !this.onlineModal.hidden)
        ? this.onlineModal
        : (this.settingsModal && !this.settingsModal.hidden)
          ? this.settingsModal
          : null;
      if (!openModal) return;
      if (e.key === 'Escape') {
        if (openModal === this.onlineModal) this._closeOnlineModal();
        else this._closeSettings();
        return;
      }
      if (e.key === 'Tab') {
        const focusables = [...openModal.querySelectorAll('button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])')]
          .filter((el) => el.offsetParent !== null);
        if (!focusables.length) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (e.shiftKey && (document.activeElement === first || !openModal.contains(document.activeElement))) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && (document.activeElement === last || !openModal.contains(document.activeElement))) {
          e.preventDefault();
          first.focus();
        }
      }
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
        const active = b === btn;
        b.classList.toggle('on', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    });

    this.dockEl.addEventListener('pointerdown', (e) => {
      this._lastPointerType = e.pointerType || 'mouse';
      if (!e.target.closest('button[data-move-slot], button[data-switch-slot]')) {
        this._clearTouchArmed();
      }
    }, { capture: true });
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
    this.stage = new Stage2D(this.stageHost, this.dex, {
      scenarioId: this.activeScenarioId,
      effects2d: this.settings.effects2d || 'full',
    });
  }

  _captureModalFocus(modal) {
    if (modal && modal.hidden && document.activeElement instanceof HTMLElement) {
      this._modalReturnFocus = document.activeElement;
    }
  }

  _focusFirstInModal(modal) {
    if (!modal || modal.hidden) return;
    if (modal.contains(document.activeElement)) return;
    const target = modal.querySelector('input:not([disabled]), select:not([disabled]), textarea:not([disabled]), button:not([disabled]), [tabindex]:not([tabindex="-1"])');
    target?.focus?.({ preventScroll: true });
  }

  _restoreModalFocus() {
    const el = this._modalReturnFocus;
    this._modalReturnFocus = null;
    if (el && el.isConnected && typeof el.focus === 'function') {
      el.focus({ preventScroll: true });
    }
  }

  _openSettings() {
    if (!this.settingsModal) return;
    this.tooltip.hide();
    this._captureModalFocus(this.settingsModal);
    this._renderSettings();
    this.settingsModal.hidden = false;
    this._focusFirstInModal(this.settingsModal);
  }

  _closeSettings() {
    if (!this.settingsModal) return;
    this.settingsModal.hidden = true;
    this._restoreModalFocus();
  }

  _renderSettings() {
    if (!this.settingsBody) return;
    const activeMeta = getScenario2DMeta(this.activeScenarioId);
    const scenOptions = SCENARIOS_2D.map((sc) => {
      const selected = this.settings.scenario === sc.id ? 'selected' : '';
      return `<option value="${sc.id}" ${selected}>${esc(`${sc.icon} ${sc.name}`)}</option>`;
    }).join('');
    const scenDesc = this.settings.scenario === 'random'
      ? `Actual: ${activeMeta.name}`
      : '';
    const scenPreview = activeMeta.bgUrl
      ? `<img class="bt-sc-thumb bt-sc-preview" src="${esc(activeMeta.bgUrl)}" alt="" loading="lazy" style="background:${activeMeta.fallback}">`
      : `<span class="bt-sc-ic">${activeMeta.icon}</span>`;

    const playingMeta = this.music?.activeTrackId ? getTrackMeta(this.music.activeTrackId) : null;
    const randomOn = this.settings.music === 'random';
    const randomCur = randomOn && playingMeta ? `Actual: ${playingMeta.label}` : '';
    const musicCards = MUSIC_GROUPS.map((grp) => {
      const trainerOn = this.settings.music === grp.trainerId;
      const trainerAvail = this.music.hasSource(grp.trainerId);
      if (!grp.gymId) {
        return `
          <div class="bt-tr-item bt-tr-single${trainerOn ? ' on' : ''}${trainerAvail ? '' : ' unavailable'}">
            <button type="button" class="bt-tr-half bt-tr-main${trainerOn ? ' is-active' : ''}" data-track="${grp.trainerId}" title="Vs. Entrenador · ${esc(grp.label)}" ${trainerAvail ? '' : 'disabled'}>
              <span class="bt-sc-ic">${grp.icon}</span>
              <span class="bt-sc-tx"><b>${esc(grp.label)}</b></span>
            </button>
          </div>
        `;
      }
      const gymOn = this.settings.music === grp.gymId;
      const gymAvail = this.music.hasSource(grp.gymId);
      const gymMeta = getTrackMeta(grp.gymId);
      const missingFile = gymMeta?.localFile ? gymMeta.localFile.replace('./audio/', '').split('?')[0] : '';
      const gymTip = gymAvail
        ? grp.gymTitle
        : (missingFile ? `Falta ${missingFile}` : 'Sin archivo');
      return `
        <div class="bt-tr-item bt-tr-split${trainerOn || gymOn ? ' on' : ''}">
          <button type="button" class="bt-tr-half bt-tr-main${trainerOn ? ' is-active' : ''}" data-track="${grp.trainerId}" title="Vs. Entrenador · ${esc(grp.label)}" ${trainerAvail ? '' : 'disabled'}>
            <span class="bt-sc-ic">${grp.icon}</span>
            <span class="bt-sc-tx"><b>${esc(grp.label)}</b></span>
          </button>
          <button type="button" class="bt-tr-half bt-tr-gym${gymOn ? ' is-active' : ''}" data-track="${grp.gymId}" title="${esc(gymTip)}" ${gymAvail ? '' : 'disabled'}>
            <span class="bt-tr-gym-ic">${grp.gymIcon === 'skull' ? SKULL_BADGE_SVG : GYM_BADGE_SVG}</span>
            <span class="bt-tr-gym-lbl">${esc(grp.gymLabel || 'Líder')}</span>
          </button>
        </div>
      `;
    }).join('');

    this.settingsBody.innerHTML = `
      <div class="bt-set-row bt-sc-picker">
        <div class="bt-sc-picker-info">
          ${scenPreview}
          <div>
            <b>Escenario</b>
            ${scenDesc ? `<small class="mu">${esc(scenDesc)}</small>` : ''}
          </div>
        </div>
        <div class="bt-sc-picker-ctl">
          <select class="bt-online-input bt-sc-select" id="bt-set-scenario" aria-label="Elegir escenario">${scenOptions}</select>
          ${this.settings.scenario === 'random' ? '<button type="button" class="btn bt-btn-ghost bt-sc-reroll" id="bt-set-sc-reroll" title="Probar otro escenario aleatorio" aria-label="Probar otro escenario aleatorio">🎲</button>' : ''}
        </div>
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
          <div class="bt-music-hd-left">
            <span class="eyb">Música de combate</span>
            ${randomCur ? `<span class="bt-music-cur">${esc(randomCur)}</span>` : ''}
          </div>
          <button type="button" class="bt-tr-rand-btn${randomOn ? ' on' : ''}" data-track="random" aria-pressed="${randomOn ? 'true' : 'false'}">🎲 Aleatorio</button>
        </div>
        <div class="bt-sc-grid">${musicCards}</div>
      </div>

      <div class="bt-set-row">
        <div>
          <b>Velocidad de animaciones</b>
        </div>
        <div class="sw2">
          <button type="button" data-speed="normal" class="${this.settings.speed === 'normal' ? 'on' : ''}" aria-pressed="${this.settings.speed === 'normal' ? 'true' : 'false'}">Normal</button>
          <button type="button" data-speed="fast" class="${this.settings.speed === 'fast' ? 'on' : ''}" aria-pressed="${this.settings.speed === 'fast' ? 'true' : 'false'}">Rápida</button>
        </div>
      </div>

      <div class="bt-set-row">
        <div>
          <b>Efectos de combate 2D</b>
        </div>
        <div class="sw2">
          <button type="button" data-fx2d="full" class="${(this.settings.effects2d || 'full') === 'full' ? 'on' : ''}" aria-pressed="${(this.settings.effects2d || 'full') === 'full' ? 'true' : 'false'}">Completos</button>
          <button type="button" data-fx2d="simple" class="${this.settings.effects2d === 'simple' ? 'on' : ''}" aria-pressed="${this.settings.effects2d === 'simple' ? 'true' : 'false'}">Sencillos</button>
        </div>
      </div>
    `;

    this.settingsBody.querySelector('#bt-set-scenario')?.addEventListener('change', (e) => {
      const next = e.target.value;
      this.settings.scenario = next;
      saveSettings(this.settings);
      this.activeScenarioId = next === 'random'
        ? pickRandomScenario(this.activeScenarioId)
        : next;
      this.stage?.setScenario?.(this.activeScenarioId);
      this._renderSettings();
    });

    this.settingsBody.querySelector('#bt-set-sc-reroll')?.addEventListener('click', () => {
      this.activeScenarioId = pickRandomScenario(this.activeScenarioId);
      this.stage?.setScenario?.(this.activeScenarioId);
      this._renderSettings();
    });

    this.settingsBody.querySelectorAll('[data-track]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        const next = btn.dataset.track;
        this.settings.music = next;
        this._pendingBattleTrackId = null;
        saveSettings(this.settings);
        this.music.playTrack(next);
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
        this.turnQueue.setSpeed(this.settings.speed === 'fast' ? 0.52 : 1);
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
  }

  _syncToolbarUi() {
    if (!this.titleEl || !this.onlineBtn || !this.newBtn) return;
    const shortLabels = {
      gen9championsregmdvgc: 'Champions VGC 4v4',
      gen9championsregmd: 'Champions 3v3',
      gen9doubleshackmonscup: 'Caos Dobles 6v6',
      gen9hackmonscup: 'Caos 6v6',
      gen9randomdoublesbattle: 'Gen 9 Dobles 6v6',
      gen9randombattle: 'Gen 9 Individual 6v6',
    };
    const shortFormatTitle = (fmtId, teamMode) => {
      if (teamMode === 'custom') return `${getFormatMeta(fmtId).name} · Equipo propio`;
      return shortLabels[fmtId] || getRegulationMeta(fmtId)?.name || 'Gen 9';
    };
    const o = this.online;
    if (this.mode === 'online' || o.status === 'creating' || o.status === 'waiting' || o.status === 'connecting' || o.status === 'reconnecting' || o.status === 'need-team') {
      const shortTitle = shortFormatTitle(o.formatId, o.teamMode);
      const sTxt = this._seriesScoreText(o.series);
      const sSuffix = sTxt ? ` · ${sTxt}` : '';
      this.newBtn.textContent = 'Salir de sala';
      if (o.status === 'connected') {
        this.titleEl.innerHTML = `Online · ${esc(shortTitle)}<span class="bt-title-sub">· Sala ${esc(o.roomCode)}${esc(sSuffix)}</span>`;
        this.onlineBtn.innerHTML = `<span class="bt-online-dot on"></span><span>Sala ${esc(o.roomCode)}</span>`;
      } else if (o.status === 'reconnecting') {
        this.titleEl.innerHTML = `Online · ${esc(shortTitle)}<span class="bt-title-sub">· Reconectando (${esc(o.roomCode)})${esc(sSuffix)}</span>`;
        this.onlineBtn.innerHTML = `<span class="bt-online-dot wait"></span><span>Reconectando</span>`;
      } else if (o.status === 'waiting' || o.status === 'creating' || o.status === 'connecting' || o.status === 'need-team') {
        const waitTxt = o.roomCode ? `Esperando rival (${o.roomCode})` : 'Conectando…';
        this.titleEl.innerHTML = `Online · ${esc(shortTitle)}<span class="bt-title-sub">· ${esc(waitTxt)}${esc(sSuffix)}</span>`;
        this.onlineBtn.innerHTML = `<span class="bt-online-dot wait"></span><span>${o.roomCode ? `Sala ${esc(o.roomCode)}` : 'Conectando'}</span>`;
      } else if (o.status === 'disconnected') {
        this.titleEl.innerHTML = `Online · ${esc(shortTitle)}<span class="bt-title-sub">· Desconectado (${esc(o.roomCode)})</span>`;
        this.onlineBtn.innerHTML = `<span class="bt-online-dot off"></span><span>Desconectado</span>`;
      } else {
        this.titleEl.innerHTML = `Online<span class="bt-title-sub">· Salas privadas</span>`;
        this.onlineBtn.innerHTML = `${GLOBE_SVG}<span>Online</span>`;
      }
    } else {
      const botFmtId = this._botConfig?.formatId || 'gen9randombattle';
      const shortTitle = shortFormatTitle(botFmtId, this._botConfig?.teamMode);
      this.titleEl.textContent = shortTitle;
      this.onlineBtn.innerHTML = `${GLOBE_SVG}<span>Online</span>`;
      this.newBtn.textContent = 'Nuevo combate';
    }
    if (this.forfeitBtn && this.state) {
      this.forfeitBtn.disabled = this.state.ended || (this.mode === 'online' && this.online.status !== 'connected');
    }
  }

  _enterBattleScreen() {
    this.screen = 'battle';
    this._tbView?.destroy();
    this._tbView = null;
    if (this.tbEl) {
      this.tbEl.hidden = true;
      this.tbEl.innerHTML = '';
    }
    if (this.lobbyEl) this.lobbyEl.hidden = true;
    if (this.battleScreenEl) this.battleScreenEl.hidden = false;
    if (!this.stage) {
      this._initStage();
    }
  }

  _showTeamBuilder(initialTeamId = null) {
    this._unsubState?.();
    this._unsubState = null;
    this.turnQueue?.clear();
    this._pendingOnlineTransport?.destroy({ intentional: false });
    this._pendingOnlineTransport = null;
    this.transport?.destroy({ intentional: false });
    this.transport = null;
    this.tooltip.hide();
    this.music?.stop();
    this._pendingBattleTrackId = null;
    void this.music?.ready?.then(() => {
      if (this._destroyed || this.screen !== 'teambuilder') return;
      const preferred = this.settings.music || 'random';
      if (preferred !== 'random') {
        void this.music.preloadTrack(preferred);
      }
    });
    this.stage?.destroy();
    this.stage = null;
    this._closeOnlineModal();
    this._closeSettings();

    this.screen = 'teambuilder';
    if (this.lobbyEl) this.lobbyEl.hidden = true;
    if (this.battleScreenEl) this.battleScreenEl.hidden = true;
    if (this.tbEl) this.tbEl.hidden = false;
    if (!this._pendingJoinCode && location.hash !== '#/combate/equipos') {
      history.replaceState(null, '', '#/combate/equipos');
    }

    this._tbView?.destroy();
    this._tbView = new TeamBuilderView(this.tbEl, this.dex, this.bridge, {
      initialTeamId,
      onTeamsChanged: (teams) => {
        this._teams = teams;
      },
      onBack: () => {
        this._teams = loadTeams();
        location.hash = '#/';
      },
      onPlayBot: (team) => {
        this._teams = loadTeams();
        this._botConfig = {
          teamMode: 'custom',
          formatId: team.formatId,
          teamName: team.name,
          aiLevel: normalizeBotAi(this._lobbyOpts.botAi),
          p1Team: packSets(team.sets, team.formatId),
        };
        this._lobbyOpts.botTeamMode = 'custom';
        this._lobbyOpts.botTeamId = team.id;
        this._enterBattleScreen();
        this.startNewBattle();
      },
    });
  }

  _showLobby({ intentional = false, section = null } = {}) {
    if (section === 'bot' || section === 'online') {
      this.setupSection = section;
    }
    this._unsubState?.();
    this._unsubState = null;
    this.turnQueue?.clear();
    this._pendingOnlineTransport?.destroy({ intentional });
    this._pendingOnlineTransport = null;
    this.transport?.destroy({ intentional });
    this.transport = null;
    this.tooltip.hide();
    this.music?.stop();
    this._pendingBattleTrackId = null;
    void this.music?.ready?.then(() => {
      if (this._destroyed || this.screen !== 'lobby') return;
      const preferred = this.settings.music || 'random';
      if (preferred !== 'random') {
        void this.music.preloadTrack(preferred);
      }
    });
    this.stage?.destroy();
    this.stage = null;
    this._tbView?.destroy();
    this._tbView = null;
    if (this.tbEl) {
      this.tbEl.hidden = true;
      this.tbEl.innerHTML = '';
    }

    this._teams = loadTeams();
    this.state = null;
    this.mode = 'bot';
    this.waitingChoice = false;
    this.busy = false;
    this.teraArmed = false;
    this.megaArmed = false;
    this._tpSelection = [];
    this.stage?.setPreviewSelection?.([], 0);
    this._lastMovesHtml = '';
    this._needTeamInfo = null;
    this.online = this._emptyOnlineState();
    this._closeOnlineModal();
    this._closeSettings();

    if (!this._pendingJoinCode) {
      const targetHash = this.setupSection === 'bot' ? '#/combate/bot' : '#/combate/online';
      if (location.hash !== targetHash) {
        history.replaceState(null, '', targetHash);
      }
    }

    this.screen = 'lobby';
    if (this.battleScreenEl) this.battleScreenEl.hidden = true;
    if (this.lobbyEl) this.lobbyEl.hidden = false;
    this._syncToolbarUi();
    this._renderLobby();
  }

  _renderLobby() {
    if (!this.lobbyEl) return;
    this._teams = loadTeams();
    const safeName = esc(this.trainerName);
    const prefill = esc(this._pendingJoinCode || '');
    const savedSession = loadOnlineSession();
    const o = this._lobbyOpts;

    const botValidTeams = this._validTeamsForFormat();
    const botTeamSelectOpts = botValidTeams.map((t) => (
      `<option value="${esc(t.id)}" ${o.botTeamId === t.id ? 'selected' : ''}>${esc(t.name)} (${esc(getFormatMeta(t.formatId).name)})</option>`
    )).join('');

    const onlineValidTeams = this._validTeamsForFormat(o.onlineFormatId);
    const onlineTeamSelectOpts = onlineValidTeams.map((t) => (
      `<option value="${esc(t.id)}" ${o.onlineTeamId === t.id ? 'selected' : ''}>${esc(t.name)} (${t.sets.length}/6)</option>`
    )).join('');

    const fmtOpts = CUSTOM_FORMATS.map((f) => (
      `<option value="${f.id}" ${o.onlineFormatId === f.id ? 'selected' : ''}>${esc(f.name)}</option>`
    )).join('');

    const resumeHtml = savedSession ? (() => {
      const roleTxt = savedSession.role === 'host' ? 'Anfitrión' : 'Invitado';
      const foeTxt = savedSession.role === 'host' ? (savedSession.guestName || 'Rival') : (savedSession.hostName || 'Rival');
      const s = savedSession.series;
      const boTxt = savedSession.bestOf === 3
        ? ` · BO3 J${s?.game || 1} (${savedSession.role === 'guest' ? (s?.p2Wins || 0) : (s?.p1Wins || 0)}–${savedSession.role === 'guest' ? (s?.p1Wins || 0) : (s?.p2Wins || 0)})`
        : '';
      return `
        <div class="bt-resume-banner cr">
          <div class="bt-resume-tx">
            <span class="bt-online-dot wait"></span>
            <div>
              <b>Partida online guardada · Sala <code>${esc(savedSession.roomCode)}</code></b>
              <small class="mu">${esc(roleTxt)} vs ${esc(foeTxt)}${esc(boTxt)} · Puedes volver sin perder el combate.</small>
            </div>
          </div>
          <div class="bt-resume-acts">
            <button type="button" class="btn on" id="bt-resume-btn">Reanudar sala ${esc(savedSession.roomCode)}</button>
            <button type="button" class="btn bt-btn-ghost" id="bt-resume-drop">Descartar</button>
          </div>
        </div>
      `;
    })() : '';

    const inviteHtml = this._pendingJoinCode
      ? `<div class="bt-lobby-invite">Invitación detectada: sala <b>${prefill}</b></div>`
      : '';
    const errHtml = this._lobbyError
      ? `<div class="bt-online-err" role="alert">${esc(this._lobbyError)}</div>`
      : '';

    const shortRegName = (it) => String(it?.name || '')
      .replace(/^Champions\s+/i, '')
      .replace(/^Caos Total\s+/i, '')
      .replace(/^Aleatorio\s+/i, '')
      .trim() || String(it?.name || '');

    const renderRegSelector = (selectedId, dataAttr) => `
      <div class="bt-zen-groups">
        ${REGULATION_GROUPS.map((g) => `
          <div class="bt-zen-grp ${g.accent}">
            <div class="bt-zen-grp-hd"><i></i><span>${esc(g.title)}</span></div>
            <div class="bt-zen-pills">
              ${g.items.map((it) => `
                <button type="button" class="bt-zen-pill${selectedId === it.id ? ' on' : ''}" ${dataAttr}="${it.id}" aria-pressed="${selectedId === it.id ? 'true' : 'false'}">
                  <span>${esc(shortRegName(it))}</span><em>${esc(it.badge)}</em>
                </button>
              `).join('')}
            </div>
          </div>
        `).join('')}
      </div>
    `;

    const isBotSection = this.setupSection === 'bot';
    if (!getRegulationMeta(o.botRegulation)) o.botRegulation = CHAMPIONS_REG_MD_ID;
    const botMeta = getRegulationMeta(o.botRegulation);
    const curBotTeam = botValidTeams.find((t) => t.id === o.botTeamId) || botValidTeams[0];
    const botCtaLabel = o.botTeamMode === 'custom'
      ? (curBotTeam ? `Jugar · ${curBotTeam.name}` : 'Jugar contra Bot')
      : `Jugar · ${shortRegName(botMeta)} ${botMeta?.badge || ''}`.trim();

    if (!getRegulationMeta(o.onlineRegulation)) o.onlineRegulation = CHAMPIONS_REG_MD_ID;
    const onlMeta = getRegulationMeta(o.onlineRegulation);
    const onlineCtaLabel = o.onlineTeamMode === 'custom'
      ? `Crear sala · ${getFormatMeta(o.onlineFormatId).name}`
      : `Crear sala · ${shortRegName(onlMeta)} ${onlMeta?.badge || ''}`.trim();

    const contentHtml = isBotSection
      ? `
        <div class="bt-zen-body">
          ${o.botTeamMode === 'random'
            ? renderRegSelector(o.botRegulation, 'data-bot-reg')
            : `
              <div class="bt-zen-custom">
                ${botValidTeams.length
                  ? `<select class="bt-online-input bt-zen-select" id="bt-lobby-bot-team" aria-label="Equipo para jugar contra el bot">${botTeamSelectOpts}</select>`
                  : `<div class="bt-opt-empty">No tienes equipos válidos todavía. <button type="button" class="bt-inline-link" id="bt-lobby-bot-mk">Crear equipo</button></div>`
                }
              </div>
            `
          }
        </div>
        <div class="bt-zen-foot">
          <div class="bt-zen-opts">
            <div class="bt-zen-seg">
              <button type="button" data-bot-tm="random" class="${o.botTeamMode === 'random' ? 'on' : ''}" aria-pressed="${o.botTeamMode === 'random' ? 'true' : 'false'}">Aleatorios</button>
              <button type="button" data-bot-tm="custom" class="${o.botTeamMode === 'custom' ? 'on' : ''}" aria-pressed="${o.botTeamMode === 'custom' ? 'true' : 'false'}">Mi equipo</button>
            </div>
            <div class="bt-zen-seg bt-ai-sw" role="radiogroup" aria-label="Nivel de IA">
              ${BOT_AI_OPTIONS.map((ai) => `
                <button type="button" data-bot-ai="${ai.id}" data-ai-tip="${esc(ai.desc)}" class="${o.botAi === ai.id ? 'on' : ''}" role="radio" aria-checked="${o.botAi === ai.id ? 'true' : 'false'}">${esc(ai.name)}</button>
              `).join('')}
            </div>
          </div>
          <button type="button" class="bt-zen-cta" id="bt-lobby-bot" ${o.botTeamMode === 'custom' && !botValidTeams.length ? 'disabled' : ''}>${esc(botCtaLabel)}</button>
        </div>
      `
      : `
        ${resumeHtml}
        ${inviteHtml}
        ${errHtml}
        <div class="bt-zen-body">
          ${o.onlineTeamMode === 'random'
            ? renderRegSelector(o.onlineRegulation, 'data-onl-reg')
            : `
              <div class="bt-zen-custom">
                <select class="bt-online-input bt-zen-select" id="bt-lobby-onl-fmt" aria-label="Formato de sala online">${fmtOpts}</select>
                ${onlineValidTeams.length
                  ? `<select class="bt-online-input bt-zen-select" id="bt-lobby-onl-team" aria-label="Equipo para sala online">${onlineTeamSelectOpts}</select>`
                  : `<div class="bt-opt-empty">Sin equipos válidos para ${esc(getFormatMeta(o.onlineFormatId).name)}. <button type="button" class="bt-inline-link" id="bt-lobby-onl-mk">Abrir creador</button></div>`
                }
              </div>
            `
          }
        </div>
        <div class="bt-zen-foot">
          <div class="bt-zen-opts">
            <div class="bt-zen-seg">
              <button type="button" data-onl-tm="random" class="${o.onlineTeamMode === 'random' ? 'on' : ''}" aria-pressed="${o.onlineTeamMode === 'random' ? 'true' : 'false'}">Aleatorios</button>
              <button type="button" data-onl-tm="custom" class="${o.onlineTeamMode === 'custom' ? 'on' : ''}" aria-pressed="${o.onlineTeamMode === 'custom' ? 'true' : 'false'}">Propios</button>
            </div>
            <div class="bt-zen-seg">
              <button type="button" data-onl-bo="1" class="${o.onlineBestOf === 1 ? 'on' : ''}" aria-pressed="${o.onlineBestOf === 1 ? 'true' : 'false'}">BO1</button>
              <button type="button" data-onl-bo="3" class="${o.onlineBestOf === 3 ? 'on' : ''}" aria-pressed="${o.onlineBestOf === 3 ? 'true' : 'false'}">BO3</button>
            </div>
            <input type="text" class="bt-zen-name" id="bt-lobby-name" maxlength="20" value="${safeName}" placeholder="Tu nombre" autocomplete="nickname" aria-label="Tu nombre de entrenador">
          </div>
          <button type="button" class="bt-zen-cta" id="bt-lobby-create" ${o.onlineTeamMode === 'custom' && !onlineValidTeams.length ? 'disabled' : ''}>${esc(onlineCtaLabel)}</button>
        </div>
        <form id="bt-lobby-join-form" class="bt-zen-join">
          <input type="text" class="bt-zen-code" id="bt-lobby-code" value="${prefill}" placeholder="Código sala (ej. K7M9P2)" autocomplete="off" spellcheck="false" aria-label="Código de sala">
          <button type="submit" class="bt-zen-join-btn" id="bt-lobby-join">Unirse</button>
        </form>
      `;

    this.lobbyEl.innerHTML = `
      <div class="bt-lobby-inner single bt-zen-wrap">
        <div class="bt-setup-top bt-zen-head">
          <button type="button" class="btn bt-btn-ghost bt-back-btn" id="bt-setup-home">← Inicio</button>
          <h2 class="bt-zen-title">${isBotSection ? 'Combate contra Bot' : 'Sala Online'}</h2>
          <button type="button" class="btn bt-btn-ghost bt-gear-btn" id="bt-lobby-settings" aria-haspopup="dialog">${GEAR_SVG}<span>Ajustes</span></button>
        </div>
        ${contentHtml}
      </div>
    `;

    const nameInput = this.lobbyEl.querySelector('#bt-lobby-name');
    const codeInput = this.lobbyEl.querySelector('#bt-lobby-code');

    this.lobbyEl.querySelector('#bt-setup-home')?.addEventListener('click', () => {
      location.hash = '#/';
    });
    this.lobbyEl.querySelector('#bt-lobby-bot-mk')?.addEventListener('click', () => this._showTeamBuilder());
    this.lobbyEl.querySelector('#bt-lobby-onl-mk')?.addEventListener('click', () => this._showTeamBuilder());
    this.lobbyEl.querySelector('#bt-lobby-settings')?.addEventListener('click', () => this._openSettings());

    if (savedSession) {
      this.lobbyEl.querySelector('#bt-resume-btn')?.addEventListener('click', () => {
        this._resumeOnlineSession(savedSession);
      });
      this.lobbyEl.querySelector('#bt-resume-drop')?.addEventListener('click', () => {
        clearOnlineSession();
        this._renderLobby();
      });
    }

    this.lobbyEl.querySelectorAll('[data-bot-tm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        o.botTeamMode = btn.dataset.botTm;
        this._renderLobby();
      });
    });
    const aiBtns = [...this.lobbyEl.querySelectorAll('[data-bot-ai]')];
    aiBtns.forEach((btn, idx) => {
      btn.addEventListener('click', () => {
        const level = normalizeBotAi(btn.dataset.botAi);
        o.botAi = level;
        saveBotAi(level);
        this._renderLobby();
      });
      btn.addEventListener('keydown', (e) => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        const dir = e.key === 'ArrowRight' ? 1 : -1;
        const nextBtn = aiBtns[(idx + dir + aiBtns.length) % aiBtns.length];
        if (!nextBtn) return;
        const level = normalizeBotAi(nextBtn.dataset.botAi);
        o.botAi = level;
        saveBotAi(level);
        this._renderLobby();
        this.lobbyEl.querySelector(`[data-bot-ai="${level}"]`)?.focus();
      });
    });
    this.lobbyEl.querySelectorAll('[data-bot-reg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        o.botRegulation = btn.dataset.botReg;
        this._renderLobby();
      });
    });
    this.lobbyEl.querySelector('#bt-lobby-bot-team')?.addEventListener('change', (e) => {
      o.botTeamId = e.target.value;
      this._renderLobby();
    });

    this.lobbyEl.querySelectorAll('[data-onl-bo]').forEach((btn) => {
      btn.addEventListener('click', () => {
        o.onlineBestOf = Number(btn.dataset.onlBo) === 3 ? 3 : 1;
        this._renderLobby();
      });
    });
    this.lobbyEl.querySelectorAll('[data-onl-reg]').forEach((btn) => {
      btn.addEventListener('click', () => {
        o.onlineRegulation = btn.dataset.onlReg;
        this._renderLobby();
      });
    });
    this.lobbyEl.querySelectorAll('[data-onl-tm]').forEach((btn) => {
      btn.addEventListener('click', () => {
        o.onlineTeamMode = btn.dataset.onlTm;
        const valids = this._validTeamsForFormat(o.onlineFormatId);
        if (valids.length && !valids.some((t) => t.id === o.onlineTeamId)) {
          o.onlineTeamId = valids[0].id;
        }
        this._renderLobby();
      });
    });
    this.lobbyEl.querySelector('#bt-lobby-onl-fmt')?.addEventListener('change', (e) => {
      o.onlineFormatId = e.target.value;
      const valids = this._validTeamsForFormat(o.onlineFormatId);
      o.onlineTeamId = valids[0]?.id || '';
      this._renderLobby();
    });
    this.lobbyEl.querySelector('#bt-lobby-onl-team')?.addEventListener('change', (e) => {
      o.onlineTeamId = e.target.value;
    });

    this.lobbyEl.querySelector('#bt-lobby-bot')?.addEventListener('click', () => {
      this._lobbyError = '';
      this._pendingJoinCode = '';
      if (o.botTeamMode === 'custom') {
        const picked = botValidTeams.find((t) => t.id === o.botTeamId) || botValidTeams[0];
        if (!picked) return;
        this._botConfig = {
          teamMode: 'custom',
          formatId: picked.formatId,
          teamName: picked.name,
          aiLevel: normalizeBotAi(o.botAi),
          p1Team: packSets(picked.sets, picked.formatId),
        };
      } else {
        this._botConfig = {
          teamMode: 'random',
          formatId: o.botRegulation || CHAMPIONS_REG_MD_ID,
          aiLevel: normalizeBotAi(o.botAi),
          p1Team: null,
        };
      }
      this._enterBattleScreen();
      this.startNewBattle();
    });

    nameInput?.addEventListener('input', () => {
      this.trainerName = sanitizeTrainerName(nameInput.value, '');
    });

    this.lobbyEl.querySelector('#bt-lobby-create')?.addEventListener('click', () => {
      const rawName = sanitizeTrainerName(nameInput?.value, '');
      const name = rawName || 'Anfitrión';
      this.trainerName = rawName;
      saveTrainerName(rawName);
      this._lobbyError = '';
      this._pendingJoinCode = '';
      const opts = {
        bestOf: o.onlineBestOf,
        teamMode: o.onlineTeamMode,
        formatId: o.onlineTeamMode === 'custom' ? o.onlineFormatId : (o.onlineRegulation || CHAMPIONS_REG_MD_ID),
        p1Team: null,
      };
      if (o.onlineTeamMode === 'custom') {
        const picked = onlineValidTeams.find((t) => t.id === o.onlineTeamId) || onlineValidTeams[0];
        if (!picked) {
          this._lobbyError = 'Crea o elige un equipo válido antes de abrir la sala.';
          this._renderLobby();
          return;
        }
        opts.p1Team = packSets(picked.sets, picked.formatId);
      }
      this._createOnlineRoom(name, opts);
    });

    this.lobbyEl.querySelector('#bt-lobby-join-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const rawName = sanitizeTrainerName(nameInput?.value, '');
      const name = rawName || 'Invitado';
      const code = normalizeRoomInput(codeInput?.value || '');
      if (!code) {
        this._lobbyError = 'Introduce un código válido de 4 a 12 caracteres (o pega el enlace de sala).';
        this._renderLobby();
        return;
      }
      this.trainerName = rawName;
      saveTrainerName(rawName);
      this._lobbyError = '';
      this._pendingJoinCode = '';
      const matching = loadOnlineSession();
      if (matching && matching.roomCode === code) {
        this._resumeOnlineSession(matching);
        return;
      }
      this._joinOnlineRoom(code, name);
    });

    if (this._pendingJoinCode) {
      nameInput?.focus();
    }
  }

  _openOnlineModal() {
    if (!this.onlineModal) return;
    this.tooltip.hide();
    this._captureModalFocus(this.onlineModal);
    this._renderOnlineModal();
    this.onlineModal.hidden = false;
    this._focusFirstInModal(this.onlineModal);
  }

  _closeOnlineModal() {
    if (!this.onlineModal) return;
    this.onlineModal.hidden = true;
    this._restoreModalFocus();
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

    if (o.status === 'need-team') {
      const info = this._needTeamInfo || { formatId: o.formatId || 'gen9ou', error: '' };
      const fmtMeta = getFormatMeta(info.formatId);
      const valid = this._validTeamsForFormat(info.formatId);
      const opts = valid.map((t) => `<option value="${esc(t.id)}">${esc(t.name)} (${t.sets.length}/6)</option>`).join('');
      this.onlineBody.innerHTML = `
        <div class="bt-online-status-card">
          <div class="bt-online-st-hd">
            <span class="bt-online-dot wait"></span>
            <b>Esta sala usa equipos propios (${esc(fmtMeta.name)})</b>
          </div>
          ${info.error ? `<div class="bt-online-err" role="alert">${esc(info.error)}</div>` : ''}
          ${valid.length ? `
            <p class="mu">Elige uno de tus equipos válidos para <b>${esc(fmtMeta.name)}</b> y únete a la sala <b>${esc(o.roomCode)}</b>.</p>
            <select class="bt-online-input" id="bt-need-team-sel" aria-label="Elegir equipo para entrar a la sala">${opts}</select>
            <div class="bt-code-actions">
              <button type="button" class="btn on" id="bt-need-team-send">Entrar con este equipo</button>
              <button type="button" class="btn bt-btn-ghost" id="bt-need-team-cancel">Cancelar</button>
            </div>
          ` : `
            <p class="mu">No tienes ningún equipo válido guardado para <b>${esc(fmtMeta.name)}</b>. Crea o importa uno en Mis Equipos.</p>
            <div class="bt-code-actions">
              <button type="button" class="btn on" id="bt-need-team-tb">Abrir Mis Equipos</button>
              <button type="button" class="btn bt-btn-ghost" id="bt-need-team-cancel">Cancelar</button>
            </div>
          `}
        </div>
      `;
      this.onlineBody.querySelector('#bt-need-team-send')?.addEventListener('click', () => {
        const selId = this.onlineBody.querySelector('#bt-need-team-sel')?.value;
        const picked = valid.find((t) => t.id === selId) || valid[0];
        if (!picked) return;
        this.online.status = 'connecting';
        this.online.statusMessage = 'Validando equipo con el anfitrión…';
        this._renderOnlineModal();
        const activeOnline = this._pendingOnlineTransport || this.transport;
        activeOnline?.submitTeam?.(packSets(picked.sets, picked.formatId));
      });
      this.onlineBody.querySelector('#bt-need-team-tb')?.addEventListener('click', () => {
        this._leaveOnlineRoom({ startBot: false });
        this._showTeamBuilder();
      });
      this.onlineBody.querySelector('#bt-need-team-cancel')?.addEventListener('click', () => {
        this._leaveOnlineRoom({ startBot: false });
      });
      return;
    }

    if (o.status === 'connected' || o.status === 'reconnecting') {
      const roleLabel = o.role === 'host' ? 'Anfitrión (p1)' : 'Invitado (p2)';
      const foeName = this._foeDisplayName();
      const sTxt = this._seriesScoreText(o.series);
      this.onlineBody.innerHTML = `
        <div class="bt-online-status-card">
          <div class="bt-online-st-hd">
            <span class="bt-online-dot ${o.status === 'connected' ? 'on' : 'wait'}"></span>
            <b>${o.status === 'connected' ? 'Conectado' : 'Reconectando'} · Sala ${esc(o.roomCode)}</b>
          </div>
          ${o.status === 'reconnecting' ? `<p class="mu">${esc(o.statusMessage || 'Esperando a que vuelva la conexión…')}</p>` : ''}
          <div class="bt-online-meta">
            <div><span class="mu">Tu rol</span><b>${esc(roleLabel)}</b></div>
            <div><span class="mu">Rival</span><b>${esc(foeName)}</b></div>
            <div><span class="mu">Formato</span><b>${esc(o.bestOf === 3 ? (sTxt || 'BO3') : (o.teamMode === 'custom' ? getFormatMeta(o.formatId).name : 'Aleatorio BO1'))}</b></div>
          </div>
          <p class="mu bt-music-note">Si recargas la página, puedes volver al mismo combate pulsando «Reanudar» o poniendo el código <b>${esc(o.roomCode)}</b>.</p>
          <div class="bt-code-actions">
            <button type="button" class="btn bt-btn-ghost" id="bt-copy-code">Copiar código</button>
            ${o.status === 'reconnecting' && o.role === 'guest' ? '<button type="button" class="btn on" id="bt-online-reconn">Reconectar ahora</button>' : ''}
            <button type="button" class="btn bt-btn-ghost" id="bt-online-leave">Salir de la sala</button>
          </div>
          ${this._copyFeedback ? `<div class="bt-copy-ok">${esc(this._copyFeedback)}</div>` : ''}
        </div>
      `;
      this.onlineBody.querySelector('#bt-copy-code')?.addEventListener('click', () => this._copyText(o.roomCode, 'Código'));
      this.onlineBody.querySelector('#bt-online-reconn')?.addEventListener('click', () => this.transport?.reconnectNow?.());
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
      this.onlineBody.querySelector('#bt-online-newroom')?.addEventListener('click', () => {
        const opts = this._buildOnlineCreateOpts();
        if (!opts) return;
        this._createOnlineRoom(this.trainerName || 'Anfitrión', opts);
      });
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
      <div class="bt-zen-online">
        <div class="bt-zen-onl-field">
          <label class="eyb" for="bt-trainer-name">Tu nombre</label>
          <input type="text" class="bt-online-input bt-zen-onl-name" id="bt-trainer-name" maxlength="20" value="${safeName}" placeholder="Tu nombre" autocomplete="nickname">
        </div>
        <button type="button" class="btn on bt-zen-onl-cta" id="bt-create-room">Crear sala privada</button>
        <div class="bt-zen-onl-or"><span>o únete con código</span></div>
        <form id="bt-join-form" class="bt-zen-onl-join">
          <input type="text" class="bt-online-input bt-code-input" id="bt-join-code" value="${prefill}" placeholder="Ej: K7M9P2" autocomplete="off" spellcheck="false" aria-label="Código de sala">
          <button type="submit" class="btn bt-zen-onl-join-btn" id="bt-join-room">Unirse</button>
        </form>
      </div>
    `;

    const nameInput = this.onlineBody.querySelector('#bt-trainer-name');
    const codeInput = this.onlineBody.querySelector('#bt-join-code');

    nameInput?.addEventListener('input', () => {
      this.trainerName = sanitizeTrainerName(nameInput.value, '');
    });

    this.onlineBody.querySelector('#bt-create-room')?.addEventListener('click', () => {
      const rawName = sanitizeTrainerName(nameInput?.value, '');
      const name = rawName || 'Anfitrión';
      this.trainerName = rawName;
      saveTrainerName(rawName);
      this._pendingJoinCode = '';
      const opts = this._buildOnlineCreateOpts();
      if (!opts) return;
      this._createOnlineRoom(name, opts);
    });

    this.onlineBody.querySelector('#bt-join-form')?.addEventListener('submit', (e) => {
      e.preventDefault();
      const rawName = sanitizeTrainerName(nameInput?.value, '');
      const name = rawName || 'Invitado';
      const code = normalizeRoomInput(codeInput?.value || '');
      if (!code) {
        this.online.error = 'Introduce un código válido de 4 a 12 caracteres (o pega el enlace de sala).';
        this._renderOnlineModal();
        return;
      }
      this.trainerName = rawName;
      saveTrainerName(rawName);
      this._pendingJoinCode = '';
      this._joinOnlineRoom(code, name);
    });

    if (this._pendingJoinCode) {
      nameInput?.focus();
    }
  }

  _applyResumedHistory({ side, hostName, guestName, roomCode, formatId, teamMode, bestOf, series, history, myChosen = false, opponentReady = false }) {
    this._resetOnlineMatchState(side, hostName, guestName, { formatId, teamMode, bestOf, series });
    this.online.roomCode = roomCode;
    for (const chunk of history || []) {
      if (!chunk) continue;
      this.state.applyLinesSilent(chunk.split('\n'));
    }
    this._lastCalloutEventCount = this._countEvents();
    this.waitingChoice = Boolean(this.state.waiting || myChosen);
    this.busy = this.waitingChoice;
    this._cancellingChoice = false;
    this.online.opponentReady = Boolean(opponentReady);
    if (this.state.ended) {
      this.waitingChoice = false;
      this.busy = false;
      this.music?.stop();
      this._syncAudioUi();
    } else if (this.state.started) {
      this._startBattleMusic();
    }
    this._syncToolbarUi();
    this._renderAll();
    this.stage?.pushCallout?.(`¡Sesión reanudada! (Sala ${roomCode})`, 'ev-tera');
  }

  _syncDynamicMusicMood(lines = []) {
    if (!this.music || !this.state?.started || this.state.ended) return;
    const s = this.state;
    const mySide = s.mySide || 'p1';
    const foeSide = mySide === 'p1' ? 'p2' : 'p1';
    const activeSlots = s.isDoubles() ? 2 : 1;
    const aliveCount = (sideId) => {
      const side = s.sides?.[sideId];
      if (!side) return 0;
      const total = side.totalPokemon || side.pokemon?.length || 0;
      const fainted = (side.pokemon || []).filter((p) => p?.fainted).length;
      return Math.max(0, total - fainted);
    };
    const myAlive = aliveCount(mySide);
    const foeAlive = aliveCount(foeSide);
    const anyFainted = (s.sides?.p1?.pokemon || []).some((p) => p?.fainted) || (s.sides?.p2?.pokemon || []).some((p) => p?.fainted);
    if (anyFainted && (myAlive <= activeSlots || foeAlive <= activeSlots)) {
      this._musicMood = 'chant';
      this.music.setBattleMood('chant');
      return;
    }
    const faintLine = lines.find((l) => l.startsWith('|faint|'));
    if (faintLine) {
      const isSelfFaint = faintLine.slice(7).startsWith(mySide);
      if (isSelfFaint) {
        this._musicMood = 'quiet';
        this.music.setBattleMood('quiet');
        return;
      }
      this._musicMood = 'chant';
      this.music.setBattleMood('chant');
      return;
    }
    const switchLines = lines.filter((l) => l.startsWith('|switch|') || l.startsWith('|drag|'));
    if (switchLines.length) {
      if (this._musicMood === 'quiet') {
        const selfSwitched = switchLines.some((l) => (l.split('|')[2] || '').startsWith(mySide));
        if (selfSwitched) {
          this._musicMood = 'normal';
          this.music.setBattleMood('normal');
        }
      } else if (this._musicMood === 'chant') {
        const foeSwitched = switchLines.some((l) => (l.split('|')[2] || '').startsWith(foeSide));
        if (foeSwitched) {
          this._musicMood = 'normal';
          this.music.setBattleMood('normal');
        }
      }
    }
  }

  _prepareBattleMusic() {
    this._musicStartedForBattle = false;
    this._musicMood = 'normal';
    this.music?.setBattleMood('normal');
    this.music?.stop();
    const desired = this.settings.music || 'random';
    if (this.music.getAvailableTrackIds().length) {
      const picked = this.music.resolveNextTrack(desired);
      this._pendingBattleTrackId = picked;
      void this.music.preloadTrack(picked);
    } else {
      this._pendingBattleTrackId = null;
      void this.music.ready.then(() => {
        if (this._destroyed || this._musicStartedForBattle) return;
        const picked = this.music.resolveNextTrack(this.settings.music || 'random');
        this._pendingBattleTrackId = picked;
        void this.music.preloadTrack(picked);
      });
    }
    this._syncAudioUi();
  }

  _startBattleMusic() {
    if (this._destroyed || this._musicStartedForBattle || !this.state?.started || this.state.ended) return;
    this._musicStartedForBattle = true;
    const desiredMusic = this.settings.music || 'random';
    const picked = this._pendingBattleTrackId || desiredMusic;
    this._pendingBattleTrackId = null;
    if (picked === 'random' || !this.music.hasSource(picked)) {
      this.music.playTrack('random');
    } else {
      this.music.playTrack(picked);
    }
    void this.music.ready.then(() => {
      if (this._destroyed || !this._musicStartedForBattle || !this.state?.started || this.state.ended) return;
      if (desiredMusic !== 'random' && this.music.hasSource(desiredMusic) && this.music.activeTrackId !== desiredMusic) {
        this.music.playTrack(desiredMusic);
      }
      if (this.settingsModal && !this.settingsModal.hidden) this._renderSettings();
    });
    this._syncAudioUi();
  }

  _resetOnlineMatchState(side, hostName, guestName, meta = null) {
    this._unsubState?.();
    this.turnQueue?.clear();
    this.tooltip.hide();

    if (meta) {
      if (meta.formatId) this.online.formatId = meta.formatId;
      if (meta.teamMode) this.online.teamMode = meta.teamMode;
      if (meta.bestOf) this.online.bestOf = meta.bestOf;
      if (meta.series) this.online.series = { ...meta.series };
    }

    if (this.settings.scenario === 'random') {
      this.activeScenarioId = pickRandomScenario(this.activeScenarioId);
      this.stage?.setScenario?.(this.activeScenarioId);
    }

    this._prepareBattleMusic();

    this.teraArmed = false;
    this.megaArmed = false;
    this._tpSelection = [];
    this.stage?.setPreviewSelection?.([], 0);
    this._dChoices = [];
    this._dSlot = 0;
    this._dPendingMove = null;
    this._dMegaSlot = null;
    this._dTeraSlot = null;
    this._dReqKey = '';
    this.busy = false;
    this.waitingChoice = false;
    this._cancellingChoice = false;
    this._lastMovesHtml = '';
    this.online.rematch = 'idle';
    this.online.opponentReady = false;
    this.online.hostName = hostName;
    this.online.guestName = guestName;
    this._lastCalloutEventCount = 0;
    this._logRenderedCount = 0;
    this._logLastTurn = -1;
    this._logNeedsRebuild = true;
    this.stage?.clearCallouts?.();

    this.state = new BattleState(side);
    this.state.sides.p1.name = hostName;
    this.state.sides.p2.name = guestName;
    this._unsubState = this.state.subscribe(() => {
      if (this._destroyed) return;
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

  _resumeOnlineSession(snapshot) {
    if (!snapshot?.roomCode) return;
    if (snapshot.role === 'host') {
      this._createOnlineRoom(snapshot.hostName || this.trainerName, {
        formatId: snapshot.formatId,
        teamMode: snapshot.teamMode,
        bestOf: snapshot.bestOf,
        resumeSnapshot: snapshot,
      });
    } else {
      this._joinOnlineRoom(snapshot.roomCode, snapshot.guestName || this.trainerName, {
        resumeSnapshot: snapshot,
      });
    }
  }

  _buildOnlineCallbacks(role, getTransport, isResume) {
    const isHost = role === 'host';
    const active = () => !this._destroyed && (this.transport === getTransport() || this._pendingOnlineTransport === getTransport());
    const promotePending = () => {
      const tr = getTransport();
      if (this._pendingOnlineTransport === tr) {
        this._unsubState?.();
        this.turnQueue?.clear();
        this.transport?.destroy({ intentional: false });
        this.transport = tr;
        this._pendingOnlineTransport = null;
        this.mode = 'online';
      }
    };
    return {
      onStatus: ({ status, roomCode, message }) => {
        if (!active()) return;
        this.online.status = status;
        this.online.statusMessage = message || '';
        if (roomCode) this.online.roomCode = roomCode;
        if (status === 'error' && message) this.online.error = message;
        if (status === 'connected' && this.screen === 'battle' && this.state) {
          this.stage?.pushCallout?.(message || (isHost ? 'Rival reconectado.' : 'Reconectado.'), 'ev-tera');
          this._renderDock();
        }
        this._syncToolbarUi();
        if (!this.onlineModal.hidden) this._renderOnlineModal();
      },
      onReady: ({ side, hostName, guestName, roomCode, formatId: fId, teamMode: tm, bestOf: bo, series }) => {
        if (!active()) return;
        promotePending();
        this.online.status = 'connected';
        this.online.roomCode = roomCode;
        this.online.error = '';
        if (!isHost) this._needTeamInfo = null;
        this._closeOnlineModal();
        this._enterBattleScreen();
        this._resetOnlineMatchState(side, hostName, guestName, { formatId: fId, teamMode: tm, bestOf: bo, series });
        this.stage?.pushCallout?.(`¡Conectado con ${isHost ? guestName : hostName}!`, 'ev-tera');
      },
      onResume: (payload) => {
        if (!active()) return;
        promotePending();
        this._closeOnlineModal();
        this._enterBattleScreen();
        this._applyResumedHistory(payload);
      },
      onReconnecting: (reason) => {
        if (!active()) return;
        this.online.status = 'reconnecting';
        const fallback = isHost ? 'Esperando reconexión del rival…' : 'Intentando reconectar…';
        this.online.statusMessage = reason || fallback;
        this.stage?.pushCallout?.(reason || (isHost ? 'El rival se desconectó temporalmente.' : 'Reconectando…'), 'ev-faint');
        this._syncToolbarUi();
        if (this.state) this._renderDock();
      },
      onChunk: (chunk) => {
        if (active()) this.turnQueue.enqueue(chunk);
      },
      onOpponentReady: () => {
        if (!active() || !this.state || this.state.ended) return;
        this.online.opponentReady = true;
        this._renderDock();
      },
      onOpponentUndo: () => {
        if (!active() || !this.state || this.state.ended) return;
        this.online.opponentReady = false;
        this._renderDock();
      },
      onCancelResult: ({ ok, stale, reason }) => {
        if (!active() || !this.state) return;
        this._cancellingChoice = false;
        if (ok) {
          this.waitingChoice = false;
          this.busy = this.turnQueue.isPlaying();
          this._resetDoublesTurn();
          this._tpSelection = [];
          this.stage?.setPreviewSelection?.([], 0);
          this._renderDock();
        } else if (!stale) {
          if (reason) this.stage?.pushCallout?.(reason, 'ev-miss');
          this._renderDock();
        }
      },
      onSeriesUpdate: (series) => {
        if (!active()) return;
        this.online.series = { ...series };
        this._syncToolbarUi();
        if (this.state) this._renderDock();
      },
      onRematchRequest: () => {
        if (!active()) return;
        this.online.rematch = 'rival-requested';
        this._renderDock();
      },
      onRematchStart: ({ hostName, guestName, series }) => {
        if (!active()) return;
        this._resetOnlineMatchState(isHost ? 'p1' : 'p2', hostName, guestName, { series });
        const label = this.online.bestOf === 3 && series?.game > 1
          ? `¡Comienza el Juego ${series.game}!`
          : '¡Comienza la revancha!';
        this.stage?.pushCallout?.(label, 'ev-tera');
      },
      onDisconnect: (reason) => {
        if (!active()) return;
        this._handleOnlineDisconnect(reason);
      },
      onError: (err) => {
        if (!active()) return;
        const tr = getTransport();
        const wasPending = this._pendingOnlineTransport === tr;
        this.online.status = 'error';
        this.online.error = err?.message || (isHost ? 'Error al crear la sala online.' : 'No se pudo conectar a la sala.');
        tr?.destroy({ intentional: isHost ? !isResume : false });
        if (wasPending) {
          this._pendingOnlineTransport = null;
        } else {
          this.transport = null;
        }
        this.mode = 'bot';
        this._syncToolbarUi();
        this._openOnlineModal();
      },
    };
  }

  _buildOnlineCreateOpts() {
    const o = this._lobbyOpts;
    const opts = {
      bestOf: o.onlineBestOf === 3 ? 3 : 1,
      teamMode: o.onlineTeamMode || 'random',
      formatId: o.onlineTeamMode === 'custom'
        ? o.onlineFormatId
        : (o.onlineRegulation || CHAMPIONS_REG_MD_ID),
      p1Team: null,
    };
    if (opts.teamMode === 'custom') {
      const onlineValidTeams = this._validTeamsForFormat(opts.formatId);
      const picked = onlineValidTeams.find((t) => t.id === o.onlineTeamId) || onlineValidTeams[0];
      if (!picked) {
        this.online.error = 'Crea o elige un equipo válido antes de abrir la sala.';
        this._renderOnlineModal();
        return null;
      }
      opts.p1Team = packSets(picked.sets, picked.formatId);
    }
    return opts;
  }

  _createOnlineRoom(name, opts = {}) {
    const keepBotAlive = this.mode === 'bot' && Boolean(this.transport) && this.screen === 'battle';
    this._pendingOnlineTransport?.destroy({ intentional: false });
    this._pendingOnlineTransport = null;
    if (!keepBotAlive) {
      this._unsubState?.();
      this.turnQueue?.clear();
      this.transport?.destroy({ intentional: false });
    }
    this.tooltip.hide();

    const bestOf = opts.bestOf === 3 ? 3 : 1;
    const teamMode = opts.teamMode || 'random';
    const formatId = opts.formatId || (teamMode === 'custom' ? 'gen9ou' : 'gen9randombattle');
    const isResume = Boolean(opts.resumeSnapshot);

    if (!keepBotAlive) {
      this.mode = 'online';
      this.waitingChoice = false;
      this._cancellingChoice = false;
    }
    this.online = {
      ...this._emptyOnlineState(),
      role: 'host',
      roomCode: opts.resumeSnapshot?.roomCode || '',
      status: isResume ? 'reconnecting' : 'creating',
      statusMessage: isResume ? `Reabriendo sala ${opts.resumeSnapshot.roomCode}…` : 'Creando sala privada…',
      hostName: name,
      formatId,
      teamMode,
      bestOf,
      series: opts.resumeSnapshot?.series
        ? { ...opts.resumeSnapshot.series }
        : { bestOf, game: 1, p1Wins: 0, p2Wins: 0, winnerSide: null },
    };
    this._syncToolbarUi();
    if (!isResume) this._openOnlineModal();

    let transport = null;
    transport = new OnlineHostTransport({
      formatId,
      teamMode,
      bestOf,
      p1Team: opts.p1Team || null,
      playerName: name,
      resumeSnapshot: opts.resumeSnapshot || null,
      ...this._buildOnlineCallbacks('host', () => transport, isResume),
    });
    if (keepBotAlive) this._pendingOnlineTransport = transport;
    else this.transport = transport;
    void transport.start();
  }

  _joinOnlineRoom(code, name, opts = {}) {
    const keepBotAlive = this.mode === 'bot' && Boolean(this.transport) && this.screen === 'battle';
    this._pendingOnlineTransport?.destroy({ intentional: false });
    this._pendingOnlineTransport = null;
    if (!keepBotAlive) {
      this._unsubState?.();
      this.turnQueue?.clear();
      this.transport?.destroy({ intentional: false });
    }
    this.tooltip.hide();

    const isResume = Boolean(opts.resumeSnapshot);
    const savedSession = !isResume ? loadOnlineSession() : null;
    const savedGuestSecret = savedSession?.role === 'guest' && savedSession.roomCode === code && savedSession.guestSecret
      ? savedSession.guestSecret
      : '';
    if (!keepBotAlive) {
      this.mode = 'online';
      this.waitingChoice = false;
      this._cancellingChoice = false;
    }
    this._needTeamInfo = null;
    this.online = {
      ...this._emptyOnlineState(),
      role: 'guest',
      roomCode: code,
      status: isResume ? 'reconnecting' : 'connecting',
      statusMessage: isResume ? `Reconectando con la sala ${code}…` : '',
      guestName: name,
      formatId: opts.resumeSnapshot?.formatId || 'gen9randombattle',
      teamMode: opts.resumeSnapshot?.teamMode || 'random',
      bestOf: opts.resumeSnapshot?.bestOf === 3 ? 3 : 1,
      series: opts.resumeSnapshot?.series
        ? { ...opts.resumeSnapshot.series }
        : { bestOf: 1, game: 1, p1Wins: 0, p2Wins: 0, winnerSide: null },
    };
    this._syncToolbarUi();
    this._openOnlineModal();

    let transport = null;
    transport = new OnlineGuestTransport({
      roomCode: code,
      playerName: name,
      guestSecret: savedGuestSecret,
      resumeSnapshot: opts.resumeSnapshot || null,
      ...this._buildOnlineCallbacks('guest', () => transport, isResume),
      onNeedTeam: (info) => {
        if (this._destroyed || (this.transport !== transport && this._pendingOnlineTransport !== transport)) return;
        this._needTeamInfo = info;
        this.online.status = 'need-team';
        this.online.formatId = info.formatId;
        this.online.teamMode = 'custom';
        this.online.bestOf = info.bestOf;
        this._syncToolbarUi();
        this._openOnlineModal();
      },
      onSyncState: ({ opponentReady, myChosen, reqSeq, hasPendingChoice }) => {
        if (this._destroyed || this.transport !== transport || !this.state || this.state.ended) return;
        const oppChanged = this.online.opponentReady !== Boolean(opponentReady);
        this.online.opponentReady = Boolean(opponentReady);
        if (this.turnQueue.isPlaying() || this._cancellingChoice || hasPendingChoice) {
          if (oppChanged) this._renderDock();
          return;
        }
        if (reqSeq != null && reqSeq === this.state.requestSeq && this.state.request && !this.state.request.wait) {
          if (this.waitingChoice && !myChosen) {
            this.waitingChoice = false;
            this.busy = false;
            this._resetDoublesTurn();
            this._renderDock();
            return;
          }
          if (!this.waitingChoice && myChosen) {
            this.waitingChoice = true;
            this.busy = true;
            this._renderDock();
            return;
          }
        }
        if (oppChanged) this._renderDock();
      },
    });
    if (keepBotAlive) this._pendingOnlineTransport = transport;
    else this.transport = transport;
    void transport.start();
  }

  _handleOnlineDisconnect(reason) {
    const nextReason = reason || 'El otro jugador se desconectó.';
    if (this.online.status === 'disconnected' && this.online.disconnectReason === nextReason) {
      return;
    }
    this.waitingChoice = false;
    this._cancellingChoice = false;
    this.busy = false;
    this.online.status = 'disconnected';
    this.online.disconnectReason = nextReason;
    this.online.intentionalLeave = Boolean(
      nextReason.includes('cerró la sala') || nextReason.includes('salió de la sala')
    );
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
    if (this._pendingOnlineTransport) {
      this._pendingOnlineTransport.destroy({ intentional: true });
      this._pendingOnlineTransport = null;
      this.online = this._emptyOnlineState();
      this._needTeamInfo = null;
      this._closeOnlineModal();
      this._syncToolbarUi();
      if (startBot) this._showLobby({ section: 'bot', intentional: true });
      return;
    }
    this.transport?.destroy({ intentional: true });
    this.transport = null;
    clearOnlineSession();
    this.mode = 'bot';
    this.waitingChoice = false;
    this._cancellingChoice = false;
    this._needTeamInfo = null;
    this.online = this._emptyOnlineState();
    this._closeOnlineModal();
    if (location.hash.startsWith('#/combate/')) {
      history.replaceState(null, '', '#/combate');
    }
    this._syncToolbarUi();
    if (startBot) {
      this._showLobby({ section: 'bot', intentional: true });
    } else {
      this._showLobby({ section: 'online', intentional: true });
    }
  }

  startNewBattle({ keepOnlineState = false } = {}) {
    this._unsubState?.();
    this.turnQueue?.clear();
    this._pendingOnlineTransport?.destroy({ intentional: false });
    this._pendingOnlineTransport = null;
    this.transport?.destroy();
    this.tooltip.hide();

    this.mode = 'bot';
    this.waitingChoice = false;
    this._cancellingChoice = false;
    this._lastMovesHtml = '';
    if (!keepOnlineState) {
      this.online = this._emptyOnlineState();
    }
    this._syncToolbarUi();

    if (this.settings.scenario === 'random') {
      this.activeScenarioId = pickRandomScenario(this.activeScenarioId);
      this.stage?.setScenario?.(this.activeScenarioId);
    }

    this._prepareBattleMusic();

    this.teraArmed = false;
    this.megaArmed = false;
    this._tpSelection = [];
    this.stage?.setPreviewSelection?.([], 0);
    this._dChoices = [];
    this._dSlot = 0;
    this._dPendingMove = null;
    this._dMegaSlot = null;
    this._dTeraSlot = null;
    this._dReqKey = '';
    this.busy = false;
    this._lastCalloutEventCount = 0;
    this._logRenderedCount = 0;
    this._logLastTurn = -1;
    this._logNeedsRebuild = true;
    this.stage?.clearCallouts?.();
    this.state = new BattleState('p1');
    this._unsubState = this.state.subscribe(() => {
      if (this._destroyed) return;
      this.busy = this.turnQueue.isPlaying();
      this._renderAll();
      const anims = this.state.consumeAnimEvents();
      if (anims.length) {
        this.stage?.triggerAnimations(anims, this.state.mySide);
        this._playAnimAudio(anims);
      }
    });

    const isCustomBot = this._botConfig?.teamMode === 'custom' && this._botConfig.p1Team;
    const botFormatId = this._botConfig?.formatId || 'gen9randombattle';
    const aiLevel = normalizeBotAi(this._botConfig?.aiLevel || this._lobbyOpts?.botAi);
    this.transport = new LocalBotTransport({
      formatId: botFormatId,
      aiLevel,
      p1Team: isCustomBot ? this._botConfig.p1Team : null,
      p2Team: isCustomBot ? buildBotOpponentTeam(botFormatId) : null,
      playerName: 'Tú',
      botName: botAiLabel(aiLevel),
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

  _moveNeedsTarget(target) {
    if (!this.state?.isDoubles() || !target) return false;
    return ['normal', 'any', 'adjacentFoe', 'adjacentAlly', 'adjacentAllyOrSelf'].includes(target);
  }

  _clearTouchArmed() {
    this._touchArmedKey = null;
    this.dockEl?.querySelectorAll('.touch-armed').forEach((el) => el.classList.remove('touch-armed'));
  }

  _resetDoublesTurn() {
    this._clearTouchArmed();
    this._dChoices = [];
    this._dSlot = 0;
    this._dPendingMove = null;
    this._dMegaSlot = null;
    this._dTeraSlot = null;
    this._dReqKey = '';
  }

  _usedSwitchSlots(excludeSlot = -1) {
    const used = new Set();
    for (let i = 0; i < this._dChoices.length; i++) {
      if (i === excludeSlot) continue;
      const m = /^switch\s+(\d+)/.exec(this._dChoices[i] || '');
      if (m) used.add(Number(m[1]));
    }
    return used;
  }

  _initDoublesTurnIfNeeded(req, myPokeList) {
    if (!this.state?.isDoubles() || !req || req.teamPreview || req.wait) return;
    const isForce = Boolean(req.forceSwitch);
    const key = `${this.state.requestSeq}|${isForce ? 'fs' : 'act'}|${this.state.turn}`;
    if (this._dReqKey === key && this._dChoices.length === 2) return;
    this._dReqKey = key;
    this._dPendingMove = null;
    this._dMegaSlot = null;
    this._dTeraSlot = null;
    this.megaArmed = false;
    this.teraArmed = false;
    this._dChoices = [null, null];

    if (isForce) {
      for (let i = 0; i < 2; i++) {
        if (!req.forceSwitch[i]) {
          this._dChoices[i] = 'pass';
          continue;
        }
        const isRev = Boolean(req.side?.pokemon?.[i]?.reviving);
        const hasValid = isRev
          ? myPokeList.some((p) => !p.active && p.fainted)
          : myPokeList.some((p, idx) => idx >= 2 && !p.fainted);
        if (!hasValid) this._dChoices[i] = 'pass';
      }
    } else if (Array.isArray(req.active)) {
      for (let i = 0; i < 2; i++) {
        const poke = myPokeList[i];
        const isCmd = Boolean(req.side?.pokemon?.[i]?.commanding || poke?.volatiles?.has?.('commanding'));
        if (!poke || poke.fainted || !req.active[i] || isCmd) {
          this._dChoices[i] = 'pass';
        }
      }
    }
    const nextIdx = this._dChoices.findIndex((c) => c === null);
    this._dSlot = nextIdx >= 0 ? nextIdx : 0;
  }

  _commitDoublesSlotChoice(slotIdx, choiceStr, { mega = false, tera = false } = {}) {
    this._dChoices[slotIdx] = choiceStr;
    if (mega) this._dMegaSlot = slotIdx;
    if (tera) this._dTeraSlot = slotIdx;
    this._dPendingMove = null;
    this.megaArmed = false;
    this.teraArmed = false;

    const req = this.state?.request;
    const myPokeList = this.state?.getMySide()?.pokemon || [];
    if (req?.forceSwitch) {
      const used = this._usedSwitchSlots();
      for (let i = 0; i < 2; i++) {
        if (this._dChoices[i] === null) {
          const isRev = Boolean(req.side?.pokemon?.[i]?.reviving);
          const canPick = isRev
            ? myPokeList.some((p, idx) => !p.active && p.fainted && !used.has(idx + 1))
            : myPokeList.some((p, idx) => idx >= 2 && !p.fainted && !used.has(idx + 1));
          if (!canPick) this._dChoices[i] = 'pass';
        }
      }
    }

    const nextIdx = this._dChoices.findIndex((c) => c === null);
    if (nextIdx >= 0) {
      this._dSlot = nextIdx;
      this.tooltip.hide();
      this._renderDock();
      return;
    }

    const fullChoice = this._dChoices.join(', ');
    this._resetDoublesTurn();
    this.busy = true;
    if (this.mode === 'online') this.waitingChoice = true;
    this.tooltip.hide();
    this._renderDock();
    this.transport?.sendChoice(fullChoice, this.state?.requestSeq);
  }

  _undoDoublesSlot() {
    if (!this.state?.isDoubles()) return;
    if (this._dPendingMove) {
      this._dPendingMove = null;
      this._renderDock();
      return;
    }
    for (let i = this._dSlot - 1; i >= 0; i--) {
      if (this._dChoices[i] && this._dChoices[i] !== 'pass') {
        this._dChoices[i] = null;
        if (this._dMegaSlot === i) this._dMegaSlot = null;
        if (this._dTeraSlot === i) this._dTeraSlot = null;
        this._dSlot = i;
        this.megaArmed = false;
        this.teraArmed = false;
        this._renderDock();
        return;
      }
    }
  }

  _handleDockClick(e) {
    if (!this.state || this.state.ended || this.busy || this.waitingChoice) return;
    if (this.mode === 'online' && this.online.status !== 'connected') return;

    const backBtn = e.target.closest('#bt-dbl-back');
    if (backBtn) {
      this._undoDoublesSlot();
      return;
    }

    const tgtCancel = e.target.closest('#bt-tgt-cancel');
    if (tgtCancel) {
      this._dPendingMove = null;
      this._renderDock();
      return;
    }

    const tgtBtn = e.target.closest('button[data-target-num]');
    if (tgtBtn && !tgtBtn.disabled && this._dPendingMove) {
      const targetNum = tgtBtn.dataset.targetNum;
      const { slot: moveSlot, slotIdx, mega, tera } = this._dPendingMove;
      const suffix = mega ? ' mega' : tera ? ' terastallize' : '';
      this._commitDoublesSlotChoice(slotIdx, `move ${moveSlot} ${targetNum}${suffix}`, { mega, tera });
      return;
    }

    const megaBtn = e.target.closest('#bt-mega-btn');
    if (megaBtn && !megaBtn.disabled) {
      this._clearTouchArmed();
      this.megaArmed = !this.megaArmed;
      if (this.megaArmed) this.teraArmed = false;
      this._renderDock();
      return;
    }

    const teraBtn = e.target.closest('#bt-tera-btn');
    if (teraBtn && !teraBtn.disabled) {
      this._clearTouchArmed();
      this.teraArmed = !this.teraArmed;
      if (this.teraArmed) this.megaArmed = false;
      this._renderDock();
      return;
    }

    const isDoubles = this.state.isDoubles();
    const curSlot = isDoubles ? this._dSlot : 0;
    const isTouch = this._lastPointerType === 'touch';

    const mvBtn = e.target.closest('button[data-move-slot]');
    if (mvBtn && !mvBtn.disabled) {
      const moveSlot = Number(mvBtn.dataset.moveSlot);
      if (isTouch) {
        const armKey = `mv:${curSlot}:${moveSlot}`;
        if (this._touchArmedKey !== armKey) {
          this._clearTouchArmed();
          this._touchArmedKey = armKey;
          mvBtn.classList.add('touch-armed');
          this.tooltip.showFor(mvBtn, true);
          return;
        }
        this._clearTouchArmed();
      }
      const mvId = mvBtn.dataset.tipId;
      const mv = Dex.moves.get(mvId);
      const useMega = this.megaArmed;
      const useTera = this.teraArmed;

      if (isDoubles) {
        const reqMove = this.state.request?.active?.[curSlot]?.moves?.[moveSlot - 1] || null;
        const reqTarget = reqMove?.target || null;
        if (this._moveNeedsTarget(reqTarget)) {
          this._dPendingMove = { slot: moveSlot, mvId, moveName: mv.name, target: reqTarget, slotIdx: curSlot, mega: useMega, tera: useTera };
          this.tooltip.hide();
          this._renderDock();
          return;
        }
        const suffix = useMega ? ' mega' : useTera ? ' terastallize' : '';
        this._commitDoublesSlotChoice(curSlot, `move ${moveSlot}${suffix}`, { mega: useMega, tera: useTera });
        return;
      }

      const suffix = useMega ? ' mega' : useTera ? ' terastallize' : '';
      const choice = `move ${moveSlot}${suffix}`;
      this.megaArmed = false;
      this.teraArmed = false;
      this.busy = true;
      if (this.mode === 'online') this.waitingChoice = true;
      this.tooltip.hide();
      this._renderDock();
      this.transport?.sendChoice(choice, this.state?.requestSeq);
      return;
    }

    const swBtn = e.target.closest('button[data-switch-slot]');
    if (swBtn && !swBtn.disabled) {
      const slot = swBtn.dataset.switchSlot;
      if (isTouch) {
        const armKey = `sw:${curSlot}:${slot}`;
        if (this._touchArmedKey !== armKey) {
          this._clearTouchArmed();
          this._touchArmedKey = armKey;
          swBtn.classList.add('touch-armed');
          this.tooltip.showFor(swBtn, true);
          return;
        }
        this._clearTouchArmed();
      }
      if (isDoubles) {
        this._commitDoublesSlotChoice(curSlot, `switch ${slot}`);
        return;
      }
      this.megaArmed = false;
      this.teraArmed = false;
      this.busy = true;
      if (this.mode === 'online') this.waitingChoice = true;
      this.tooltip.hide();
      this._renderDock();
      this.transport?.sendChoice(`switch ${slot}`, this.state?.requestSeq);
    }
  }

  _renderAll() {
    if (!this.state) return;
    this.forfeitBtn.disabled = this.state.ended || (this.mode === 'online' && this.online.status !== 'connected');
    this.stage?.render(this.state);
    this._renderDock();
    this._renderLog();
    this.tooltip?.refresh?.();
  }

  _renderActiveInfoStrip(slot = 0) {
    const selfAct = this.state.getMyActive(slot) || this.state.getMyActive(0);
    const isDoubles = this.state.isDoubles();
    const foes = isDoubles
      ? [this.state.getFoeActive(0), this.state.getFoeActive(1)].filter((p) => p && !p.fainted)
      : [this.state.getFoeActive(0)].filter(Boolean);
    const selfChips = [];
    const foeChips = [];

    if (selfAct) {
      if (selfAct.ability) {
        selfChips.push(
          `<span class="bt-info-chip self" tabindex="0" data-tip-kind="ability" data-tip-id="${esc(selfAct.abilityId)}">` +
          `<small>Tu habilidad</small><b>${esc(this.dex.abilityName(selfAct.ability))}</b></span>`
        );
      }
      if (selfAct.item) {
        selfChips.push(
          `<span class="bt-info-chip self" tabindex="0" data-tip-kind="item" data-tip-id="${esc(selfAct.itemId)}">` +
          `<small>Tu objeto</small><b>${esc(this.dex.itemName(selfAct.item))}</b></span>`
        );
      }
    }

    for (let i = 0; i < foes.length; i++) {
      const foeAct = foes[i];
      const prefix = isDoubles && foes.length > 1 ? `${this.dex.speciesName(foeAct.species)} · ` : '';
      foeChips.push(
        foeAct.ability
          ? `<span class="bt-info-chip foe" tabindex="0" data-tip-kind="ability" data-tip-id="${esc(foeAct.abilityId)}">` +
            `<small>${esc(prefix)}Hab. rival</small><b>${esc(this.dex.abilityName(foeAct.ability))}</b></span>`
          : `<span class="bt-info-chip foe dim" tabindex="0" data-tip-kind="pokemon" data-tip-side="${foeAct.side}" data-tip-species="${esc(foeAct.species)}">` +
            `<small>${esc(prefix)}Hab. rival</small><b>Sin revelar</b></span>`
      );
      foeChips.push(
        foeAct.item
          ? `<span class="bt-info-chip foe" tabindex="0" data-tip-kind="item" data-tip-id="${esc(foeAct.itemId)}">` +
            `<small>${esc(prefix)}Obj. rival</small><b>${esc(this.dex.itemName(foeAct.item))}</b></span>`
          : foeAct.itemConsumed && foeAct.lastItemAction
            ? `<span class="bt-info-chip foe dim" tabindex="0" data-tip-kind="item" data-tip-id="${esc(foeAct.lastItemAction.toLowerCase().replace(/[^a-z0-9]/g, ''))}">` +
              `<small>${esc(prefix)}Obj. rival</small><b>Usó ${esc(this.dex.itemName(foeAct.lastItemAction))}</b></span>`
            : `<span class="bt-info-chip foe dim" tabindex="0" data-tip-kind="pokemon" data-tip-side="${foeAct.side}" data-tip-species="${esc(foeAct.species)}">` +
              `<small>${esc(prefix)}Obj. rival</small><b>Sin revelar</b></span>`
      );
    }

    if (!selfChips.length && !foeChips.length) return '';
    return `<div class="bt-info-strip">` +
      (selfChips.length ? `<div class="bt-info-grp">${selfChips.join('')}</div>` : '') +
      (foeChips.length ? `<div class="bt-info-grp">${foeChips.join('')}</div>` : '') +
      `</div>`;
  }

  _uiSpriteImgHtml(speciesName, shiny = false, alt = '') {
    const key = `ui|${speciesName}|${shiny ? 1 : 0}`;
    const chain = this.dex.staticSpriteChain(speciesName, { shiny });
    const { src, rest } = resolveChainStart(chain, key, this._uiSpriteCache);
    return `<img src="${esc(src)}" data-skey="${esc(key)}" data-sfb="${esc(rest)}" alt="${esc(alt)}" loading="lazy">`;
  }

  _buildSwitchBarHtml(myPokeList, { forceSwitch = false, trapped = false, disabledAll = false, usedSlots = null, reviving = false } = {}) {
    if (!myPokeList?.length) return '';
    const switchBtns = myPokeList.map((p, idx) => {
      const esName = this.dex.speciesName(p.species);
      const imgHtml = this._uiSpriteImgHtml(p.species, p.shiny, '');
      const alreadyPicked = Boolean(usedSlots?.has(idx + 1));
      const canSwitch = reviving
        ? (!disabledAll && !alreadyPicked && !p.active && p.fainted)
        : (!disabledAll && !alreadyPicked && !p.active && !p.fainted && (forceSwitch || !trapped));
      const st = STATUS_ES[p.status];
      return `
        <button type="button"
                class="bt-sw-btn${p.active ? ' active' : ''}${p.fainted ? ' fnt' : ''}"
                data-switch-slot="${idx + 1}"
                data-tip-kind="pokemon"
                data-tip-side="${esc(p.side)}"
                data-tip-slot="${idx}"
                ${canSwitch ? '' : 'disabled'}>
          ${imgHtml}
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
    return `
      <div class="bt-dock-sec">
        <div class="bt-dock-hd">
          <span class="eyb">Equipo${reviving ? ' · Elige a quién revivir' : !disabledAll && trapped && !forceSwitch ? ' · Atrapado' : ''}</span>
        </div>
        <div class="bt-sw-grid">${switchBtns}</div>
      </div>
    `;
  }

  _renderDock() {
    if (!this.state) return;
    this._clearTouchArmed();
    const s = this.state;
    const req = s.request;
    const infoStrip = this._renderActiveInfoStrip();
    const myPokeList = s.getMySide()?.pokemon || [];

    if (this.mode === 'online' && this.online.status === 'reconnecting' && !s.ended) {
      this._lastWaitDockKey = '';
      const reconnBtn = this.online.role === 'guest'
        ? '<button type="button" class="btn on" id="bt-reconn-now">Reconectar ahora</button>'
        : '<button type="button" class="btn on" id="bt-reopen-room">Reabrir conexión</button>';
      this.dockEl.innerHTML = `
        ${infoStrip}
        <div class="bt-dock-primary">
          <div class="bt-end-card tie">
            <div>
              <h2>Esperando reconexión · Sala ${esc(this.online.roomCode)}</h2>
              <p class="mu">${esc(this.online.statusMessage || 'Se perdió temporalmente la conexión. El combate sigue guardado.')}</p>
            </div>
            <div class="bt-end-actions">
              ${reconnBtn}
              <button type="button" class="btn bt-btn-ghost" id="bt-reconn-leave">Salir de la sala</button>
            </div>
          </div>
        </div>
        <div class="bt-dock-team">${this._buildSwitchBarHtml(myPokeList, { disabledAll: true })}</div>
      `;
      this.dockEl.querySelector('#bt-reconn-now')?.addEventListener('click', () => this.transport?.reconnectNow?.());
      this.dockEl.querySelector('#bt-reopen-room')?.addEventListener('click', () => this.transport?.reopenRoom?.());
      this.dockEl.querySelector('#bt-reconn-leave')?.addEventListener('click', () => this._leaveOnlineRoom({ startBot: false }));
      bindSpriteFallbacks(this.dockEl, this._uiSpriteCache);
      return;
    }

    if (this.mode === 'online' && this.online.status === 'disconnected' && !s.ended) {
      this._lastWaitDockKey = '';
      const retryBtn = !this.online.intentionalLeave
        ? '<button type="button" class="btn on" id="bt-disc-retry">Reintentar reconectar</button>'
        : '';
      this.dockEl.innerHTML = `
        ${infoStrip}
        <div class="bt-dock-primary">
          <div class="bt-end-card lose">
            <div>
              <h2>Conexión perdida</h2>
              <p class="mu">${esc(this.online.disconnectReason || 'El otro jugador se desconectó de la sala.')}</p>
            </div>
            <div class="bt-end-actions">
              ${retryBtn}
              <button type="button" class="btn${retryBtn ? ' bt-btn-ghost' : ' on'}" id="bt-disc-lobby">Volver a Sala online</button>
              <button type="button" class="btn bt-btn-ghost" id="bt-disc-bot">Jugar vs Bot</button>
            </div>
          </div>
        </div>
        <div class="bt-dock-team">${this._buildSwitchBarHtml(myPokeList, { disabledAll: true })}</div>
      `;
      this.dockEl.querySelector('#bt-disc-retry')?.addEventListener('click', () => {
        if (this.online.role === 'host') {
          this.transport?.reopenRoom?.();
        } else {
          this.transport?.reconnectNow?.();
        }
      });
      this.dockEl.querySelector('#bt-disc-lobby')?.addEventListener('click', () => this._showLobby({ section: 'online', intentional: true }));
      this.dockEl.querySelector('#bt-disc-bot')?.addEventListener('click', () => this._leaveOnlineRoom({ startBot: true }));
      bindSpriteFallbacks(this.dockEl, this._uiSpriteCache);
      return;
    }

    if (s.ended) {
      this._lastWaitDockKey = '';
      const isWin = s.winnerSide === s.mySide;
      const isTie = s.winnerSide == null;
      const foeName = this._foeDisplayName();
      if (this.mode === 'online') {
        const disconnected = this.online.status !== 'connected';
        const ser = this.online.series || { bestOf: 1, game: 1, p1Wins: 0, p2Wins: 0, winnerSide: null };
        const isBo3 = this.online.bestOf === 3;
        const myWins = this.online.role === 'guest' ? (ser.p2Wins || 0) : (ser.p1Wins || 0);
        const foeWins = this.online.role === 'guest' ? (ser.p1Wins || 0) : (ser.p2Wins || 0);
        const seriesOver = Boolean(ser.winnerSide);
        const nextGame = (ser.game || 1) + 1;

        let heading = isTie ? '¡Empate!' : isWin ? '¡Victoria!' : 'Derrota';
        let bodyMsg = isTie
          ? 'El combate ha terminado en empate.'
          : isWin
            ? `Has derrotado a ${foeName}.`
            : `${s.winner || foeName} se ha llevado el combate.`;
        if (isBo3 && !seriesOver) {
          heading = isTie ? `Empate en Juego ${ser.game}` : isWin ? `¡Ganaste el Juego ${ser.game}!` : `Perdiste el Juego ${ser.game}`;
          bodyMsg = `Serie BO3: ${myWins}–${foeWins}.`;
        } else if (isBo3 && seriesOver) {
          const wonSeries = ser.winnerSide === s.mySide;
          heading = wonSeries ? `¡Campeón de la serie BO3!` : `Serie BO3 finalizada`;
          bodyMsg = wonSeries
            ? `Ganaste la serie a ${foeName} (${myWins}–${foeWins}).`
            : `${foeName} ganó la serie (${myWins}–${foeWins}).`;
        }

        const rematchLabel = this.online.rematch === 'requested'
          ? (isBo3 && !seriesOver ? `Esperando Juego ${nextGame}…` : 'Esperando revancha…')
          : this.online.rematch === 'rival-requested'
            ? (isBo3 && !seriesOver ? `Aceptar Juego ${nextGame}` : 'Aceptar revancha')
            : (isBo3 && !seriesOver ? `Listo para Juego ${nextGame}` : isBo3 ? 'Nueva serie BO3' : 'Pedir revancha');

        const rematchDisabled = disconnected || this.online.rematch === 'requested';
        const rivalNote = disconnected
          ? ` ${this.online.disconnectReason || 'El rival se desconectó.'}`
          : this.online.rematch === 'rival-requested'
            ? ` ${foeName} está listo.`
            : '';
        this.dockEl.innerHTML = `
          ${infoStrip}
          <div class="bt-dock-primary">
            <div class="bt-end-card ${isTie ? 'tie' : isWin ? 'win' : 'lose'}">
              <div>
                <h2>${esc(heading)}</h2>
                <p class="mu">${esc(bodyMsg)}${esc(rivalNote)}</p>
              </div>
              <div class="bt-end-actions">
                <button type="button" class="btn on" id="bt-rematch-btn" ${rematchDisabled ? 'disabled' : ''}>${esc(rematchLabel)}</button>
                <button type="button" class="btn bt-btn-ghost" id="bt-leave-online">Salir de la sala</button>
              </div>
            </div>
          </div>
          <div class="bt-dock-team">${this._buildSwitchBarHtml(myPokeList, { disabledAll: true })}</div>
        `;
        this.dockEl.querySelector('#bt-rematch-btn')?.addEventListener('click', () => {
          if (rematchDisabled) return;
          this.online.rematch = 'requested';
          this._renderDock();
          this.transport?.requestRematch();
        });
        this.dockEl.querySelector('#bt-leave-online')?.addEventListener('click', () => this._leaveOnlineRoom({ startBot: false }));
        bindSpriteFallbacks(this.dockEl, this._uiSpriteCache);
        return;
      }
      this.dockEl.innerHTML = `
        ${infoStrip}
        <div class="bt-dock-primary">
          <div class="bt-end-card ${isTie ? 'tie' : isWin ? 'win' : 'lose'}">
            <div>
              <h2>${isTie ? '¡Empate!' : isWin ? '¡Victoria!' : 'Derrota'}</h2>
              <p class="mu">${isTie ? 'El combate ha terminado en empate.' : isWin ? 'Has derrotado al Bot MiniDex.' : `${esc(s.winner)} se ha llevado el combate.`} Puedes repasar el registro de turnos a la derecha.</p>
            </div>
            <button type="button" class="btn on" id="bt-play-again">Jugar otro combate</button>
          </div>
        </div>
        <div class="bt-dock-team">${this._buildSwitchBarHtml(myPokeList, { disabledAll: true })}</div>
      `;
      this.dockEl.querySelector('#bt-play-again')?.addEventListener('click', () => this.startNewBattle());
      bindSpriteFallbacks(this.dockEl, this._uiSpriteCache);
      return;
    }

    if (!req || s.waiting || this.busy || this.waitingChoice) {
      if (s.error) {
        this.dockEl.innerHTML = `
          ${infoStrip}
          <div class="bt-dock-primary">
            <div class="bt-end-card lose">
              <div>
                <h2>Error en el simulador</h2>
                <p class="mu">${esc(s.error)}</p>
              </div>
              <button type="button" class="btn on" id="bt-play-again">${this.mode === 'online' ? 'Salir de la sala' : 'Reintentar'}</button>
            </div>
          </div>
          <div class="bt-dock-team">${this._buildSwitchBarHtml(myPokeList, { disabledAll: true })}</div>
        `;
        this.dockEl.querySelector('#bt-play-again')?.addEventListener('click', () => {
          if (this.mode === 'online') this._leaveOnlineRoom({ startBot: false });
          else this.startNewBattle();
        });
        bindSpriteFallbacks(this.dockEl, this._uiSpriteCache);
        return;
      }
      const waitMsg = this.mode === 'online' && !this.turnQueue.isPlaying()
        ? (req ? `Esperando la jugada de ${esc(this._foeDisplayName())}…` : 'Preparando equipos online…')
        : 'Resolviendo turno…';
      const canCancel = this.mode === 'online'
        && this.online.status === 'connected'
        && this.waitingChoice
        && !this.turnQueue.isPlaying()
        && Boolean(req)
        && !req.wait
        && !req.noCancel;
      const cancelBtnHtml = canCancel
        ? `<button type="button" class="bt-cancel-btn" id="bt-cancel-choice" ${this._cancellingChoice ? 'disabled' : ''}>${this._cancellingChoice ? 'Cancelando…' : 'Cancelar'}</button>`
        : '';
      const waitDockKey = `${waitMsg}|${canCancel ? 1 : 0}|${this._cancellingChoice ? 1 : 0}|${infoStrip}|${myPokeList.map((p) => `${p.species}:${Math.round(p.hpPercent)}:${p.fainted ? 1 : 0}:${p.status || ''}`).join(',')}`;
      if (this._lastWaitDockKey === waitDockKey) return;
      this._lastWaitDockKey = waitDockKey;
      const primaryWaitHtml = this._lastMovesHtml
        ? `<div class="bt-moves-dimmed" aria-hidden="true" inert>${this._lastMovesHtml}</div><div class="bt-wait-pill"><span class="bt-dot"></span><span>${waitMsg}</span>${cancelBtnHtml}</div>`
        : `<div class="bt-wait"><span class="bt-dot"></span><span>${waitMsg}</span>${cancelBtnHtml}</div>`;
      this.dockEl.innerHTML = `
        ${infoStrip}
        <div class="bt-dock-primary bt-wait-slot">${primaryWaitHtml}</div>
        <div class="bt-dock-team">${this._buildSwitchBarHtml(myPokeList, { disabledAll: true })}</div>
      `;
      this.dockEl.querySelector('#bt-cancel-choice')?.addEventListener('click', () => {
        if (this._cancellingChoice) return;
        this._cancellingChoice = true;
        this._renderDock();
        this.transport?.cancelChoice?.(this.state?.requestSeq);
      });
      bindSpriteFallbacks(this.dockEl, this._uiSpriteCache);
      return;
    }
    this._lastWaitDockKey = '';

    if (req.teamPreview) {
      const pickCount = req.maxChosenTeamSize || s.pickedTeamSize || 0;
      const isMultiPick = pickCount > 0 && pickCount < myPokeList.length;
      const rivalReadyBadge = this.mode === 'online' && this.online.opponentReady
        ? `<span class="bt-rival-ready">${esc(this._foeDisplayName())} ya eligió</span>`
        : '';

      if (isMultiPick) {
        this._tpSelection = this._tpSelection.filter((slot) => slot >= 1 && slot <= myPokeList.length);
        const sel = this._tpSelection;
        this.stage?.setPreviewSelection?.(sel, pickCount);
        const myCardsHtml = myPokeList.map((p, idx) => {
          const slot = idx + 1;
          const orderIdx = sel.indexOf(slot);
          const isPicked = orderIdx >= 0;
          const fullAndUnpicked = sel.length >= pickCount && !isPicked;
          const name = this.dex.speciesName(p.species);
          const subTxt = isPicked
            ? (s.isDoubles()
                ? (orderIdx === 0 ? '1.º Izq.' : orderIdx === 1 ? '2.º Der.' : `${orderIdx + 1}.º`)
                : (orderIdx === 0 ? '1.º Inicial' : `${orderIdx + 1}.º`))
            : 'Elegir';
          return `
            <button type="button"
                    class="bt-tp-card bt-tp-pick${isPicked ? ' picked' : ''}${fullAndUnpicked ? ' dimmed' : ''}"
                    data-pick-slot="${slot}"
                    data-tip-kind="pokemon"
                    data-tip-side="${esc(p.side)}"
                    data-tip-slot="${idx}">
              ${isPicked ? `<span class="bt-tp-order">${orderIdx + 1}</span>` : ''}
              ${this._uiSpriteImgHtml(p.species, p.shiny, name)}
              <div class="bt-tp-card-info">
                <b>${esc(name)}</b>
                <small>${subTxt}</small>
              </div>
            </button>
          `;
        }).join('');
        this.dockEl.innerHTML = `
          <div class="bt-dock-primary">
            <div class="bt-tp-wrap">
              <div class="bt-tp-head">
                <span class="eyb">Vista previa · Elige ${pickCount} de ${myPokeList.length} Pokémon en orden ${rivalReadyBadge}</span>
                <div class="bt-tp-actions">
                  <button type="button" class="btn bt-btn-ghost" id="bt-tp-clear" ${sel.length ? '' : 'disabled'}>Limpiar</button>
                  <button type="button" class="btn on" id="bt-tp-confirm" ${sel.length === pickCount ? '' : 'disabled'}>Confirmar equipo (${sel.length}/${pickCount})</button>
                </div>
              </div>
              <section class="bt-tp-panel self">
                <header class="bt-tp-panel-hd">
                  <b>Tu equipo</b>
                  <span class="bt-tp-panel-tag self">Elige ${pickCount} (${sel.length}/${pickCount})</span>
                </header>
                <div class="bt-tp-grid">${myCardsHtml}</div>
              </section>
            </div>
          </div>
        `;
        this.dockEl.querySelectorAll('[data-pick-slot]').forEach((btn) => {
          btn.addEventListener('click', () => {
            const slot = Number(btn.dataset.pickSlot) || 1;
            const pos = this._tpSelection.indexOf(slot);
            if (pos >= 0) {
              this._tpSelection.splice(pos, 1);
            } else if (this._tpSelection.length < pickCount) {
              this._tpSelection.push(slot);
            }
            this.stage?.setPreviewSelection?.(this._tpSelection, pickCount);
            this._renderDock();
          });
        });
        this.dockEl.querySelector('#bt-tp-clear')?.addEventListener('click', () => {
          this._tpSelection = [];
          this.stage?.setPreviewSelection?.([], pickCount);
          this._renderDock();
        });
        this.dockEl.querySelector('#bt-tp-confirm')?.addEventListener('click', () => {
          if (this._tpSelection.length !== pickCount) return;
          const choice = `team ${this._tpSelection.join('')}`;
          this._tpSelection = [];
          this.stage?.setPreviewSelection?.([], 0);
          this.busy = true;
          if (this.mode === 'online') this.waitingChoice = true;
          this.tooltip.hide();
          this._renderDock();
          this.transport?.sendChoice(choice, this.state?.requestSeq);
        });
        bindSpriteFallbacks(this.dockEl, this._uiSpriteCache);
        return;
      }

      this.stage?.setPreviewSelection?.([], 0);
      const myCardsHtml = myPokeList.map((p, idx) => {
        const name = this.dex.speciesName(p.species);
        return `
          <button type="button" class="bt-tp-card bt-tp-pick" data-lead-slot="${idx + 1}" data-tip-kind="pokemon" data-tip-side="${p.side}" data-tip-slot="${idx}">
            ${this._uiSpriteImgHtml(p.species, p.shiny, name)}
            <div class="bt-tp-card-info">
              <b>${esc(name)}</b>
              <small>Sacar 1.º</small>
            </div>
          </button>
        `;
      }).join('');
      this.dockEl.innerHTML = `
        <div class="bt-dock-primary">
          <div class="bt-tp-wrap">
            <div class="bt-tp-head">
              <span class="eyb">Vista previa del equipo · Elige tu Pokémon inicial ${rivalReadyBadge}</span>
            </div>
            <section class="bt-tp-panel self">
              <header class="bt-tp-panel-hd">
                <b>Tu equipo</b>
                <span class="bt-tp-panel-tag self">Elige tu inicial</span>
              </header>
              <div class="bt-tp-grid">${myCardsHtml}</div>
            </section>
          </div>
        </div>
      `;
      this.dockEl.querySelectorAll('[data-lead-slot]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const lead = Number(btn.dataset.leadSlot) || 1;
          const total = myPokeList.length || 6;
          const order = [lead];
          for (let i = 1; i <= total; i++) if (i !== lead) order.push(i);
          this.busy = true;
          if (this.mode === 'online') this.waitingChoice = true;
          this.tooltip.hide();
          this._renderDock();
          this.transport?.sendChoice(`team ${order.join('')}`, this.state?.requestSeq);
        });
      });
      bindSpriteFallbacks(this.dockEl, this._uiSpriteCache);
      return;
    }

    const isDoubles = s.isDoubles();
    if (isDoubles) {
      this._initDoublesTurnIfNeeded(req, myPokeList);
    }
    const curSlot = isDoubles ? this._dSlot : 0;
    const forceSwitch = isDoubles ? Boolean(req.forceSwitch?.[curSlot]) : Boolean(req.forceSwitch?.[0]);
    const activeReq = req.active?.[curSlot] || null;
    const trapped = Boolean(activeReq?.trapped);
    const selfAct = s.getMyActive(curSlot) || myPokeList[curSlot] || null;
    const isReviving = Boolean(forceSwitch && (req.side?.pokemon?.[curSlot]?.reviving || selfAct?.reviving));
    const foeAct = s.getFoeActive(0);
    const foeTypes = foeAct && !foeAct.fainted ? s.getEffectiveTypes(foeAct) : [];
    const canUndoDoubles = isDoubles && this._dChoices.some((c, i) => i < curSlot && c && c !== 'pass');
    const dblBackBtn = canUndoDoubles ? '<button type="button" class="bt-dbl-back" id="bt-dbl-back">← Volver</button>' : '';
    const dblStepHtml = isDoubles && selfAct
      ? `<span class="bt-dbl-step">` +
        `<span class="bt-dbl-badge">${curSlot + 1}/2 · ${esc(this.dex.speciesName(selfAct.species))} (${curSlot === 0 ? 'Izq.' : 'Der.'})</span>` +
        `</span>`
      : '';
    const usedSlots = isDoubles ? this._usedSwitchSlots(curSlot) : null;

    let movesHtml = '';
    if (isDoubles && this._dPendingMove) {
      const pm = this._dPendingMove;
      const mv = Dex.moves.get(pm.mvId);
      const [tName, tColor] = this.dex.typeInfo(mv.type);
      const targets = [];
      const addTarget = (num, poke, roleLabel, isAlly = false) => {
        if (!poke) return;
        const alive = !poke.fainted;
        const isCmd = alive && Boolean(poke.commanding || poke.volatiles?.has?.('commanding'));
        let effBadge = '';
        if (isCmd) {
          effBadge = '<span class="bt-cmd-pill">Intocable</span>';
        } else if (alive && !isAlly && mv.category !== 'Status' && (mv.basePower > 0 || Boolean(mv.basePowerCallback))) {
          const mult = this.dex.moveEffectiveness(mv, s.getEffectiveTypes(poke), selfAct);
          if (mult === 0) effBadge = '<span class="bt-eff eff-0">×0</span>';
          else if (mult >= 4) effBadge = '<span class="bt-eff eff-4">×4</span>';
          else if (mult >= 2) effBadge = '<span class="bt-eff eff-2">×2</span>';
          else if (mult <= 0.25) effBadge = '<span class="bt-eff eff-q">×¼</span>';
          else if (mult <= 0.5) effBadge = '<span class="bt-eff eff-h">×½</span>';
        }
        const subText = !alive
          ? `${roleLabel} · DEB`
          : isCmd
            ? `${roleLabel} · En ${this.dex.speciesName(poke.commandedTarget || 'Dondozo')} (no recibe ataques)`
            : `${roleLabel} · ${Math.round(poke.hpPercent)}% PS`;
        targets.push(`
          <button type="button" class="bt-target-btn${isAlly ? ' ally' : ''}${isCmd ? ' is-untargetable' : ''}" data-target-num="${num}" ${alive ? '' : 'disabled'}>
            ${this._uiSpriteImgHtml(poke.species, poke.shiny, '')}
            <div class="bt-target-tx">
              <b>${esc(this.dex.speciesName(poke.species))}</b>
              <small>${esc(subText)}</small>
            </div>
            ${effBadge}
          </button>
        `);
      };
      if (['normal', 'any', 'adjacentFoe'].includes(pm.target)) {
        addTarget('+1', s.getFoeActive(0), 'Rival Izq.', false);
        addTarget('+2', s.getFoeActive(1), 'Rival Der.', false);
      }
      if (['normal', 'any', 'adjacentAlly', 'adjacentAllyOrSelf'].includes(pm.target)) {
        const allySlot = curSlot === 0 ? 1 : 0;
        addTarget(`-${allySlot + 1}`, s.getMyActive(allySlot), 'Aliado', true);
      }
      if (pm.target === 'adjacentAllyOrSelf') {
        addTarget(`-${curSlot + 1}`, selfAct, 'Sí mismo', true);
      }
      movesHtml = `
        <div class="bt-dock-sec">
          <div class="bt-dock-hd">
            <div class="bt-dock-hd-left">
              <button type="button" class="bt-dbl-back" id="bt-tgt-cancel">← Cambiar ataque</button>
              <span class="eyb">Objetivo para <b style="color:${tColor}">${esc(this.dex.moveName(pm.mvId))}</b> (${esc(tName)}) ${dblStepHtml}</span>
            </div>
          </div>
          <div class="bt-target-grid">${targets.join('')}</div>
        </div>
      `;
    } else if (!forceSwitch && activeReq?.moves?.length) {
      const effPill = (mult, prefix = '', title = '') => {
        if (mult === 1) return '';
        let cls = '';
        let sym = '';
        if (mult === 0) { cls = 'eff-0'; sym = '×0'; }
        else if (mult >= 4) { cls = 'eff-4'; sym = '×4'; }
        else if (mult >= 2) { cls = 'eff-2'; sym = '×2'; }
        else if (mult <= 0.25) { cls = 'eff-q'; sym = '×¼'; }
        else if (mult <= 0.5) { cls = 'eff-h'; sym = '×½'; }
        else return '';
        return `<span class="bt-eff ${cls}"${title ? ` title="${esc(title)}"` : ''}>${prefix}${sym}</span>`;
      };

      const foe0 = s.getFoeActive(0);
      const foe1 = isDoubles ? s.getFoeActive(1) : null;
      const aliveFoe0 = foe0 && !foe0.fainted && !foe0.commanding ? foe0 : null;
      const aliveFoe1 = foe1 && !foe1.fainted && !foe1.commanding ? foe1 : null;

      const moveBtns = activeReq.moves.map((m, idx) => {
        const rawId = m.id || m.move || '';
        const mv = Dex.moves.get(rawId);
        const isRecharge = rawId === 'recharge' || mv.id === 'recharge';
        const moveType = mv.type || 'Normal';
        const moveCat = mv.category || 'Status';
        const [tName, tColor] = this.dex.typeInfo(moveType);
        const esName = isRecharge ? 'Recargar' : this.dex.moveName(mv.id || m.move);
        const disabled = Boolean(m.disabled) || m.pp === 0;
        let effBadge = '';
        const isDamaging = mv.exists && moveCat !== 'Status' && (mv.basePower > 0 || Boolean(mv.basePowerCallback));
        if (isDamaging) {
          if (isDoubles) {
            if (aliveFoe0 && aliveFoe1) {
              const m0 = this.dex.moveEffectiveness(mv, s.getEffectiveTypes(aliveFoe0), selfAct);
              const m1 = this.dex.moveEffectiveness(mv, s.getEffectiveTypes(aliveFoe1), selfAct);
              if (m0 === m1) {
                effBadge = effPill(m0, '', 'vs ambos rivales');
              } else {
                const p0 = effPill(m0, 'I ', `vs ${this.dex.speciesName(aliveFoe0.species)}`);
                const p1 = effPill(m1, 'D ', `vs ${this.dex.speciesName(aliveFoe1.species)}`);
                if (p0 || p1) effBadge = `<span class="bt-mv-eff-row">${p0}${p1}</span>`;
              }
            } else if (aliveFoe0) {
              effBadge = effPill(this.dex.moveEffectiveness(mv, s.getEffectiveTypes(aliveFoe0), selfAct));
            } else if (aliveFoe1) {
              effBadge = effPill(this.dex.moveEffectiveness(mv, s.getEffectiveTypes(aliveFoe1), selfAct));
            }
          } else if (foeTypes.length) {
            effBadge = effPill(this.dex.moveEffectiveness(mv, foeTypes, selfAct));
          }
        }
        const ppLabel = m.pp != null && m.maxpp != null
          ? `${m.pp}/${m.maxpp} PP`
          : (isRecharge ? 'Turno de recarga' : '—');
        const moveTarget = m.target || mv.target || '';
        const tgtMeta = MOVE_TARGET_ES[moveTarget];
        const tgtCls = tgtMeta
          ? (tgtMeta.kind === 'all' && isDoubles ? ' warn' : (tgtMeta.kind === 'spread' || tgtMeta.kind === 'all') ? ' spread' : '')
          : '';
        const tgtBadge = tgtMeta
          ? `<span class="bt-mv-tgt${tgtCls}" title="Blanco · ${esc(tgtMeta.full)}">${esc(tgtMeta.short)}</span>`
          : '';
        return `
          <button type="button"
                  class="bt-mv-btn"
                  data-move-slot="${idx + 1}"
                  data-tip-kind="move"
                  data-tip-id="${esc(mv.id || rawId)}"
                  data-tip-target="${esc(moveTarget)}"
                  style="--tc:${tColor}"
                  ${disabled ? 'disabled' : ''}>
            <div class="bt-mv-top">
              <b>${esc(esName)}</b>
              ${effBadge}
            </div>
            <div class="bt-mv-meta">
              <span class="bt-mv-tp"><i style="background:${tColor}"></i>${esc(tName)}</span>
              <span class="bt-mv-cat">${this.bridge?.ic?.(moveCat.toLowerCase(), 12) || ''} ${esc(CAT_ES[moveCat] || moveCat)}</span>
              <span class="bt-mv-pw">${mv.basePower ? `Pot. ${mv.basePower}` : '—'}</span>
              ${tgtBadge}
              <span class="bt-mv-pp">${esc(ppLabel)}</span>
            </div>
          </button>
        `;
      }).join('');

      const megaBtn = activeReq.canMegaEvo && (!isDoubles || this._dMegaSlot === null)
        ? (() => {
            const target = selfAct ? getMegaTargetForSet(selfAct.species, selfAct.item) : null;
            const label = target ? this.dex.speciesName(target.name) : 'Mega';
            return `
              <button type="button"
                      id="bt-mega-btn"
                      class="bt-mega-btn${this.megaArmed ? ' on' : ''}"
                      aria-pressed="${this.megaArmed ? 'true' : 'false'}">
                <span>✦ Megaevolucionar</span>
                <b>${esc(label)}</b>
              </button>
            `;
          })()
        : '';

      const teraType = activeReq.canTerastallize;
      const teraBtn = teraType && (!isDoubles || this._dTeraSlot === null)
        ? (() => {
            const [tn, tc] = this.dex.typeInfo(teraType);
            return `
              <button type="button"
                      id="bt-tera-btn"
                      class="bt-tera-btn${this.teraArmed ? ' on' : ''}"
                      aria-pressed="${this.teraArmed ? 'true' : 'false'}"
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

      const gimmicksHtml = (megaBtn && teraBtn)
        ? `<div class="bt-gimmick-btns">${megaBtn}${teraBtn}</div>`
        : (megaBtn || teraBtn);

      movesHtml = `
        <div class="bt-dock-sec">
          <div class="bt-dock-hd">
            <div class="bt-dock-hd-left">
              ${dblBackBtn}
              <span class="eyb">Elige un movimiento ${dblStepHtml} ${rivalReadyBadge}</span>
            </div>
            ${gimmicksHtml}
          </div>
          <div class="bt-mv-grid-btn">${moveBtns}</div>
        </div>
      `;
      this._lastMovesHtml = movesHtml;
    } else if (forceSwitch) {
      this._lastMovesHtml = '';
      const rivalReadyBadge = this.mode === 'online' && this.online.opponentReady
        ? `<span class="bt-rival-ready">${esc(this._foeDisplayName())} ya eligió jugada</span>`
        : '';
      movesHtml = isReviving
        ? `
        <div class="bt-force-banner">
          <div class="bt-force-hd">
            ${dblBackBtn}
            <b>Plegaria Vital · Elige un Pokémon para revivir ${dblStepHtml} ${rivalReadyBadge}</b>
          </div>
          <span>Selecciona un compañero debilitado del equipo para devolverlo al combate con la mitad de sus PS.</span>
        </div>
      `
        : `
        <div class="bt-force-banner">
          <div class="bt-force-hd">
            ${dblBackBtn}
            <b>Debes cambiar de Pokémon ${dblStepHtml} ${rivalReadyBadge}</b>
          </div>
          <span>Selecciona un compañero disponible para entrar al combate.</span>
        </div>
      `;
    }

    const activeInfo = isDoubles ? this._renderActiveInfoStrip(curSlot) : infoStrip;
    this.dockEl.innerHTML = `
      ${activeInfo}
      <div class="bt-dock-primary">${movesHtml}</div>
      <div class="bt-dock-team">${this._buildSwitchBarHtml(myPokeList, { forceSwitch, trapped, usedSlots, reviving: isReviving })}</div>
    `;
    bindSpriteFallbacks(this.dockEl, this._uiSpriteCache);
  }

  _renderLog() {
    if (!this.state || !this.logBody) return;
    let totalEvents = 0;
    for (const bucket of this.state.turns) totalEvents += bucket.events.length;

    if (!this._logNeedsRebuild && totalEvents === this._logRenderedCount) {
      if (this.logCntEl) this.logCntEl.textContent = String(this.state.turn || 0);
      return;
    }

    const wasNearBottom =
      this.logBody.scrollHeight - this.logBody.scrollTop - this.logBody.clientHeight < 90;

    if (!this._logNeedsRebuild && totalEvents > this._logRenderedCount && this._logRenderedCount > 0) {
      const htmlParts = [];
      let seen = 0;
      let lastTurn = this._logLastTurn;
      for (const bucket of this.state.turns) {
        if (!bucket.events.length) continue;
        if (seen + bucket.events.length <= this._logRenderedCount) {
          seen += bucket.events.length;
          continue;
        }
        const startIdx = Math.max(0, this._logRenderedCount - seen);
        const turnParts = [];
        for (let i = startIdx; i < bucket.events.length; i++) {
          const formatted = formatEvent(bucket.events[i], this.dex, this.state.mySide);
          if (formatted) turnParts.push(`<div class="bt-log-line ${formatted.cls}">${formatted.html}</div>`);
        }
        seen += bucket.events.length;
        if (turnParts.length) {
          if (bucket.turn !== lastTurn) {
            htmlParts.push(bucket.turn > 0
              ? `<div class="bt-turn-sep"><span>Turno ${bucket.turn}</span></div>`
              : '<div class="bt-turn-sep start"><span>Inicio del combate</span></div>');
            lastTurn = bucket.turn;
          }
          htmlParts.push(...turnParts);
        }
      }
      if (htmlParts.length) {
        this.logBody.querySelector('.bt-log-empty')?.remove();
        this.logBody.insertAdjacentHTML('beforeend', htmlParts.join(''));
      }
      this._logRenderedCount = totalEvents;
      this._logLastTurn = lastTurn;
      if (this.logCntEl) this.logCntEl.textContent = String(this.state.turn || 0);
      if (wasNearBottom || totalEvents < 6) {
        this.logBody.scrollTop = this.logBody.scrollHeight;
      }
      return;
    }

    const htmlParts = [];
    let lastTurn = -1;
    let eventCount = 0;

    for (const bucket of this.state.turns) {
      if (!bucket.events.length) continue;
      const turnParts = [];
      for (const ev of bucket.events) {
        const formatted = formatEvent(ev, this.dex, this.state.mySide);
        if (!formatted) continue;
        eventCount += 1;
        turnParts.push(`<div class="bt-log-line ${formatted.cls}">${formatted.html}</div>`);
      }
      if (turnParts.length) {
        htmlParts.push(bucket.turn > 0
          ? `<div class="bt-turn-sep"><span>Turno ${bucket.turn}</span></div>`
          : '<div class="bt-turn-sep start"><span>Inicio del combate</span></div>');
        htmlParts.push(...turnParts);
        lastTurn = bucket.turn;
      }
    }

    this.logBody.innerHTML = htmlParts.length
      ? htmlParts.join('')
      : '<p class="mu bt-log-empty">Aquí aparecerá todo lo que ocurra en cada turno.</p>';

    this._logRenderedCount = totalEvents;
    this._logLastTurn = lastTurn;
    this._logNeedsRebuild = false;

    if (this.logCntEl) this.logCntEl.textContent = String(this.state.turn || 0);

    if (wasNearBottom || eventCount < 6) {
      this.logBody.scrollTop = this.logBody.scrollHeight;
    }
  }

  _playAnimAudio(anims) {
    if (!this.sfx) return;
    const bigHit = anims.some((ev) => ev.kind === 'crit' || ev.kind === 'supereffective');
    for (const ev of anims) {
      if (ev.kind === 'switch') {
        this.sfx.playBallPop(120);
        this.sfx.playCry(ev.species, this.dex, 180);
      } else if (ev.kind === 'damage') {
        this.sfx.playHit(bigHit ? 'super' : 'normal');
      } else if (ev.kind === 'heal') {
        this.sfx.playHeal();
      } else if (ev.kind === 'boost' || ev.kind === 'unboost') {
        this.sfx.playBoost(ev.kind === 'boost');
      } else if (ev.kind === 'mega') {
        this.sfx.playMega();
        this.sfx.playCry(ev.species, this.dex, 260);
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

    this._pendingOnlineTransport?.destroy({ intentional: false });
    this._pendingOnlineTransport = null;
    this.transport?.destroy({ intentional: false });
    this._tbView?.destroy();
    this.music?.destroy();
    this.sfx?.destroy();
    this.tooltip?.destroy();
    this.stage?.destroy();
    this.container.innerHTML = '';
  }
}
