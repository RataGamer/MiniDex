import { BattleStreams, Teams, RandomPlayerAI } from '@pkmn/sim';
import { TeamGenerators } from '@pkmn/randoms';
import { SmartBotAI } from './SmartBotAI.js';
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

/**
 * Local bot transport using @pkmn/sim BattleStream.
 * Emits ONLY p1's filtered protocol stream so UI logic enforces the exact same
 * fog-of-war contract that Phase 3 online (PeerJS) will use.
 */
export class LocalBotTransport {
  constructor({
    formatId = 'gen9randombattle',
    playerName = 'Tú',
    botName = 'Bot MiniDex',
    aiLevel = 'smart',
    p1Team = null,
    p2Team = null,
    onChunk,
    onError,
  } = {}) {
    this.formatId = formatId;
    this.playerName = playerName;
    this.botName = botName;
    this.aiLevel = aiLevel === 'random' || aiLevel === 'normal' ? aiLevel : 'smart';
    this.p1Team = p1Team;
    this.p2Team = p2Team;
    this.onChunk = onChunk || (() => {});
    this.onError = onError || (() => {});
    this.streams = null;
    this.ai = null;
    this.destroyed = false;
    this.started = false;
  }

  start() {
    if (this.started || this.destroyed) return;
    this.started = true;

    const battleStream = new BattleStreams.BattleStream();
    this.streams = BattleStreams.getPlayerStreams(battleStream);

    ensureChampionsFormats();
    const generateTeam = () => {
      if (isChampionsFormat(this.formatId)) return buildChampionsTeam(this.formatId);
      if (isChaosFormat(this.formatId)) return buildChaosTeam();
      if (this.formatId === RANDOM_DOUBLES_ID) return Teams.pack(Teams.generate(RANDOM_DOUBLES_ID));
      return Teams.pack(Teams.generate(RANDOM_SINGLES_ID));
    };
    const p1Team = this.p1Team || generateTeam();
    const p2Team = this.p2Team || generateTeam();

    // Start p1 listener (only p1's fog-of-war view!)
    (async () => {
      try {
        for await (const chunk of this.streams.p1) {
          if (this.destroyed) break;
          if (chunk) this.onChunk(chunk);
        }
      } catch (err) {
        if (!this.destroyed) this.onError(err);
      }
    })();

    // Start bot on p2 stream (fair fog-of-war SmartBotAI or classic RandomPlayerAI)
    this.ai = this.aiLevel === 'random'
      ? new RandomPlayerAI(this.streams.p2, { mega: 0.85 })
      : new SmartBotAI(this.streams.p2, { difficulty: this.aiLevel });
    void this.ai.start().catch((err) => {
      if (!this.destroyed) this.onError(err);
    });

    // Drain omniscient silently so internal stream never backs up
    void (async () => {
      try {
        for await (const _chunk of this.streams.omniscient) {
          if (this.destroyed) break;
        }
      } catch {
        // Ignored; surfaced on p1 stream
      }
    })();

    const spec = { formatid: this.formatId };
    const p1spec = { name: this.playerName, team: p1Team };
    const p2spec = { name: this.botName, team: p2Team };

    void this.streams.omniscient.write(
      `>start ${JSON.stringify(spec)}\n` +
      `>player p1 ${JSON.stringify(p1spec)}\n` +
      `>player p2 ${JSON.stringify(p2spec)}`
    );
  }

  sendChoice(choice) {
    if (this.destroyed || !this.streams) return;
    void this.streams.p1.write(choice);
  }

  forfeit() {
    if (this.destroyed || !this.streams) return;
    void this.streams.omniscient.write('>forcelose p1');
  }

  destroy() {
    if (this.destroyed) return;
    this.destroyed = true;
    try {
      this.streams?.omniscient.writeEnd();
    } catch {
      // Ignore cleanup errors
    }
    this.streams = null;
    this.ai = null;
  }
}
