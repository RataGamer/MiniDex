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
import { esc, hpColor, effInfo, genderBadgeHtml, isDamagingMove, itemIconHtml, liveMove, moveEffHtml, moveMultiplier, nameWithoutGender } from './utils.js';
import { TurnQueue } from '../engine/TurnQueue.js';
import { SpanishDex, CAT_ES, STATUS_ES, MOVE_TARGET_ES, WEATHER_ES, TERRAIN_ES, STAT_SHORT_ES } from '../i18n/SpanishDex.js';
import { fieldTipAttrs } from '../i18n/fieldInfo.js';
import { formatEvent, formatTurnLog } from './LogFormatter.js';
import { Stage2D, formatTurns } from './Stage2D.js';
import { typeColor, typeIconSvg } from './typeIcons.js';
import { scenarioForTrack } from './backdrops2d.js';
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
    name: 'Aleatoria',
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
      delete parsed.speed;
      delete parsed.effects2d;
      delete parsed.scenario;
      return { ...DEFAULT_SETTINGS, ...parsed };
    }
    for (const key of LEGACY_SETTINGS_KEYS) {
      const legacyRaw = localStorage.getItem(key);
      if (!legacyRaw) continue;
      const legacy = JSON.parse(legacyRaw);
      const migrated = {
        ...DEFAULT_SETTINGS,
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

const lineSvg = (d, size = 20) => `<svg width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const BACK_SVG = lineSvg('M10 6l-6 6 6 6M4 12h16', 18);
const EXIT_SVG = lineSvg('M10 4H4v16h6M9 12h11M16 8l4 4-4 4', 22);
const MENU_SVG = lineSvg('M4 7h16M4 12h16M4 17h16', 22);
const LOG_SVG = lineSvg('M5 4h14v16H5zM8 9h8M8 13h8M8 17h5');
const INFO_SVG = lineSvg('M12 11v6M12 7v.5M12 3a9 9 0 100 18 9 9 0 000-18z');
const FIGHT_SVG = lineSvg('M12 2l2.5 5.5L20 5l-2.5 5.5L22 13l-5.5 1.5L18 20l-5-3-3 5-1-6-6 1 4-4.5L3 8l6 1z', 52);
const SWAP_SVG = lineSvg('M3 12a9 9 0 0118 0M21 12a9 9 0 01-18 0M3 12h6M15 12h6M12 9a3 3 0 100 6 3 3 0 000-6', 52);

const menuSvg = (body) => `<svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${body}</svg>`;
const MENU_GEAR_SVG = menuSvg('<path fill="currentColor" fill-rule="evenodd" stroke-width="1.2" d="M10.10 4.64L10.22 1.35L13.78 1.35L13.90 4.64L15.86 5.45L18.27 3.21L20.79 5.73L18.55 8.14L19.36 10.10L22.65 10.22L22.65 13.78L19.36 13.90L18.55 15.86L20.79 18.27L18.27 20.79L15.86 18.55L13.90 19.36L13.78 22.65L10.22 22.65L10.10 19.36L8.14 18.55L5.73 20.79L3.21 18.27L5.45 15.86L4.64 13.90L1.35 13.78L1.35 10.22L4.64 10.10L5.45 8.14L3.21 5.73L5.73 3.21L8.14 5.45ZM12 8.4a3.6 3.6 0 100 7.2 3.6 3.6 0 000-7.2z"/>');
const MENU_ONLINE_SVG = menuSvg('<circle cx="12" cy="12" r="9.6"/><ellipse cx="12" cy="12" rx="4.2" ry="9.6"/><path d="M3.4 8.6h17.2M3.4 15.4h17.2"/>');
const MENU_FLAG_SVG = menuSvg('<path stroke-width="2.6" d="M5 3v18.5"/><path fill="currentColor" d="M5.5 4.2c4-2 7 2 13.5 0v9.6c-6.500 2-9.500-2-13.500 0z"/>');
const gimmickSvg = (cls, body) => `<svg class="${cls}" viewBox="-50 -50 100 100" aria-hidden="true">${body}</svg>`;
const GIMMICK_ART = {
  mega: gimmickSvg('bt-gim-ring', '<g fill="#ff7bf5"><circle cx="43.8" cy="-1.2" r="2.0" fill="#fff"/><circle cx="44.1" cy="6.3" r="0.8"/><circle cx="40.5" cy="8.5" r="0.8"/><circle cx="39.5" cy="14.2" r="0.5"/><circle cx="36.6" cy="21.7" r="0.6" fill="#fff"/><circle cx="31.3" cy="26.5" r="1.3"/><circle cx="25.1" cy="27.5" r="0.5"/><circle cx="24.3" cy="38.7" r="0.7"/><circle cx="22.0" cy="37.4" r="1.1" fill="#fff"/><circle cx="16.4" cy="40.0" r="2.4" fill="#fff"/><circle cx="7.3" cy="39.4" r="0.5"/><circle cx="5.9" cy="43.6" r="0.6"/><circle cx="-3.8" cy="40.1" r="0.9" fill="#fff"/><circle cx="-8.4" cy="42.0" r="0.7"/><circle cx="-15.6" cy="38.4" r="0.9"/><circle cx="-18.7" cy="35.8" r="1.2"/><circle cx="-24.5" cy="32.3" r="0.6" fill="#fff"/><circle cx="-32.3" cy="35.5" r="1.1"/><circle cx="-30.7" cy="27.8" r="2.4" fill="#fff"/><circle cx="-36.8" cy="20.4" r="0.9"/><circle cx="-38.2" cy="14.1" r="1.0" fill="#fff"/><circle cx="-43.6" cy="11.6" r="0.8"/><circle cx="-44.2" cy="3.8" r="1.0"/><circle cx="-41.1" cy="2.7" r="1.0"/><circle cx="-45.5" cy="-7.3" r="0.7" fill="#fff"/><circle cx="-40.5" cy="-10.6" r="1.0"/><circle cx="-38.4" cy="-13.5" r="0.5"/><circle cx="-37.5" cy="-19.5" r="2.5" fill="#fff"/><circle cx="-34.0" cy="-24.7" r="1.2" fill="#fff"/><circle cx="-32.1" cy="-30.3" r="0.8"/><circle cx="-25.7" cy="-37.0" r="1.2"/><circle cx="-19.2" cy="-34.3" r="0.8"/><circle cx="-16.4" cy="-43.1" r="0.6" fill="#fff"/><circle cx="-9.6" cy="-37.1" r="0.6"/><circle cx="-4.2" cy="-38.8" r="0.7"/><circle cx="-0.3" cy="-42.3" r="0.8"/><circle cx="6.8" cy="-36.4" r="2.5" fill="#fff"/><circle cx="13.4" cy="-37.5" r="1.0"/><circle cx="22.5" cy="-40.7" r="1.1"/><circle cx="27.1" cy="-34.1" r="1.1"/><circle cx="27.6" cy="-30.5" r="1.0" fill="#fff"/><circle cx="31.2" cy="-29.0" r="0.5"/><circle cx="35.8" cy="-24.0" r="0.5"/><circle cx="38.7" cy="-20.4" r="0.6"/><circle cx="39.4" cy="-13.6" r="1.2" fill="#fff"/><circle cx="42.1" cy="-5.0" r="2.0" fill="#fff"/></g>')
    + gimmickSvg('bt-gim-ic', '<defs><linearGradient id="bt-gim-mega" x1="0" y1="0" x2=".7" y2="1"><stop offset=".15" stop-color="#f0ff5c"/><stop offset=".65" stop-color="#8df3ff"/></linearGradient></defs><path fill="#17335e" transform="scale(1.65)" d="M3.2-15.4C-6-14.8-13-9-13-3.4C-13 1.5-9 3.5-6 6C-3 8.6-1 11.5-.8 15.4C7 15.4 13 10 13 4C13-1 9-3.5 6.2-6C3.6-8.3 2.6-11.5 3.2-15.4Z"/><path fill="url(#bt-gim-mega)" fill-rule="evenodd" transform="scale(1.65)" d="M3.2-15.4C-6-14.8-13-9-13-3.4C-13 1.5-9 3.5-6 6C-3 8.6-1 11.5-.8 15.4C7 15.4 13 10 13 4C13-1 9-3.5 6.2-6C3.6-8.3 2.6-11.5 3.2-15.4ZM-5.6-9.7L-2.4-11.4L-.4-7.5ZM-8.4-7.2L1.2-4.1L6.4.5L3.8 1L-8.6-4.3ZM8.4 7.2L-1.2 4.1L-6.4-.5L-9.4-1.4L8.8 4.4ZM5.6 9.7L2.4 11.4L.4 7.5Z"/>'),
  tera: gimmickSvg('bt-gim-ring', '<g><g transform="translate(34.0 -2.7) rotate(62) scale(0.87)"><path d="M0-5.5L4-1.5L2.5 4.5L-2.5 4.5L-4-1.5Z"/><path class="lit" d="M0-5.5L4-1.5L0 0L-4-1.5Z"/></g><g transform="translate(30.9 17.2) rotate(245) scale(1.24)"><path d="M0-5.5L4-1.5L2.5 4.5L-2.5 4.5L-4-1.5Z"/><path class="lit" d="M0-5.5L4-1.5L0 0L-4-1.5Z"/></g><g transform="translate(10.0 30.2) rotate(175) scale(0.71)"><path d="M0-5.5L4-1.5L2.5 4.5L-2.5 4.5L-4-1.5Z"/><path class="lit" d="M0-5.5L4-1.5L0 0L-4-1.5Z"/></g><g transform="translate(-13.4 32.7) rotate(264) scale(1.07)"><path d="M0-5.5L4-1.5L2.5 4.5L-2.5 4.5L-4-1.5Z"/><path class="lit" d="M0-5.5L4-1.5L0 0L-4-1.5Z"/></g><g transform="translate(-28.2 27.8) rotate(75) scale(0.97)"><path d="M0-5.5L4-1.5L2.5 4.5L-2.5 4.5L-4-1.5Z"/><path class="lit" d="M0-5.5L4-1.5L0 0L-4-1.5Z"/></g><g transform="translate(-39.2 -2.3) rotate(152) scale(1.10)"><path d="M0-5.5L4-1.5L2.5 4.5L-2.5 4.5L-4-1.5Z"/><path class="lit" d="M0-5.5L4-1.5L0 0L-4-1.5Z"/></g><g transform="translate(-27.6 -27.2) rotate(133) scale(1.07)"><path d="M0-5.5L4-1.5L2.5 4.5L-2.5 4.5L-4-1.5Z"/><path class="lit" d="M0-5.5L4-1.5L0 0L-4-1.5Z"/></g><g transform="translate(-11.9 -37.3) rotate(114) scale(0.86)"><path d="M0-5.5L4-1.5L2.5 4.5L-2.5 4.5L-4-1.5Z"/><path class="lit" d="M0-5.5L4-1.5L0 0L-4-1.5Z"/></g><g transform="translate(12.1 -36.0) rotate(114) scale(0.85)"><path d="M0-5.5L4-1.5L2.5 4.5L-2.5 4.5L-4-1.5Z"/><path class="lit" d="M0-5.5L4-1.5L0 0L-4-1.5Z"/></g><g transform="translate(31.6 -21.3) rotate(99) scale(1.10)"><path d="M0-5.5L4-1.5L2.5 4.5L-2.5 4.5L-4-1.5Z"/><path class="lit" d="M0-5.5L4-1.5L0 0L-4-1.5Z"/></g></g>')
    + gimmickSvg('bt-gim-ic', '<path fill="#0c7a56" transform="scale(1.25)" d="M0 -24.7L3.2 -12.7L7.6 -9.2L16.3 -12.2L9.6 -4.7L9.6 4.8L16.3 12.1L7.6 9L3.2 12.7L0 24.7L-3.2 12.7L-7.6 9L-16.3 12.1L-9.6 4.8L-9.6 -4.7L-16.3 -12.2L-7.6 -9.2L-3.2 -12.7Z"/><path fill="#fff" fill-rule="evenodd" transform="scale(1.25)" d="M0 -24.7L3.2 -12.7L7.6 -9.2L16.3 -12.2L9.6 -4.7L9.6 4.8L16.3 12.1L7.6 9L3.2 12.7L0 24.7L-3.2 12.7L-7.6 9L-16.3 12.1L-9.6 4.8L-9.6 -4.7L-16.3 -12.2L-7.6 -9.2L-3.2 -12.7ZM0 -8.2L4 -5.7L4 5.3L0 8.3L-4 5.3L-4 -5.7Z"/>'),
};
const GIMMICK_SPARKS = gimmickSvg('bt-gim-sparks', '<g transform="rotate(-5)"><path style="--d:0.00s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g><g transform="rotate(18)"><path style="--d:1.43s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g><g transform="rotate(49)"><path style="--d:1.06s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g><g transform="rotate(70)"><path style="--d:0.69s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g><g transform="rotate(94)"><path style="--d:0.32s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g><g transform="rotate(127)"><path style="--d:1.75s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g><g transform="rotate(163)"><path style="--d:1.38s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g><g transform="rotate(186)"><path style="--d:1.01s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g><g transform="rotate(211)"><path style="--d:0.64s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g><g transform="rotate(226)"><path style="--d:0.27s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g><g transform="rotate(258)"><path style="--d:1.70s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g><g transform="rotate(278)"><path style="--d:1.33s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g><g transform="rotate(302)"><path style="--d:0.96s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g><g transform="rotate(326)"><path style="--d:0.59s" d="M0-3.4L.9-.9L3.4 0L.9.9L0 3.4L-.9.9L-3.4 0L-.9-.9Z"/></g>');
const gimmickBtnHtml = (kind, label, detail, on, color = '') => `
  <button type="button" id="bt-${kind}-btn" class="bt-gim bt-${kind}-btn${on ? ' on' : ''}" aria-pressed="${on}" aria-label="${esc([label, detail].filter(Boolean).join(': '))}"${color ? ` style="--tc:${color}"` : ''}>
    <span class="bt-gim-orb"><i class="bt-gim-rays"></i>${GIMMICK_ART[kind]}${GIMMICK_SPARKS}</span>
    <span class="bt-gim-tx"><b data-tx="${esc(label)}">${esc(label)}</b><small>${esc(detail)}</small></span>
  </button>
`;
const MODE_TABS = [
  ['online', 'Online', menuSvg('<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>')],
  ['bot', 'IA', menuSvg('<path d="M14.5 17.5 3 6V3h3l11.5 11.5M13 19l6-6M16 16l4 4M19 21l2-2M14.5 6.5 18 3h3v3l-3.5 3.5M5 14l4 4M7 17l-3 3M3 19l2 2"/>')],
  ['equipos', 'Equipos', menuSvg('<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>')],
];
const GEAR_SVG = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>';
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
    this._lastWaitDockKey = '';
    this._drawer = '';
    this._dockView = 'cmd';
    this._dockViewKey = '';
    this._teamSel = null;
    this._dLabels = [];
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
    this._logNeedsRebuild = true;

    this.settings = loadSettings();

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
    }
    if (this._pendingJoinCode) {
      if (this.trainerName || loadOnlineSession()?.roomCode === this._pendingJoinCode) {
        this._joinByCode(this._pendingJoinCode, this.trainerName);
      } else {
        this._openOnlineModal();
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
        <nav class="bt-modes" aria-label="Modo de combate">
          <div class="bt-zen-seg">
            ${MODE_TABS.map(([id, label, icon]) => `<button type="button" data-mode="${id}">${icon}<span>${label}</span></button>`).join('')}
            <button type="button" class="bt-modes-gear" id="bt-lobby-settings" aria-haspopup="dialog" aria-label="Ajustes" title="Ajustes">${GEAR_SVG}</button>
          </div>
        </nav>
        <section class="bt-lobby" id="bt-lobby"></section>
        <section class="bt-tb-screen" id="bt-teambuilder" hidden></section>

        <div class="bt-battle-screen" id="bt-battle-screen" hidden>
          <div class="bt-layout">
            <section class="bt-main-col" id="bt-main-panel" aria-label="Combate">
              <div class="bt-stage-host" id="bt-stage-host"></div>
              <div class="bt-dock" id="bt-dock"></div>
            </section>
          </div>

          <header class="bt-toolbar">
            <div class="bt-brand">
            <div class="bt-quick">
              <span class="bt-logo" role="img" aria-label="MiniDex"><b>Mini</b><i>Dex</i></span>
              <button type="button" class="bt-tb-back" id="bt-back-lobby" aria-label="Volver a la configuración" title="Volver">${EXIT_SVG}</button>
              <button type="button" id="bt-menu-btn" data-drawer="menu" aria-label="Menú del combate" title="Menú" aria-expanded="false" aria-controls="bt-menu">${MENU_SVG}</button>
              <button type="button" class="bt-mute-btn" id="bt-mute-btn" aria-label="Silenciar todo"></button>
            </div>
            <div class="bt-menu" id="bt-menu" hidden>
              <div class="bt-menu-in">
                <label class="bt-menu-vol"><span>Música</span><output id="bt-vol-pct"></output><input type="range" id="bt-vol-slider" min="0" max="100" step="1" aria-label="Volumen de la música"></label>
                <button type="button" id="bt-settings-btn" aria-haspopup="dialog">${MENU_GEAR_SVG}<span>Ajustes</span></button>
                <button type="button" id="bt-online-btn" aria-haspopup="dialog">${MENU_ONLINE_SVG}<span>Online</span></button>
                <button type="button" class="danger" id="bt-forfeit">${MENU_FLAG_SVG}<span>Rendirse</span></button>
              </div>
            </div>
            <div class="bt-brand-info"><h1 id="bt-title">Gen 9 Individual 6v6</h1><span class="bt-turn-pill"></span></div>
            </div>
            <div class="bt-side-btns">
              <button type="button" data-drawer="info" aria-label="Información de combate" aria-expanded="false" aria-controls="bt-info-panel"><i>${INFO_SVG}</i><span>Info. combate</span></button>
              <button type="button" data-drawer="log" aria-label="Registro de turnos" aria-expanded="false" aria-controls="bt-log-panel"><i>${LOG_SVG}</i><span>Registro</span></button>
            </div>
          </header>

          <aside class="bt-drawer" id="bt-info-panel" aria-label="Información de combate" hidden>
            <div class="bt-drawer-hd"><h2>Info. de combate</h2><button type="button" data-drawer-close aria-label="Cerrar información">×</button></div>
            <div class="bt-info-body" id="bt-info-body"></div>
          </aside>
          <aside class="bt-drawer" id="bt-log-panel" aria-label="Registro de combate" hidden>
            <div class="bt-drawer-hd"><h2>Registro</h2><button type="button" data-drawer-close aria-label="Cerrar registro">×</button></div>
            <div class="bt-log-body" id="bt-log-body" role="log" aria-live="off"></div>
          </aside>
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
          Proyecto de fans sin ánimo de lucro, no afiliado a Nintendo, Creatures Inc., GAME FREAK inc. ni The Pokémon Company. Motor: <a href="https://github.com/pkmn/ps" target="_blank" rel="noopener noreferrer">@pkmn/sim y @pkmn/randoms</a> (MIT). Online P2P: <a href="https://peerjs.com" target="_blank" rel="noopener noreferrer">PeerJS</a> (MIT). Audio: <a href="https://play.pokemonshowdown.com/" target="_blank" rel="noopener noreferrer">Pokémon Showdown</a>. Datos y sprites: <a href="https://pokeapi.co" target="_blank" rel="noopener noreferrer">PokéAPI</a>.
        </div>
      </div>
    `;

    this.lobbyEl = this.container.querySelector('#bt-lobby');
    this.tbEl = this.container.querySelector('#bt-teambuilder');
    this.battleScreenEl = this.container.querySelector('#bt-battle-screen');
    this.stageHost = this.container.querySelector('#bt-stage-host');
    this.dockEl = this.container.querySelector('#bt-dock');
    this.logBody = this.container.querySelector('#bt-log-body');
    this.infoBody = this.container.querySelector('#bt-info-body');
    this.titleEl = this.container.querySelector('#bt-title');
    this.onlineBtn = this.container.querySelector('#bt-online-btn');
    this.onlineModal = this.container.querySelector('#bt-online-modal');
    this.onlineBody = this.container.querySelector('#bt-online-body');
    this.forfeitBtn = this.container.querySelector('#bt-forfeit');
    this.settingsModal = this.container.querySelector('#bt-settings-modal');
    this.settingsBody = this.container.querySelector('#bt-settings-body');
    this.settingsTitle = this.container.querySelector('#bt-settings-title');
    this.muteBtn = this.container.querySelector('#bt-mute-btn');
    this.volSlider = this.container.querySelector('#bt-vol-slider');

    this._syncAudioUi();
    this._syncToolbarUi();

    this.container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.classList.contains('on')) return;
        const tabs = btn.closest('.bt-modes');
        const fromTop = tabs.getBoundingClientRect().top;
        this.lobbyEl.hidden = true;
        if (btn.dataset.mode === 'equipos') this._showTeamBuilder();
        else this._showLobby({ section: btn.dataset.mode });
        tabs.getAnimations().forEach((a) => a.cancel());
        const dy = fromTop - tabs.getBoundingClientRect().top;
        for (const el of [this.lobbyEl, this.tbEl]) el.style.setProperty('--menu-wait', Math.abs(dy) > 40 ? '.16s' : '0s');
        if (Math.abs(dy) < 1 || this._motionOff()) return;
        tabs.animate([{ transform: `translateY(${dy}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.22,1,.36,1)' });
      });
    });
    this.container.querySelector('#bt-lobby-settings')?.addEventListener('click', () => this._openSettings());
    this.container.querySelector('#bt-back-lobby')?.addEventListener('click', () => {
      this._showLobby({ section: this.mode === 'online' ? 'online' : 'bot', intentional: false });
    });

    this.muteBtn?.addEventListener('click', () => {
      const muted = !this._allMuted();
      this.settings.muted = muted;
      this.settings.sfxMuted = muted;
      saveSettings(this.settings);
      this.music.setMuted(muted);
      this.sfx.setMuted(muted);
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
      if (!openModal) {
        if (e.key === 'Escape' && this.screen === 'battle') this._handleBattleEscape();
        return;
      }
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

    this.forfeitBtn?.addEventListener('click', () => {
      if (!this.state || this.state.ended) return;
      if (this.mode === 'online' && this.online.status !== 'connected') return;
      this.transport?.forfeit();
    });

    this.battleScreenEl.addEventListener('click', (e) => {
      if (e.target.closest('[data-drawer-close]')) {
        this._setDrawer('');
        return;
      }
      const toggle = e.target.closest('[data-drawer]');
      if (toggle) {
        this._setDrawer(this._drawer === toggle.dataset.drawer ? '' : toggle.dataset.drawer);
      } else if (this._drawer === 'menu' && (!e.target.closest('.bt-menu') || e.target.closest('.bt-menu button'))) {
        this._setDrawer('');
      }
    });

    this.dockEl.addEventListener('pointerdown', (e) => {
      this._lastPointerType = e.pointerType || 'mouse';
      if (!e.target.closest('button[data-move-slot]')) {
        this._clearTouchArmed();
      }
    }, { capture: true });
    this.dockEl.addEventListener('click', (e) => this._handleDockClick(e));
  }

  _setDrawer(name) {
    const prev = this._drawer;
    this._drawer = name;
    const panels = { menu: '#bt-menu', info: '#bt-info-panel', log: '#bt-log-panel' };
    for (const [key, sel] of Object.entries(panels)) {
      const panel = this.battleScreenEl.querySelector(sel);
      if (panel) panel.hidden = key !== name;
      this.battleScreenEl.querySelector(`[data-drawer="${key}"]`)?.setAttribute('aria-expanded', key === name ? 'true' : 'false');
    }
    this.tooltip?.hide();
    if (name === 'log') this.logBody.scrollTop = this.logBody.scrollHeight;
    if (name) this.battleScreenEl.querySelector(`${panels[name]} [data-drawer-close]`)?.focus({ preventScroll: true });
    else if (prev) this.battleScreenEl.querySelector(`[data-drawer="${prev}"]`)?.focus({ preventScroll: true });
  }

  _handleBattleEscape() {
    if (this._drawer) {
      this._setDrawer('');
      return;
    }
    this.dockEl.querySelector('[data-nav="cmd"], #bt-tgt-cancel, #bt-dbl-back')?.click();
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

  _allMuted() {
    const { muted, volume, sfxMuted, sfxVolume } = this.settings;
    return (muted || volume <= 0) && (sfxMuted || sfxVolume <= 0);
  }

  _syncAudioUi() {
    if (!this.muteBtn || !this.volSlider) return;
    const muted = Boolean(this.settings.muted) || this.settings.volume <= 0;
    const volPct = Math.round((this.settings.volume ?? 0.1) * 100);
    const allMuted = this._allMuted();
    this.muteBtn.innerHTML = allMuted ? VOL_OFF_SVG : VOL_ON_SVG;
    this.muteBtn.classList.toggle('muted', allMuted);
    const activeMeta = this.music?.activeTrackId ? getTrackMeta(this.music.activeTrackId) : null;
    const trackLabel = activeMeta ? activeMeta.label : 'Sin pista';
    const gestureHint = this.music?.awaitingGesture ? ' (haz clic para iniciar audio)' : '';
    this.muteBtn.title = allMuted ? 'Activar sonido' : `Silenciar todo · ${trackLabel}${gestureHint}`;
    this.muteBtn.setAttribute('aria-label', allMuted ? 'Activar sonido' : 'Silenciar todo');
    this.volSlider.value = String(volPct);
    this.volSlider.style.setProperty('--v', `${volPct}%`);
    const volPctEl = this.container.querySelector('#bt-vol-pct');
    if (volPctEl) volPctEl.textContent = muted ? 'Silenciada' : `${volPct}%`;

    const setMute = this.settingsBody?.querySelector('#bt-set-mute');
    const setVol = this.settingsBody?.querySelector('#bt-set-vol');
    const setVolLbl = this.settingsBody?.querySelector('#bt-set-vol-lbl');
    if (setMute) {
      setMute.innerHTML = muted ? VOL_OFF_SVG : VOL_ON_SVG;
      setMute.classList.toggle('muted', muted);
      setMute.setAttribute('aria-label', muted ? 'Activar música' : 'Silenciar música');
    }
    if (setVol && document.activeElement !== setVol) setVol.value = String(volPct);
    setVol?.style.setProperty('--v', `${volPct}%`);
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
    setSfxVol?.style.setProperty('--v', `${sfxPct}%`);
    if (setSfxLbl) setSfxLbl.textContent = `${sfxPct}%`;
    const musicNow = this.settingsBody?.querySelector('#bs-music-now');
    if (musicNow) musicNow.textContent = activeMeta ? `Suena: ${activeMeta.label}` : '';
  }

  _initStage() {
    this.stage?.destroy();
    this.stage = new Stage2D(this.stageHost, this.dex);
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
    const inBattle = this.screen === 'battle';
    this.settingsModal.classList.toggle('in-battle', inBattle);
    this.settingsTitle.textContent = inBattle ? 'Ajustes' : 'Ajustes del combate';
    const scrollTop = this.settingsBody.querySelector('.bs-panel')?.scrollTop || 0;
    const focused = this.settingsBody.contains(document.activeElement) ? document.activeElement : null;
    const focusSel = focused?.dataset.track ? `[data-track="${focused.dataset.track}"]` : (focused?.id ? `#${focused.id}` : '');

    this.settingsBody.innerHTML = inBattle ? this._battleSettingsHtml() : this._lobbySettingsHtml();
    this._bindSettings();
    this._syncAudioUi();

    const panel = this.settingsBody.querySelector('.bs-panel');
    if (panel) panel.scrollTop = scrollTop;
    if (focusSel) this.settingsBody.querySelector(focusSel)?.focus({ preventScroll: true });
  }

  _battleSettingsHtml() {
    return `
      <div class="bs-panel">
        <section class="bs-sec bs-sound" aria-label="Sonido">${this._battleSoundHtml()}</section>
        <section class="bs-sec bs-music-sec" aria-labelledby="bs-music-h">${this._battleMusicHtml()}</section>
      </div>`;
  }

  _battleMusicHtml() {
    const randomOn = this.settings.music === 'random';
    const pill = (id, label, title) => {
      const on = this.settings.music === id;
      const ok = this.music.hasSource(id);
      return `<button type="button" class="bs-pill${on ? ' on' : ''}" data-track="${id}" aria-pressed="${on}" title="${esc(ok ? title : 'Sin archivo de audio')}" ${ok ? '' : 'disabled'}>${esc(label)}</button>`;
    };
    const rows = MUSIC_GROUPS.map((grp) => {
      const [gen, region] = grp.label.includes(' · ') ? grp.label.split(' · ') : ['', grp.label];
      const on = this.settings.music === grp.trainerId || (grp.gymId && this.settings.music === grp.gymId);
      return `
        <div class="bs-track${on ? ' on' : ''}">
          <span class="bs-gen">${gen ? esc(gen.replace('Gen ', '')) : '★'}</span>
          <b>${esc(region)}</b>
          <div class="bs-pills">
            ${pill(grp.trainerId, 'Entrenador', `Vs. Entrenador · ${region}`)}
            ${grp.gymId ? pill(grp.gymId, grp.gymLabel || 'Líder', grp.gymTitle) : ''}
          </div>
        </div>`;
    }).join('');
    return `
      <div class="bs-hd">
        <h3 id="bs-music-h">Música</h3>
        <small id="bs-music-now"></small>
        <button type="button" class="bs-pill${randomOn ? ' on' : ''}" data-track="random" aria-pressed="${randomOn}">Aleatoria</button>
      </div>
      <div class="bs-tracks">${rows}</div>`;
  }

  _battleSoundHtml() {
    const row = (name, key, label) => `
      <div class="bs-vol">
        <button type="button" class="bs-mute" id="bt-set-${key}mute"></button>
        <b>${name}</b>
        <input type="range" id="bt-set-${key}vol" min="0" max="100" step="1" aria-label="Volumen de ${name.toLowerCase()}">
        <output id="bt-set-${label}"></output>
      </div>`;
    return row('Música', '', 'vol-lbl') + row('Efectos y gritos', 'sfx-', 'sfx-lbl');
  }

  _lobbySettingsHtml() {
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

    return `
      <div class="bt-set-sec">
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
    `;
  }

  _bindSettings() {
    this.settingsBody.querySelectorAll('[data-track]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (btn.disabled) return;
        const next = btn.dataset.track;
        this.settings.music = next;
        this._pendingBattleTrackId = null;
        saveSettings(this.settings);
        this.music.playTrack(next);
        this._syncScenario(this.music.activeTrackId);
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
  }

  _syncToolbarUi() {
    if (!this.titleEl || !this.onlineBtn) return;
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
        this.onlineBtn.innerHTML = `${MENU_ONLINE_SVG}<span>Online</span>`;
      }
    } else {
      const botFmtId = this._botConfig?.formatId || 'gen9randombattle';
      const shortTitle = shortFormatTitle(botFmtId, this._botConfig?.teamMode);
      this.titleEl.textContent = shortTitle;
      this.onlineBtn.innerHTML = `${MENU_ONLINE_SVG}<span>Online</span>`;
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
    const logoFrom = this.bridge.logoBox();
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
    this._syncModeTabs('equipos');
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
    this.bridge.flyLogo(logoFrom);
  }

  _syncModeTabs(mode) {
    this.container.querySelectorAll('[data-mode]').forEach((btn) => {
      btn.classList.toggle('on', btn.dataset.mode === mode);
      btn.setAttribute('aria-current', btn.dataset.mode === mode ? 'page' : 'false');
    });
  }

  _showLobby({ intentional = false, section = null } = {}) {
    const logoFrom = this.bridge.logoBox();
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
    this._syncModeTabs(this.setupSection);
    if (this.battleScreenEl) this.battleScreenEl.hidden = true;
    if (this.lobbyEl) this.lobbyEl.hidden = false;
    this._syncToolbarUi();
    this._renderLobby();
    this.bridge.flyLogo(logoFrom);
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

    const renderRegSelector = (selectedId, dataAttr) => `
      <div class="bt-zen-body">
        ${REGULATION_GROUPS.map((g) => `
          <div class="bt-zen-row ${g.accent}" role="group" aria-label="${esc(g.title)}">
            <strong>${esc(g.title)}</strong>
            ${g.items.map((it, i) => `
              <button type="button" class="bt-zen-pill${selectedId === it.id ? ' on' : ''}" ${dataAttr}="${it.id}" aria-pressed="${selectedId === it.id ? 'true' : 'false'}">
                ${i ? 'Individual' : 'Dobles'}<em>${esc(it.badge)}</em>
              </button>
            `).join('')}
          </div>
        `).join('')}
      </div>
    `;

    const isBotSection = this.setupSection === 'bot';
    if (!getRegulationMeta(o.botRegulation)) o.botRegulation = CHAMPIONS_REG_MD_ID;
    if (!getRegulationMeta(o.onlineRegulation)) o.onlineRegulation = CHAMPIONS_REG_MD_ID;

    const teamSeg = (attr, mode) => `
      <div class="bt-zen-seg" role="group" aria-label="Equipo">
        <button type="button" ${attr}="random" class="${mode === 'random' ? 'on' : ''}" aria-pressed="${mode === 'random'}">Aleatorio</button>
        <button type="button" ${attr}="custom" class="${mode === 'custom' ? 'on' : ''}" aria-pressed="${mode === 'custom'}">Mi equipo</button>
      </div>
    `;

    const contentHtml = isBotSection
      ? `
        ${o.botTeamMode === 'random'
          ? renderRegSelector(o.botRegulation, 'data-bot-reg')
          : `
            <div class="bt-zen-body">
              ${botValidTeams.length
                ? `<select class="bt-zen-field" id="bt-lobby-bot-team" aria-label="Equipo para jugar contra la IA">${botTeamSelectOpts}</select>`
                : `<div class="bt-opt-empty">No tienes equipos válidos todavía. <button type="button" class="bt-inline-link" id="bt-lobby-bot-mk">Crear equipo</button></div>`
              }
            </div>
          `
        }
        <div class="bt-zen-opts">
          ${teamSeg('data-bot-tm', o.botTeamMode)}
          <div class="bt-zen-seg bt-ai-sw" role="radiogroup" aria-label="Nivel de IA">
            ${BOT_AI_OPTIONS.map((ai) => `
              <button type="button" data-bot-ai="${ai.id}" data-ai-tip="${esc(ai.desc)}" class="${o.botAi === ai.id ? 'on' : ''}" role="radio" aria-checked="${o.botAi === ai.id ? 'true' : 'false'}">${esc(ai.name)}</button>
            `).join('')}
          </div>
        </div>
        <button type="button" class="bt-zen-cta" id="bt-lobby-bot" ${o.botTeamMode === 'custom' && !botValidTeams.length ? 'disabled' : ''}>Jugar</button>
      `
      : `
        ${resumeHtml}
        ${inviteHtml}
        ${errHtml}
        <label class="bt-zen-field bt-zen-name"><span>Tu nombre</span><input type="text" id="bt-lobby-name" maxlength="20" value="${safeName}" autocomplete="nickname"></label>
        ${o.onlineTeamMode === 'random'
          ? renderRegSelector(o.onlineRegulation, 'data-onl-reg')
          : `
            <div class="bt-zen-body">
              <select class="bt-zen-field" id="bt-lobby-onl-fmt" aria-label="Formato de sala online">${fmtOpts}</select>
              ${onlineValidTeams.length
                ? `<select class="bt-zen-field" id="bt-lobby-onl-team" aria-label="Equipo para sala online">${onlineTeamSelectOpts}</select>`
                : `<div class="bt-opt-empty">Sin equipos válidos para ${esc(getFormatMeta(o.onlineFormatId).name)}. <button type="button" class="bt-inline-link" id="bt-lobby-onl-mk">Abrir creador</button></div>`
              }
            </div>
          `
        }
        <div class="bt-zen-opts">
          ${teamSeg('data-onl-tm', o.onlineTeamMode)}
          <div class="bt-zen-seg" role="group" aria-label="Partidas">
            <button type="button" data-onl-bo="1" class="${o.onlineBestOf === 1 ? 'on' : ''}" aria-pressed="${o.onlineBestOf === 1 ? 'true' : 'false'}">1 partida</button>
            <button type="button" data-onl-bo="3" class="${o.onlineBestOf === 3 ? 'on' : ''}" aria-pressed="${o.onlineBestOf === 3 ? 'true' : 'false'}">Mejor de 3</button>
          </div>
        </div>
        <button type="button" class="bt-zen-cta" id="bt-lobby-create" ${o.onlineTeamMode === 'custom' && !onlineValidTeams.length ? 'disabled' : ''}>Crear sala</button>
        <div class="bt-zen-or">o entra en la sala de un amigo</div>
        <form id="bt-lobby-join-form" class="bt-zen-join">
          <input type="text" class="bt-zen-field" id="bt-lobby-code" value="${prefill}" placeholder="Código de la sala" autocomplete="off" spellcheck="false" aria-label="Código de la sala">
          <button type="submit" class="bt-zen-pill" id="bt-lobby-join">Unirse</button>
        </form>
      `;

    this.lobbyEl.innerHTML = `<div class="bt-lobby-inner bt-zen-wrap">${contentHtml}</div>`;

    const nameInput = this.lobbyEl.querySelector('#bt-lobby-name');
    const codeInput = this.lobbyEl.querySelector('#bt-lobby-code');

    this.lobbyEl.querySelector('#bt-lobby-bot-mk')?.addEventListener('click', () => this._showTeamBuilder());
    this.lobbyEl.querySelector('#bt-lobby-onl-mk')?.addEventListener('click', () => this._showTeamBuilder());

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
      const code = normalizeRoomInput(codeInput?.value || '');
      if (!code) {
        this._lobbyError = 'Introduce un código válido de 4 a 12 caracteres (o pega el enlace de sala).';
        this._renderLobby();
        return;
      }
      this._joinByCode(code, nameInput?.value);
    });

    if (this._pendingJoinCode && !window.matchMedia?.('(hover: none), (pointer: coarse)').matches) {
      nameInput?.focus();
    }
  }

  _joinByCode(code, rawName) {
    this.trainerName = sanitizeTrainerName(rawName, '');
    saveTrainerName(this.trainerName);
    this._lobbyError = '';
    this._pendingJoinCode = '';
    const matching = loadOnlineSession();
    if (matching?.roomCode === code) this._resumeOnlineSession(matching);
    else this._joinOnlineRoom(code, this.trainerName || 'Invitado');
  }

  _openOnlineModal() {
    if (!this.onlineModal) return;
    this.tooltip.hide();
    this._captureModalFocus(this.onlineModal);
    this._renderOnlineModal();
    this.onlineModal.hidden = false;
    if (!window.matchMedia?.('(hover: none), (pointer: coarse)').matches) {
      this.onlineBody.querySelector('#bt-invite-name')?.focus();
    }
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
    this.onlineModal.classList.toggle('in-battle', this.screen === 'battle');
    const o = this.online;
    const safeName = esc(this.trainerName);
    const askName = o.status === 'idle' && Boolean(this._pendingJoinCode);
    this.onlineModal.querySelector('#bt-online-title').textContent = askName ? '¿Cómo te llamas?' : 'Salas privadas online';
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

    if (askName) {
      this.onlineBody.innerHTML = `
        <form id="bt-invite-form" class="bt-zen-online">
          <p>Te han invitado a la sala <b>${esc(this._pendingJoinCode)}</b>.</p>
          <input type="text" class="bt-online-input bt-zen-onl-name" id="bt-invite-name" maxlength="20" required placeholder="Tu nombre" autocomplete="nickname" aria-label="Tu nombre">
          <button type="submit" class="btn on bt-zen-onl-cta">Entrar al combate</button>
        </form>
      `;
      this.onlineBody.querySelector('#bt-invite-form').addEventListener('submit', (e) => {
        e.preventDefault();
        const input = this.onlineBody.querySelector('#bt-invite-name');
        if (!sanitizeTrainerName(input.value, '')) {
          input.value = '';
          input.reportValidity();
          return;
        }
        this._joinByCode(this._pendingJoinCode, input.value);
      });
      return;
    }

    const prefill = esc(o.role === 'guest' ? o.roomCode : '');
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
      const code = normalizeRoomInput(codeInput?.value || '');
      if (!code) {
        this.online.error = 'Introduce un código válido de 4 a 12 caracteres (o pega el enlace de sala).';
        this._renderOnlineModal();
        return;
      }
      this._joinByCode(code, nameInput?.value);
    });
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
    for (const line of lines) {
      if (!line.startsWith('|faint|')) continue;
      if (line.slice(7).startsWith(mySide)) this._faintMood = 'quiet';
      else this._faintMood ||= 'win';
    }
    const midTurn = Boolean(this._midTurn) && !lines.includes('|upkeep');
    this._midTurn = midTurn || lines.some((l) => l.startsWith('|turn|'));
    if (midTurn) return;
    const faintMood = this._faintMood;
    this._faintMood = null;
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
    if (anyFainted && (myAlive <= 1 || foeAlive <= 1)) {
      this._musicMood = 'chant';
      this.music.setBattleMood('chant');
      return;
    }
    if (faintMood) {
      this._musicMood = faintMood;
      this.music.setBattleMood(faintMood);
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
      } else if (this._musicMood === 'win') {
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
    this._midTurn = false;
    this._faintMood = null;
    this.music?.setBattleMood('normal');
    this.music?.stop();
    const desired = this.settings.music || 'random';
    if (this.music.getAvailableTrackIds().length) {
      const picked = this.music.resolveNextTrack(desired);
      this._pendingBattleTrackId = picked;
      this._syncScenario(picked);
      void this.music.preloadTrack(picked);
    } else {
      this._pendingBattleTrackId = null;
      void this.music.ready.then(() => {
        if (this._destroyed || this._musicStartedForBattle) return;
        const picked = this.music.resolveNextTrack(this.settings.music || 'random');
        this._pendingBattleTrackId = picked;
        this._syncScenario(picked);
        void this.music.preloadTrack(picked);
      });
    }
    this._syncAudioUi();
  }

  _syncScenario(trackId) {
    if (trackId) this.stage?.setScenario(scenarioForTrack(trackId));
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
    this._syncScenario(this.music.activeTrackId);
    void this.music.ready.then(() => {
      if (this._destroyed || !this._musicStartedForBattle || !this.state?.started || this.state.ended) return;
      if (desiredMusic !== 'random' && this.music.hasSource(desiredMusic) && this.music.activeTrackId !== desiredMusic) {
        this.music.playTrack(desiredMusic);
        this._syncScenario(desiredMusic);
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
    this.online.rematch = 'idle';
    this.online.opponentReady = false;
    this.online.hostName = hostName;
    this.online.guestName = guestName;
    this._lastCalloutEventCount = 0;
    this._logRenderedCount = 0;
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
    if (!keepOnlineState) {
      this.online = this._emptyOnlineState();
    }
    this._syncToolbarUi();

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
    this._dLabels = [];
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
    this._pairSel = null;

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
      const bench = myPokeList.filter((p, idx) => idx >= 2 && !p.fainted).length;
      const reviving = req.side?.pokemon?.slice(0, 2).some((p) => p?.reviving);
      if (bench >= 2 && !reviving && this._dChoices.every((c) => c === null)) this._pairSel = [];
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
    this._dLabels[slotIdx] = this._choiceLabel(slotIdx, choiceStr);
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

  _choiceLabel(slotIdx, choiceStr) {
    const s = this.state;
    const nameOf = (p) => (p ? this.dex.speciesName(p.species) : '');
    const who = nameOf(s.getMyActive(slotIdx));
    const sw = /^switch (\d+)/.exec(choiceStr);
    if (sw) return `${who}: cambio por ${nameOf(s.getMySide()?.pokemon?.[Number(sw[1]) - 1])}`;
    const mv = /^move (\d+)(?: ([+-]\d))?/.exec(choiceStr);
    if (!mv) return '';
    const reqMove = s.request?.active?.[slotIdx]?.moves?.[Number(mv[1]) - 1];
    const num = Number(mv[2]) || 0;
    const target = num > 0 ? s.getFoeActive(num - 1) : num < 0 ? s.getMyActive(-num - 1) : null;
    return `${who}: ${this.dex.moveName(reqMove?.id || reqMove?.move || '')}${target ? ` → ${nameOf(target)}` : ''}`;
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

  _motionOff() {
    return document.documentElement.classList.contains('no-gl')
      || Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
  }

  _toggleGimmick(btn) {
    const isMega = btn.id === 'bt-mega-btn';
    this.megaArmed = isMega && !this.megaArmed;
    this.teraArmed = !isMega && !this.teraArmed;
    this.dockEl.querySelectorAll('.bt-gim').forEach((el) => {
      const on = el.id === 'bt-mega-btn' ? this.megaArmed : this.teraArmed;
      el.classList.remove('press');
      el.classList.toggle('on', on);
      el.setAttribute('aria-pressed', String(on));
    });
    void btn.offsetWidth;
    btn.classList.add('press');
  }

  _clearDockEnter() {
    clearTimeout(this._dockEnterTimer);
    this._dockEnterTimer = null;
    if (this.dockEl) delete this.dockEl.dataset.enter;
  }

  _playDockEnter(kind) {
    this._clearDockEnter();
    if (this._motionOff()) return;
    this.dockEl.dataset.enter = kind;
    this._dockEnterTimer = setTimeout(() => {
      this._clearDockEnter();
      if (this._destroyed || !window.matchMedia?.('(hover: hover)').matches) return;
      const hovered = this.dockEl.querySelector('[data-tip-kind]:hover');
      if (hovered) this.tooltip.showFor(hovered, false);
    }, kind === 'sheet' ? 260 : 520);
  }

  _playDockExit(nav) {
    if (this._motionOff()) return;
    this.battleScreenEl.querySelectorAll('.bt-dock-ghost').forEach((el) => el.remove());
    const cmds = this.dockEl.dataset.view === 'cmd' ? this.dockEl.querySelector('.bt-cmds') : null;
    if (!cmds) return;
    const r = cmds.getBoundingClientRect();
    const ghost = cmds.cloneNode(true);
    ghost.classList.add('bt-dock-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    ghost.style.left = `${r.left}px`;
    ghost.style.top = `${r.top}px`;
    ghost.style.width = `${r.width}px`;
    ghost.querySelectorAll('[data-nav]').forEach((btn) => {
      btn.classList.toggle('hit', btn.dataset.nav === nav.dataset.nav);
      btn.removeAttribute('data-nav');
    });
    this.battleScreenEl.append(ghost);
    setTimeout(() => ghost.remove(), 560);
  }

  _handleDockClick(e) {
    if (!this.state || this.state.ended || this.busy || this.waitingChoice) return;
    if (this.mode === 'online' && this.online.status !== 'connected') return;

    const nav = e.target.closest('button[data-nav]');
    if (nav) {
      this._playDockExit(nav);
      this._dockView = nav.dataset.nav;
      this._teamSel = null;
      this.tooltip.hide();
      this._renderDock();
      if (e.detail === 0) this.dockEl.querySelector('button:not([disabled])')?.focus({ preventScroll: true });
      return;
    }

    const teamSel = e.target.closest('button[data-team-sel]');
    if (teamSel) {
      this._teamSel = Number(teamSel.dataset.teamSel);
      const picked = this.state.getMySide()?.pokemon?.[this._teamSel];
      if (this._pairSel && this._teamSel >= 2 && !picked?.fainted) {
        const slot = this._teamSel + 1;
        this._pairSel = this._pairSel.includes(slot)
          ? this._pairSel.filter((n) => n !== slot)
          : [...this._pairSel.slice(0, 1), slot];
      }
      this.tooltip.hide();
      this._renderDock();
      this.dockEl.querySelector(`[data-team-sel="${this._teamSel}"]`)?.focus({ preventScroll: true });
      return;
    }

    if (e.target.closest('#bt-pair-go') && this._pairSel?.length === 2) {
      const [left, right] = this._pairSel;
      this._dChoices[0] = `switch ${left}`;
      this._commitDoublesSlotChoice(1, `switch ${right}`);
      return;
    }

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

    const gimmickBtn = e.target.closest('.bt-gim');
    if (gimmickBtn) {
      this._clearTouchArmed();
      this._toggleGimmick(gimmickBtn);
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
    this._renderInfo();
    this.tooltip?.refresh?.();
  }

  _renderInfo() {
    if (!this.state || !this.infoBody) return;
    const s = this.state;
    const isDoubles = s.isDoubles();
    const row = (label, value, tip = '') => `<div class="bt-info-row${tip ? ' has-tip' : ''}"${tip ? ` tabindex="0" ${tip}` : ''}><span>${esc(label)}</span><b>${esc(value)}</b></div>`;
    const sec = (title, rows, cls = '') => `<section class="bt-info-sec ${cls}"><h3>${esc(title)}</h3>${rows.join('')}</section>`;
    const turns = (eff) => formatTurns(eff).replace(/^ · /, '') || 'Activo';

    const field = [];
    if (s.weather) field.push(row(WEATHER_ES[s.weather.id]?.name || s.weather.name, turns(s.weather), fieldTipAttrs(s.weather.id)));
    if (s.terrain) field.push(row(TERRAIN_ES[s.terrain.id]?.name || s.terrain.name, turns(s.terrain), fieldTipAttrs(s.terrain.id)));
    for (const pw of s.pseudoWeather.values()) field.push(row(this.dex.conditionName(pw.id || pw.name), turns(pw), fieldTipAttrs(pw.id)));
    if (!field.length) field.push(row('Clima y terreno', 'Sin efectos'));

    const sideRows = (side, sideId) => Object.values(side?.conditions || {}).map((c) => row(
      this.dex.conditionName(c.id || c.name),
      c.minLeft == null ? (c.layers > 1 ? `×${c.layers}` : 'Activo') : turns(c),
      fieldTipAttrs(c.id, sideId),
    ));
    const pokeSec = (p, isSelf) => {
      const tipPoke = `data-tip-kind="pokemon" data-tip-side="${esc(p.side)}" data-tip-species="${esc(p.species)}"`;
      const ability = p.ability
        ? row('Habilidad', this.dex.abilityName(p.ability), `data-tip-kind="ability" data-tip-id="${esc(p.abilityId)}"`)
        : row('Habilidad', isSelf ? '—' : 'Sin revelar', tipPoke);
      const usedId = String(p.lastItemAction || '').toLowerCase().replace(/[^a-z0-9]/g, '');
      const item = p.item
        ? row('Objeto', this.dex.itemName(p.item), `data-tip-kind="item" data-tip-id="${esc(p.itemId)}"`)
        : p.itemConsumed && p.lastItemAction
          ? row('Objeto', `Usó ${this.dex.itemName(p.lastItemAction)}`, `data-tip-kind="item" data-tip-id="${esc(usedId)}"`)
          : row('Objeto', isSelf ? 'Ninguno' : 'Sin revelar', tipPoke);
      return sec(this.dex.speciesName(p.species), [ability, item], isSelf ? 'self' : 'foe');
    };
    const actives = (get) => (isDoubles ? [get(0), get(1)] : [get(0)]).filter((p) => p && !p.fainted);
    const mineCond = sideRows(s.getMySide(), 'self');
    const foeCond = sideRows(s.getFoeSide(), 'foe');
    const html = [
      sec('Campo', field),
      mineCond.length ? sec('Tu lado', mineCond, 'self') : '',
      foeCond.length ? sec('Lado rival', foeCond, 'foe') : '',
      ...actives((i) => s.getMyActive(i)).map((p) => pokeSec(p, true)),
      ...actives((i) => s.getFoeActive(i)).map((p) => pokeSec(p, false)),
    ].join('');
    if (html === this._lastInfoHtml) return;
    this._lastInfoHtml = html;
    this.infoBody.innerHTML = html;
  }

  _uiSpriteImgHtml(speciesName, shiny = false, alt = '') {
    const key = `ui|${speciesName}|${shiny ? 1 : 0}`;
    const chain = this.dex.staticSpriteChain(speciesName, { shiny });
    const { src, rest } = resolveChainStart(chain, key, this._uiSpriteCache);
    return `<img src="${esc(src)}" data-skey="${esc(key)}" data-sfb="${esc(rest)}" alt="${esc(alt)}" loading="lazy">`;
  }

  _typeBadgesHtml(p) {
    return `<span class="bt-types">${this.state.getEffectiveTypes(p).map((t) => {
      const [tn] = this.dex.typeInfo(t);
      return `<span class="bt-ticn" style="--tc:${typeColor(t)}" role="img" aria-label="${esc(tn)}" title="${esc(tn)}">${typeIconSvg(t, 16)}</span>`;
    }).join('')}</span>`;
  }

  _previewCardHtml(p, name) {
    const item = p.item ? this.dex.itemName(p.item) : '';
    return `
      ${this._uiSpriteImgHtml(p.species, p.shiny, '')}
      <span class="bt-tp-card-info">
        <b>${esc(nameWithoutGender(name))}</b>
        <small>${item ? `${itemIconHtml(p.item)}<span>${esc(item)}</span>` : '<span>Sin objeto</span>'}</small>
      </span>
      ${genderBadgeHtml(p.gender)}`;
  }

  _buildTeamRowHtml(myPokeList) {
    return `<div class="bt-team-row">${(myPokeList || []).map((p, idx) => `
      <div class="bt-team-mini${p.fainted ? ' fnt' : ''}" tabindex="0" data-tip-kind="pokemon" data-tip-side="${esc(p.side)}" data-tip-slot="${idx}">
        ${this._uiSpriteImgHtml(p.species, p.shiny, '')}
        <span>${esc(this.dex.speciesName(p.species))} · ${p.fainted ? 'DEB' : `${Math.round(p.hpPercent)}%`}</span>
      </div>`).join('')}</div>`;
  }

  _buildEndTeamHtml(myPokeList) {
    const list = myPokeList || [];
    const top = Math.max(0, ...list.map((p) => p.damageDealt));
    const best = top > 0
      ? list.reduce((a, b) => (b.damageDealt > a.damageDealt || (b.damageDealt === a.damageDealt && b.kos > a.kos) ? b : a))
      : null;
    return `
      <div class="bt-team-row">${list.map((p, idx) => {
        const dmg = Math.round(p.damageDealt);
        return `
        <div class="bt-team-mini bt-end-mon${p.fainted ? ' fnt' : ''}${p === best ? ' best' : ''}" tabindex="0" data-tip-kind="pokemon" data-tip-side="${esc(p.side)}" data-tip-slot="${idx}">
          ${p === best ? '<em class="bt-end-best">★ El mejor</em>' : ''}
          ${this._uiSpriteImgHtml(p.species, p.shiny, '')}
          <b>${esc(this.dex.speciesName(p.species))}</b>
          <small>${p.fainted ? 'Debilitado' : `PS ${Math.max(1, Math.round(p.hpPercent))}%`}</small>
          <i class="bt-end-bar" aria-hidden="true"><u style="width:${top > 0 ? Math.round((p.damageDealt / top) * 100) : 0}%"></u></i>
          <dl><div><dt>Daño</dt><dd>${dmg}%</dd></div><div><dt>Debilitó</dt><dd>${p.kos}</dd></div></dl>
        </div>`;
      }).join('')}</div>`;
  }

  _buildTeamPanelHtml(myPokeList, { title = 'Tu equipo', note = '', forceSwitch = false, trapped = false, usedSlots = null, reviving = false, pair = null, backHtml = '', badgeHtml = '' } = {}) {
    const reasonFor = (p, idx) => {
      if (usedSlots?.has(idx + 1)) return 'Ya elegido';
      if (reviving) return p.fainted ? '' : 'No está debilitado';
      if (p.fainted) return 'Debilitado';
      if (p.active) return 'En combate';
      if (trapped && !forceSwitch) return 'No puedes cambiar: atrapado';
      return '';
    };
    if (this._teamSel == null || !myPokeList[this._teamSel]) {
      const firstOk = myPokeList.findIndex((p, idx) => !reasonFor(p, idx));
      this._teamSel = firstOk >= 0 ? firstOk : 0;
    }
    const sel = this._teamSel;
    const cards = myPokeList.map((p, idx) => {
      const st = STATUS_ES[p.status];
      const reason = reasonFor(p, idx);
      const pairPos = pair ? pair.indexOf(idx + 1) : -1;
      const on = pair ? pairPos >= 0 : idx === sel;
      const cardNote = pairPos >= 0 ? ['Sale a la izquierda', 'Sale a la derecha'][pairPos]
        : reason === 'En combate' ? '' : reason || (reviving ? 'Se puede revivir' : '');
      const hp = p.hpExact ? `${p.hp}/${p.maxhp}` : `${Math.round(p.hpPercent)}%`;
      return `
        <button type="button" class="bt-tcard${on ? ' on' : ''}${p.fainted ? ' fnt' : ''}" data-team-sel="${idx}" aria-pressed="${on}">
          <b><span>${esc(this.dex.speciesName(p.species))}</span>${this._typeBadgesHtml(p)}</b>
          <span class="bt-tcard-hp"><span class="bt-hpb"><i style="width:${p.hpPercent}%;background:${hpColor(p.hpPercent)}"></i></span><em>${esc(p.fainted ? '0' : hp)}</em></span>
          ${st || cardNote ? `<small>${st ? `<span class="bt-st" style="--stc:${st.color}">${esc(st.short)}</span>` : ''}${esc(cardNote)}</small>` : ''}
          ${this._uiSpriteImgHtml(p.species, p.shiny, '')}
          ${itemIconHtml(p.item)}
        </button>`;
    }).join('');

    const pk = myPokeList[sel];
    const pkName = this.dex.speciesName(pk.species);
    const pkReason = reasonFor(pk, sel);
    const moves = (pk.moves || []).map((m) => {
      const mv = liveMove(Dex.moves.get(m.id || m.name), pk, this.state);
      const [tn] = this.dex.typeInfo(mv.type);
      return `
        <div class="bt-sheet-mv" style="--tc:${typeColor(mv.type)}" tabindex="0" data-tip-kind="move" data-tip-id="${esc(mv.id)}" data-tip-user="${sel}">
          <i title="${esc(tn)}">${typeIconSvg(mv.type)}</i>
          <b>${esc(this.dex.moveName(mv.id || m.name))}<small>${moveEffHtml(mv, pk, this.state, this.dex) || esc(CAT_ES[mv.category] || '')}</small></b>
          <span>${m.maxpp != null ? `${m.pp ?? m.maxpp}/${m.maxpp}` : ''}</span>
        </div>`;
    }).join('');
    const sheetRow = (label, kind, id, value) => `<div class="bt-info-row${id ? ' has-tip' : ''}"${id ? ` tabindex="0" data-tip-kind="${kind}" data-tip-id="${esc(id)}"` : ''}><span>${label}</span><b>${esc(value)}</b></div>`;
    const stats = ['atk', 'def', 'spa', 'spd', 'spe'].filter((k) => pk.stats?.[k] != null)
      .map((k) => `<span>${esc(STAT_SHORT_ES[k])}<b>${pk.stats[k]}</b></span>`).join('');
    const pairNames = pair?.map((n) => esc(this.dex.speciesName(myPokeList[n - 1].species))).join(' y ');
    const action = pair
      ? pair.length === 2
        ? `<button type="button" class="bt-cbtn go" id="bt-pair-go">Sacar a ${pairNames}</button>`
        : `<p class="bt-sheet-no">${pair.length ? 'Elige a uno más' : 'Elige a dos Pokémon'}</p>`
      : pkReason
      ? `<p class="bt-sheet-no">${esc(pkReason)}</p>`
      : `<button type="button" class="bt-cbtn go" data-switch-slot="${sel + 1}">${reviving ? 'Revivir a' : 'Sacar a'} ${esc(pkName)}</button>`;

    const foeSide = this.state.getFoeSide();
    const foeCards = Array.from({ length: foeSide.totalPokemon || 6 }, (_, i) => {
      const p = foeSide.pokemon[i];
      if (!p) return '<div class="bt-fcard unk">Sin revelar</div>';
      return `
        <div class="bt-fcard${p.fainted ? ' fnt' : ''}" tabindex="0" data-tip-kind="pokemon" data-tip-side="${esc(p.side)}" data-tip-slot="${i}">
          ${this._uiSpriteImgHtml(p.species, p.shiny, '')}
          <span><b>${esc(this.dex.speciesName(p.species))}</b><span class="bt-fcard-ft">${this._typeBadgesHtml(p)}<em>${p.fainted ? 'DEB' : `${Math.round(p.hpPercent)}%`}</em></span></span>
        </div>`;
    }).join('');

    return `
      <div class="bt-team-view">
        ${note || badgeHtml ? `<div class="bt-team-note">${esc(note)}${badgeHtml}</div>` : ''}
        <div class="bt-team-mine"><h2>${esc(title)}</h2>${cards}${backHtml}</div>
        <div class="bt-sheet"><h2><span>${esc(pkName)}</span>${this._typeBadgesHtml(pk)}</h2>${moves}${sheetRow('Habilidad', 'ability', pk.abilityId, pk.ability ? this.dex.abilityName(pk.ability) : '—')}${sheetRow('Objeto', 'item', pk.itemId, pk.item ? this.dex.itemName(pk.item) : 'Ninguno')}${stats ? `<div class="bt-sheet-stats">${stats}</div>` : ''}${action}</div>
        <div class="bt-team-foe"><h2>${esc(foeSide.name || 'Rival')}</h2>${foeCards}</div>
      </div>`;
  }

  _markChoosing(slot) {
    this.container.querySelectorAll('.bt-battler.self').forEach((el) => {
      el.classList.toggle('is-choosing', slot !== null && Number(el.dataset.slot) === slot);
    });
  }

  _renderDock() {
    this._markChoosing(null);
    if (!this.state) return;
    this._clearTouchArmed();
    const s = this.state;
    const req = s.request;
    const myPokeList = s.getMySide()?.pokemon || [];

    if (this.mode === 'online' && this.online.status === 'reconnecting' && !s.ended) {
      this._lastWaitDockKey = '';
      this.dockEl.dataset.view = 'notice';
      const reconnBtn = this.online.role === 'guest'
        ? '<button type="button" class="btn on" id="bt-reconn-now">Reconectar ahora</button>'
        : '<button type="button" class="btn on" id="bt-reopen-room">Reabrir conexión</button>';
      this.dockEl.innerHTML = `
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
        <div class="bt-dock-team">${this._buildTeamRowHtml(myPokeList)}</div>
      `;
      this.dockEl.querySelector('#bt-reconn-now')?.addEventListener('click', () => this.transport?.reconnectNow?.());
      this.dockEl.querySelector('#bt-reopen-room')?.addEventListener('click', () => this.transport?.reopenRoom?.());
      this.dockEl.querySelector('#bt-reconn-leave')?.addEventListener('click', () => this._leaveOnlineRoom({ startBot: false }));
      bindSpriteFallbacks(this.dockEl, this._uiSpriteCache);
      return;
    }

    if (this.mode === 'online' && this.online.status === 'disconnected' && !s.ended) {
      this._lastWaitDockKey = '';
      this.dockEl.dataset.view = 'notice';
      const retryBtn = !this.online.intentionalLeave
        ? '<button type="button" class="btn on" id="bt-disc-retry">Reintentar reconectar</button>'
        : '';
      this.dockEl.innerHTML = `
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
        <div class="bt-dock-team">${this._buildTeamRowHtml(myPokeList)}</div>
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

    if (s.ended && !this.turnQueue.isPlaying()) {
      this._lastWaitDockKey = '';
      this.dockEl.dataset.view = 'end';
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
          <div class="bt-dock-primary">
            <div class="bt-end-card ${isTie ? 'tie' : isWin ? 'win' : 'lose'}">
              <div>
                <h2>${esc(heading)}</h2>
                <p class="mu">${esc(bodyMsg)}${esc(rivalNote)}</p>
              </div>
              <div class="bt-end-actions">
                <button type="button" class="btn on" id="bt-rematch-btn" ${rematchDisabled ? 'disabled' : ''}>${esc(rematchLabel)}</button>
                <button type="button" class="btn" data-drawer="log">Ver registro</button>
                <button type="button" class="btn bt-btn-ghost" id="bt-leave-online">Salir de la sala</button>
              </div>
            </div>
          </div>
          <div class="bt-dock-team">${this._buildEndTeamHtml(myPokeList)}</div>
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
        <div class="bt-dock-primary">
          <div class="bt-end-card ${isTie ? 'tie' : isWin ? 'win' : 'lose'}">
            <div>
              <h2>${isTie ? '¡Empate!' : isWin ? '¡Victoria!' : 'Derrota'}</h2>
              <p class="mu">${isTie ? 'El combate ha terminado en empate.' : isWin ? 'Has derrotado al Bot MiniDex.' : `${esc(s.winner)} se ha llevado el combate.`}</p>
            </div>
            <div class="bt-end-actions">
              <button type="button" class="btn on" id="bt-play-again">Jugar otro combate</button>
              <button type="button" class="btn" data-drawer="log">Ver registro</button>
              <button type="button" class="btn bt-btn-ghost" id="bt-end-lobby">Volver a la configuración</button>
            </div>
          </div>
        </div>
        <div class="bt-dock-team">${this._buildEndTeamHtml(myPokeList)}</div>
      `;
      this.dockEl.querySelector('#bt-play-again')?.addEventListener('click', () => this.startNewBattle());
      this.dockEl.querySelector('#bt-end-lobby')?.addEventListener('click', () => this._showLobby({ section: 'bot', intentional: false }));
      bindSpriteFallbacks(this.dockEl, this._uiSpriteCache);
      return;
    }

    if (s.ended || !req || s.waiting || this.busy || this.waitingChoice) {
      if (s.error) {
        this._lastWaitDockKey = '';
        this.dockEl.dataset.view = 'notice';
        this.dockEl.innerHTML = `
          <div class="bt-dock-primary">
            <div class="bt-end-card lose">
              <div>
                <h2>Error en el simulador</h2>
                <p class="mu">${esc(s.error)}</p>
              </div>
              <button type="button" class="btn on" id="bt-play-again">${this.mode === 'online' ? 'Salir de la sala' : 'Reintentar'}</button>
            </div>
          </div>
          <div class="bt-dock-team">${this._buildTeamRowHtml(myPokeList)}</div>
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
        ? `<button type="button" class="bt-cbtn" id="bt-cancel-choice" ${this._cancellingChoice ? 'disabled' : ''}>${this._cancellingChoice ? 'Cancelando…' : 'Cancelar'}</button>`
        : '';
      const waitView = this.turnQueue.isPlaying() ? 'play' : 'wait';
      const waitDockKey = `${waitView}|${waitMsg}|${canCancel ? 1 : 0}|${this._cancellingChoice ? 1 : 0}`;
      if (this._lastWaitDockKey === waitDockKey) return;
      this._lastWaitDockKey = waitDockKey;
      this.dockEl.dataset.view = waitView;
      this.dockEl.innerHTML = `<div class="bt-wait-pill" role="status"><span class="bt-dot"></span><span>${waitMsg}</span>${cancelBtnHtml}</div>`;
      this.dockEl.querySelector('#bt-cancel-choice')?.addEventListener('click', () => {
        if (this._cancellingChoice) return;
        this._cancellingChoice = true;
        this._renderDock();
        this.transport?.cancelChoice?.(this.state?.requestSeq);
      });
      return;
    }
    this._lastWaitDockKey = '';

    if (req.teamPreview) {
      this.dockEl.dataset.view = 'preview';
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
          return `
            <button type="button"
                    class="bt-tp-card bt-tp-pick${isPicked ? ' picked' : ''}${fullAndUnpicked ? ' dimmed' : ''}"
                    aria-pressed="${isPicked}"
                    data-pick-slot="${slot}"
                    data-tip-kind="pokemon"
                    data-tip-side="${esc(p.side)}"
                    data-tip-slot="${idx}">
              ${isPicked ? `<span class="bt-tp-order">${orderIdx + 1}</span>` : ''}
              ${this._previewCardHtml(p, name)}
            </button>
          `;
        }).join('');
        this.dockEl.innerHTML = `
          <div class="bt-dock-primary">
            <div class="bt-tp-wrap">
              <div class="bt-tp-head">
                <h2>Elige ${pickCount} · ${s.isDoubles() ? 'salen los 2 primeros' : 'sale el primero'} ${rivalReadyBadge}</h2>
                <div class="bt-tp-actions">
                  <button type="button" class="btn bt-btn-ghost" id="bt-tp-clear" ${sel.length ? '' : 'disabled'}>Limpiar</button>
                  <button type="button" class="btn on" id="bt-tp-confirm" ${sel.length === pickCount ? '' : 'disabled'}><b>${SWAP_SVG}${sel.length}/${pickCount}</b><span>${sel.length === pickCount ? 'Confirmar' : 'Elige tu equipo'}</span></button>
                </div>
              </div>
              <section class="bt-tp-panel self">
                <div class="bt-tp-grid">${myCardsHtml}</div>
              </section>
            </div>
          </div>
        `;
        this.dockEl.querySelectorAll('[data-pick-slot]').forEach((btn) => {
          btn.addEventListener('click', (e) => {
            const slot = Number(btn.dataset.pickSlot) || 1;
            const pos = this._tpSelection.indexOf(slot);
            if (pos >= 0) {
              this._tpSelection.splice(pos, 1);
            } else if (this._tpSelection.length < pickCount) {
              this._tpSelection.push(slot);
            }
            this.stage?.setPreviewSelection?.(this._tpSelection, pickCount);
            this._renderDock();
            if (e.detail === 0) this.dockEl.querySelector(`[data-pick-slot="${slot}"]`)?.focus({ preventScroll: true });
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
            ${this._previewCardHtml(p, name)}
          </button>
        `;
      }).join('');
      this.dockEl.innerHTML = `
        <div class="bt-dock-primary">
          <div class="bt-tp-wrap">
            <div class="bt-tp-head">
              <h2>Elige tu Pokémon inicial ${rivalReadyBadge}</h2>
            </div>
            <section class="bt-tp-panel self">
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
    if (!forceSwitch && activeReq) this._markChoosing(curSlot);
    const viewKey = `${s.requestSeq}|${curSlot}|${forceSwitch ? 1 : 0}`;
    if (this._dockViewKey !== viewKey) {
      this._dockViewKey = viewKey;
      this._dockView = 'cmd';
      this._teamSel = null;
    }

    const selfName = selfAct ? this.dex.speciesName(selfAct.species) : '';
    const canUndoDoubles = isDoubles && this._dChoices.some((c, i) => i < curSlot && c && c !== 'pass');
    const dblBackBtn = canUndoDoubles ? `<button type="button" class="bt-cbtn dark" id="bt-dbl-back">${BACK_SVG}<span>Cambiar jugada anterior</span></button>` : '';
    const navBackBtn = `<button type="button" class="bt-cbtn dark" data-nav="cmd">${BACK_SVG}<span>Volver</span></button>`;
    const stepTxt = isDoubles ? `${selfName} · ${curSlot + 1}/2` : selfName;
    const pickedHtml = canUndoDoubles && this._dLabels[0] ? `<span class="bt-picked">${esc(this._dLabels[0])}</span>` : '';
    const rivalReadyBadge = this.mode === 'online' && this.online.opponentReady
      ? `<span class="bt-rival-ready">${esc(this._foeDisplayName())} ya eligió</span>`
      : '';
    const setDock = (view, html) => {
      const enterKey = `${view}|${viewKey}`;
      if (this._dockEnterKey !== enterKey) this._playDockEnter(view);
      else if (view === 'team' && this._teamSel !== this._dockEnterSel) this._playDockEnter('sheet');
      else this._clearDockEnter();
      this._dockEnterKey = enterKey;
      this._dockEnterSel = this._teamSel;
      this.dockEl.dataset.view = view;
      this.dockEl.innerHTML = html;
      bindSpriteFallbacks(this.dockEl, this._uiSpriteCache);
    };
    const usedSlots = isDoubles ? this._usedSwitchSlots(curSlot) : null;

    if (isDoubles && this._dPendingMove) {
      const pm = this._dPendingMove;
      const mv = Dex.moves.get(pm.mvId);
      const targets = [];
      const addTarget = (num, poke, roleLabel, isAlly = false) => {
        if (!poke) return;
        const alive = !poke.fainted;
        const isCmd = alive && Boolean(poke.commanding || poke.volatiles?.has?.('commanding'));
        let effBadge = '';
        if (isCmd) {
          effBadge = '<span class="bt-tgt-eff">Intocable</span>';
        } else if (alive && !isAlly && mv.category !== 'Status' && (mv.basePower > 0 || Boolean(mv.basePowerCallback))) {
          const eff = effInfo(moveMultiplier(mv, selfAct, poke, s, this.dex));
          effBadge = `<span class="bt-tgt-eff ${eff.cls}" title="${eff.text}">${eff.sym} ${eff.mul}</span>`;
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
      setDock('target', `
        <div class="bt-act-hd">
          <button type="button" class="bt-cbtn dark" id="bt-tgt-cancel">${BACK_SVG}<span>Volver</span></button>
          <span class="bt-prompt">Objetivo de ${esc(this.dex.moveName(pm.mvId))}</span>
        </div>
        <div class="bt-target-grid">${targets.join('')}</div>
      `);
      return;
    }

    if (forceSwitch || this._dockView === 'team') {
      setDock('team', this._buildTeamPanelHtml(myPokeList, {
        forceSwitch, trapped, usedSlots, reviving: isReviving,
        pair: forceSwitch && isDoubles ? this._pairSel : null,
        title: isReviving ? 'Plegaria Vital' : 'Tu equipo',
        note: isReviving
          ? 'Elige a un compañero debilitado: vuelve con la mitad de sus PS.'
          : forceSwitch && isDoubles && this._pairSel ? 'Elige a los dos Pokémon que salen'
          : forceSwitch ? `Debes cambiar de Pokémon${isDoubles ? ` · ${curSlot === 0 ? 'lado izquierdo' : 'lado derecho'}` : ''}` : '',
        badgeHtml: rivalReadyBadge,
        backHtml: forceSwitch ? dblBackBtn : navBackBtn,
      }));
      return;
    }

    if (this._dockView !== 'moves') {
      setDock('cmd', `
        ${pickedHtml}${rivalReadyBadge}
        ${dblBackBtn}
        <div class="bt-cmds" role="group" aria-label="¿Qué hará ${esc(selfName)}?">
          <button type="button" class="bt-cmd-btn fight" data-nav="moves">${FIGHT_SVG}<span>Luchar</span></button>
          <button type="button" class="bt-cmd-btn" data-nav="team">${SWAP_SVG}<span>Pokémon</span></button>
        </div>
      `);
      return;
    }

    if (activeReq?.moves?.length) {
      const moveBtns = activeReq.moves.map((m, idx) => {
        const rawId = m.id || m.move || '';
        const mv = liveMove(Dex.moves.get(rawId), selfAct, s);
        const isRecharge = rawId === 'recharge' || mv.id === 'recharge';
        const moveType = mv.type || 'Normal';
        const moveCat = mv.category || 'Status';
        const [tName] = this.dex.typeInfo(moveType);
        const esName = isRecharge ? 'Recargar' : this.dex.moveName(mv.id || m.move);
        const disabled = Boolean(m.disabled) || m.pp === 0;
        const isDamaging = isDamagingMove(mv);
        const effHtml = moveEffHtml(mv, selfAct, s, this.dex);
        const ppHtml = m.pp != null && m.maxpp != null ? `${m.pp}<small>/${m.maxpp}</small>` : '—';
        const moveTarget = m.target || mv.target || '';
        const tgtMeta = MOVE_TARGET_ES[moveTarget];
        const showTgt = tgtMeta && (isDoubles ? tgtMeta.kind !== 'single' : !isDamaging && tgtMeta.kind !== 'single');
        const tgtBadge = showTgt
          ? `<span class="bt-mv-tgt${tgtMeta.kind === 'all' && isDoubles ? ' warn' : ''}" title="Blanco · ${esc(tgtMeta.full)}">${esc(tgtMeta.short)}</span>`
          : '';
        const metaTxt = isRecharge ? 'Turno de recarga' : [mv.typeAbility && tgtBadge ? '' : ({ Physical: 'Fís.', Special: 'Esp.' })[moveCat] || CAT_ES[moveCat] || moveCat, mv.basePower ? `Pot. ${mv.basePower}` : ''].filter(Boolean).join(' · ');
        return `
          <button type="button"
                  class="bt-mv-btn"
                  data-move-slot="${idx + 1}"
                  data-tip-kind="move"
                  data-tip-id="${esc(mv.id || rawId)}"
                  data-tip-target="${esc(moveTarget)}"
                  data-tip-user="${myPokeList.indexOf(selfAct)}"
                  style="--tc:${typeColor(moveType)}"
                  ${disabled ? 'disabled' : ''}>
            <i class="bt-mv-type" title="${esc(tName)}">${typeIconSvg(moveType, 25)}</i>
            <b class="bt-mv-name">${esc(esName)}</b>
            <span class="bt-mv-pp">${ppHtml}</span>
            <span class="bt-mv-sub"><span class="bt-mv-effs">${disabled ? 'No disponible' : effHtml}</span><span class="bt-mv-meta">${mv.typeAbility ? `<span class="bt-mv-tgt">${esc(this.dex.abilityName(mv.typeAbility))}</span>` : ''}${tgtBadge}${esc(metaTxt)}</span></span>
          </button>
        `;
      }).join('');

      let gimmicksHtml = '';
      if (activeReq.canMegaEvo && (!isDoubles || this._dMegaSlot === null)) {
        const target = selfAct ? getMegaTargetForSet(selfAct.species, selfAct.item) : null;
        gimmicksHtml += gimmickBtnHtml('mega', 'Megaevolución', target ? this.dex.speciesName(target.name) : '', this.megaArmed);
      }
      if (activeReq.canTerastallize && (!isDoubles || this._dTeraSlot === null)) {
        gimmicksHtml += gimmickBtnHtml('tera', 'Teracristalizar', `Tipo ${this.dex.typeName(activeReq.canTerastallize)}`, this.teraArmed, typeColor(activeReq.canTerastallize));
      }
      if (gimmicksHtml) gimmicksHtml = `<div class="bt-gimmick-btns">${gimmicksHtml}</div>`;

      setDock('moves', `
        ${pickedHtml}
        <div class="bt-act-hd">${navBackBtn}<span class="bt-prompt">${esc(stepTxt)}</span></div>
        ${gimmicksHtml}
        <div class="bt-mv-grid-btn">${moveBtns}</div>
      `);
      return;
    }
    setDock('wait', '<div class="bt-wait-pill" role="status"><span class="bt-dot"></span><span>Preparando turno…</span></div>');
  }

  _renderLog() {
    if (!this.state || !this.logBody) return;
    let totalEvents = 0;
    for (const bucket of this.state.turns) totalEvents += bucket.events.length;

    if (!this._logNeedsRebuild && totalEvents === this._logRenderedCount) return;

    const firstPaint = this._logNeedsRebuild;
    const wasNearBottom =
      firstPaint || this.logBody.scrollHeight - this.logBody.scrollTop - this.logBody.clientHeight < 90;
    if (firstPaint) this.logBody.innerHTML = '';

    this.state.turns.forEach((bucket, idx) => {
      if (!bucket.events.length) return;
      const current = this.logBody.querySelector(`[data-log-turn="${idx}"]`);
      if (current && Number(current.dataset.count) === bucket.events.length) return;
      const rows = formatTurnLog(bucket.events, this.dex, this.state.mySide, (species) => this._uiSpriteImgHtml(species));
      if (!rows) return;
      const html = `<section class="bt-log-turn" data-log-turn="${idx}" data-count="${bucket.events.length}">
        <div class="bt-turn-sep"><span>${bucket.turn > 0 ? `Turno ${bucket.turn}` : 'Inicio del combate'}</span></div>
        ${rows}
      </section>`;
      if (current) current.outerHTML = html;
      else this.logBody.insertAdjacentHTML('beforeend', html);
    });

    const hasTurns = Boolean(this.logBody.querySelector('.bt-log-turn'));
    const empty = this.logBody.querySelector('.bt-log-empty');
    if (hasTurns) empty?.remove();
    else if (!empty) this.logBody.innerHTML = '<p class="mu bt-log-empty">Aquí aparecerá todo lo que ocurra en cada turno.</p>';

    bindSpriteFallbacks(this.logBody, this._uiSpriteCache);
    this._logRenderedCount = totalEvents;
    this._logNeedsRebuild = false;
    if (wasNearBottom) this.logBody.scrollTop = this.logBody.scrollHeight;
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
