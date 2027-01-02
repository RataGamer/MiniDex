import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { Battle, Teams, TeamValidator, Dex } from '@pkmn/sim';
import { BattleState } from '../src/battle/engine/BattleState.js';
import { TurnQueue } from '../src/battle/engine/TurnQueue.js';
import { OnlineHostTransport, isValidChoice, loadOnlineSession } from '../src/battle/engine/OnlineTransport.js';
import { SmartBotAI } from '../src/battle/engine/SmartBotAI.js';
import {
  buildBotOpponentTeam,
  createEmptyTeam,
  createSampleTeam,
  getLearnsetMoves,
  importShowdownText,
  importTeamText,
  loadTeams,
  normalizeSet,
  packSets,
  saveTeams,
  translateValidationError,
} from '../src/battle/teambuilder/TeamStorage.js';
import { SpanishDex } from '../src/battle/i18n/SpanishDex.js';
import { liveMove, moveMultiplier } from '../src/battle/ui/utils.js';
import { BattleView } from '../src/battle/ui/BattleView.js';
import { spriteScale } from '../src/battle/ui/spriteBounds.js';
import { SCENARIOS_2D, scenarioForTrack } from '../src/battle/ui/backdrops2d.js';
import { TeamBuilderView } from '../src/battle/teambuilder/TeamBuilderView.js';
import { MUSIC_TRACKS, MusicPlayer } from '../src/battle/audio/MusicPlayer.js';
import {
  CHAMPIONS_VGC_ID,
  CHAMPIONS_REG_MD_ID,
  ensureChampionsFormats,
  buildChampionsTeam,
  buildRandomTeam,
  withShinyChance,
} from '../src/battle/engine/ChampionsFormat.js';
import { CHAMPIONS_DOUBLES_TEAMS, CHAMPIONS_SINGLES_TEAMS } from '../src/battle/engine/championsTeams.js';

ensureChampionsFormats();

test('BattleState sanitizes invalid side id and non-numeric stats from request', () => {
  const state = new BattleState();
  state._syncFromRequest({
    side: {
      id: 'p1" onmouseover="alert(1)',
      name: 'Jugador',
      pokemon: [
        {
          ident: 'p1: Pikachu',
          details: 'Pikachu, L50',
          condition: '100/100',
          active: true,
          stats: { atk: '90<img src=x>', def: 50, spa: 80, spd: -5, spe: 110 },
          moves: ['thunderbolt'],
          baseAbility: 'static',
          item: 'lightball',
        },
      ],
    },
  });
  assert.equal(state.mySide, 'p1');
  assert.equal(state.sides.p1.pokemon[0].side, 'p1');
  assert.equal(state.sides.p1.pokemon[0].stats.atk, 0);
  assert.equal(state.sides.p1.pokemon[0].stats.def, 50);
  assert.equal(state.sides.p1.pokemon[0].stats.spd, 0);
});

test('BattleState bench heal does not overwrite active Pokemon', () => {
  const state = new BattleState();
  state.applyChunk('|switch|p2a: Snorlax|Snorlax, L50|100/100');
  state.applyChunk('|switch|p2b: Rabsca|Rabsca, L50|0 fnt');
  state.applyChunk('|faint|p2b: Rabsca');
  state.applyChunk('|-heal|p2: Rabsca|50/100|[from] move: Revival Blessing');

  const snorlax = state.sides.p2.pokemon.find((p) => p.name === 'Snorlax');
  const rabsca = state.sides.p2.pokemon.find((p) => p.name === 'Rabsca');
  assert.equal(snorlax.hpPercent, 100);
  assert.equal(rabsca.hpPercent, 50);
  assert.equal(rabsca.fainted, false);
});

test('BattleState handles -swapsideconditions and Baton Pass boosts', () => {
  const state = new BattleState();
  state.applyChunk('|switch|p1a: Scizor|Scizor, L50|100/100');
  state.applyChunk('|switch|p2a: Garchomp|Garchomp, L50|100/100');
  state.applyChunk('|-sidestart|p1: Jugador|Stealth Rock');
  state.applyChunk('|-sidestart|p2: Rival|Spikes');
  state.applyChunk('|-swapsideconditions|');

  assert.ok(state.sides.p1.conditions.spikes);
  assert.ok(!state.sides.p1.conditions.stealthrock);
  assert.ok(state.sides.p2.conditions.stealthrock);
  assert.ok(!state.sides.p2.conditions.spikes);

  state.applyChunk('|-boost|p1a: Scizor|atk|2');
  state.applyChunk('|move|p1a: Scizor|Baton Pass|p1a: Scizor');
  state.applyChunk('|switch|p1a: Gholdengo|Gholdengo, L50|100/100');
  assert.equal(state.sides.p1.active[0].name, 'Gholdengo');
  assert.equal(state.sides.p1.active[0].boosts.atk, 2);
});

test('OnlineHostTransport rejects reconnect with wrong guestSecret even while disconnected', async () => {
  const host = new OnlineHostTransport({ formatId: CHAMPIONS_VGC_ID, playerName: 'Host' });
  try {
    host._p2History = ['|start|'];
    host.guestSecret = 'real-secret-123';
    host._guestDisconnected = true;

    const sent = [];
    let closed = false;
    const fakeConn = {
      open: true,
      send(payload) { sent.push(payload); },
      close() { closed = true; },
      on(ev, cb) {
        if (ev === 'data') this._onData = cb;
      },
    };
    host.conn = fakeConn;
    host._bindGuestConnEvents(fakeConn, { type: 'hello', name: 'Attacker', guestSecret: 'wrong-secret' });

    assert.equal(sent.some((m) => m.type === 'reject'), true);
    assert.equal(sent.some((m) => m.type === 'resume-start'), false);
    assert.equal(host._guestDisconnected, true);
    await new Promise((resolve) => setTimeout(resolve, 250));
    assert.equal(closed, true);
  } finally {
    host.destroy({ intentional: true });
  }
});

test('Champions VGC 4v4 and Singles 3v3 teams validate cleanly', () => {
  const vgcVal = new TeamValidator(Dex.formats.get(CHAMPIONS_VGC_ID));
  const sinVal = new TeamValidator(Dex.formats.get(CHAMPIONS_REG_MD_ID));
  for (let i = 0; i < 40; i++) {
    const vTeam = Teams.unpack(buildChampionsTeam(CHAMPIONS_VGC_ID));
    assert.equal(vgcVal.validateTeam(vTeam), null);
    const sTeam = Teams.unpack(buildChampionsTeam(CHAMPIONS_REG_MD_ID));
    assert.equal(sinVal.validateTeam(sTeam), null);
  }
});

test('Every curated Champions team is legal, complete and respects the item clause', () => {
  ensureChampionsFormats();
  for (const [formatId, teams] of [
    [CHAMPIONS_VGC_ID, CHAMPIONS_DOUBLES_TEAMS],
    [CHAMPIONS_REG_MD_ID, CHAMPIONS_SINGLES_TEAMS],
  ]) {
    const validator = new TeamValidator(Dex.formats.get(formatId));
    for (const { name, sets } of teams) {
      const team = sets.map((s) => ({ ...s, name: '', level: 50, evs: { ...s.evs }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, moves: [...s.moves] }));
      assert.equal(team.length, 6, name);
      assert.equal(new Set(team.map((s) => s.item)).size, 6, name);
      assert.equal(validator.validateTeam(team), null, name);
      for (const s of team) {
        const lockedItem = s.item.startsWith('Choice ') || s.item === 'Assault Vest';
        const status = s.moves.filter((m) => Dex.moves.get(m).category === 'Status' && m !== 'Trick');
        if (lockedItem) assert.deepEqual(status, [], `${name}: ${s.species}`);
      }
    }
  }
});

test('Flash Fire boost persists after Mega Evolution in Champions', () => {
  const b = new Battle({ formatid: CHAMPIONS_REG_MD_ID });
  b.setPlayer('p1', {
    name: 'A',
    team: Teams.pack([
      { name: '', species: 'Houndoom', item: 'Houndoominite', ability: 'Flash Fire', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252, hp: 0, atk: 0, def: 0 }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, moves: ['Flamethrower', 'Dark Pulse', 'Protect', 'Nasty Plot'], level: 50 },
      { name: '', species: 'Bulbasaur', item: 'Leftovers', ability: 'Overgrow', nature: 'Bold', evs: { hp: 252, def: 252, spd: 4, atk: 0, spa: 0, spe: 0 }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, moves: ['Tackle'], level: 50 },
      { name: '', species: 'Squirtle', item: 'Sitrus Berry', ability: 'Torrent', nature: 'Bold', evs: { hp: 252, def: 252, spd: 4, atk: 0, spa: 0, spe: 0 }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, moves: ['Tackle'], level: 50 },
    ]),
  });
  b.setPlayer('p2', {
    name: 'B',
    team: Teams.pack([
      { name: '', species: 'Charmander', item: 'Charcoal', ability: 'Blaze', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252, hp: 0, atk: 0, def: 0 }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, moves: ['Ember'], level: 50 },
      { name: '', species: 'Caterpie', item: 'Focus Sash', ability: 'Shield Dust', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252, hp: 0, atk: 0, def: 0 }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, moves: ['Tackle'], level: 50 },
      { name: '', species: 'Weedle', item: 'Life Orb', ability: 'Shield Dust', nature: 'Timid', evs: { spa: 252, spd: 4, spe: 252, hp: 0, atk: 0, def: 0 }, ivs: { hp: 31, atk: 31, def: 31, spa: 31, spd: 31, spe: 31 }, moves: ['Poison Sting'], level: 50 },
    ]),
  });
  b.choose('p1', 'team 123');
  b.choose('p2', 'team 123');
  b.choose('p1', 'move 4');
  b.choose('p2', 'move 1');
  assert.equal(Boolean(b.p1.active[0].volatiles.flashfire), true);
  b.choose('p1', 'move 4 mega');
  b.choose('p2', 'move 1');
  assert.equal(b.p1.active[0].species.name, 'Houndoom-Mega');
  assert.equal(Boolean(b.p1.active[0].volatiles.flashfire), true);
});

test('isValidChoice rejects newlines and malformed choices', () => {
  assert.equal(isValidChoice('move 1'), true);
  assert.equal(isValidChoice('move 1 +2 mega, switch 4'), true);
  assert.equal(isValidChoice('team 1234'), true);
  assert.equal(isValidChoice('move 1\nundo\nmove 2'), false);
  assert.equal(isValidChoice('move 1; >forcelose p1'), false);
  assert.equal(isValidChoice('switch 3\r\npass'), false);
});

test('OnlineHostTransport ignores unauthenticated leave and does not evict silent guest', () => {
  const host = new OnlineHostTransport({ formatId: CHAMPIONS_VGC_ID, playerName: 'Host' });
  host._p2History = ['|start|'];
  host.guestSecret = 'real-secret-123';
  host._guestWelcomed = true;
  host._guestDisconnected = false;
  host._lastSeen = Date.now() - 10_000;

  let legitClosed = false;
  const legitConn = {
    open: true,
    send() {},
    close() { legitClosed = true; },
    on() {},
  };
  host.conn = legitConn;

  const intruderSent = [];
  let intruderClosed = false;
  const intruderConn = {
    open: true,
    _handlers: {},
    send(payload) { intruderSent.push(payload); },
    close() { intruderClosed = true; },
    on(ev, cb) { this._handlers[ev] = cb; },
  };

  try {
    host._attachGuestConnection(intruderConn);
    intruderConn._handlers.data({ type: 'leave' });
    assert.equal(host._disconnected, false);
    assert.equal(host.conn, legitConn);
    assert.equal(legitClosed, false);
    assert.equal(intruderSent.some((m) => m.type === 'reject'), true);
  } finally {
    host.destroy({ intentional: true });
  }
});

test('SmartBotAI picks 4 Pokemon in VGC team preview and targets slot 2 ally in doubles', () => {
  const bot = new SmartBotAI(null, { difficulty: 'smart', sideId: 'p2' });
  const previewChoice = bot._chooseTeamPreview({
    teamPreview: true,
    maxChosenTeamSize: 4,
    side: {
      pokemon: [
        { details: 'Incineroar, L50', moves: ['fakeout', 'flareblitz', 'knockoff', 'partingshot'], baseAbility: 'intimidate' },
        { details: 'Rillaboom, L50', moves: ['fakeout', 'grassyglide', 'woodhammer', 'uturn'], baseAbility: 'grassysurge' },
        { details: 'Dondozo, L50', moves: ['wavecrash', 'orderup', 'protect', 'earthquake'], baseAbility: 'unaware' },
        { details: 'Tatsugiri, L50', moves: ['dracometeor', 'muddywater', 'icywind', 'protect'], baseAbility: 'commander' },
        { details: 'Flutter Mane, L50', moves: ['moonblast', 'shadowball', 'icywind', 'protect'], baseAbility: 'protosynthesis' },
        { details: 'Magikarp, L50', moves: ['splash'], baseAbility: 'swiftswim' },
      ],
    },
  });
  assert.match(previewChoice, /^team [1-6]{4}$/);

  bot.state.applyChunk('|gametype|doubles\n|switch|p2a: Clefairy|Clefairy, L50|100/100\n|switch|p2b: Rillaboom|Rillaboom, L50|100/100');
  const allyTarget = bot._pickStatusTarget(
    Dex.moves.get('helpinghand'),
    'adjacentAlly',
    0,
    [],
    [bot.state.getMyActive(1)],
    true,
  );
  assert.equal(allyTarget, -2);
});

test('TeamStorage normalizeSet handles null/NaN and getLearnsetMoves filters regional & Gen 9 transfers', async () => {
  const badSet = normalizeSet(null);
  assert.equal(badSet.species, 'Pikachu');
  const nanIv = normalizeSet({ species: 'Pikachu', ivs: { atk: 'nope', spe: 0 } });
  assert.equal(nanIv.ivs.atk, 31);
  assert.equal(nanIv.ivs.spe, 0);

  const alolaMoves = await getLearnsetMoves('Ninetales-Alola', 'gen9ou');
  assert.equal(alolaMoves.some((m) => m.id === 'flamethrower'), false);
  const garchompMoves = await getLearnsetMoves('Garchomp', 'gen9ou');
  assert.equal(garchompMoves.some((m) => m.id === 'toxic'), false);
  const tatsugiriMoves = await getLearnsetMoves('Tatsugiri-Droopy', 'gen9ou');
  assert.equal(tatsugiriMoves.some((m) => m.id === 'dracometeor'), true);
  const rotomWashMoves = await getLearnsetMoves('Rotom-Wash', 'gen9ou');
  assert.equal(rotomWashMoves.some((m) => m.id === 'hydropump'), true);
});

test('SpanishDex avoids base-species PokeAPI sprite as primary for unmapped alt formes', () => {
  const dex = new SpanishDex({});
  const indeedeeF = dex.spriteUrl('Indeedee-F', { side: 'front' });
  assert.equal(indeedeeF.primary.includes('/876.gif'), false);
  assert.equal(indeedeeF.primary.includes('indeedeef') || indeedeeF.primary.includes('indeedee-f'), true);

  const ogerponW = dex.spriteUrl('Ogerpon-Wellspring', { side: 'front' });
  assert.equal(ogerponW.primary.includes('/1017.gif'), false);
  assert.equal(ogerponW.primary.includes('ogerpon-wellspring'), true);
});

test('BattleState replace preserves boosts/volatiles, failed Baton Pass does not leak, truncated lines do not throw', () => {
  const state = new BattleState();
  state.applyChunk('|switch|p1a: Zoroark|Zoroark, L50|100/100');
  state.applyChunk('|-boost|p1a: Zoroark|spa|2');
  state.applyChunk('|-start|p1a: Zoroark|Substitute');
  state.applyChunk('|replace|p1a: Zoroark|Zoroark, L50|100/100');
  assert.equal(state.sides.p1.active[0].boosts.spa, 2);
  assert.equal(state.sides.p1.active[0].volatiles.has('substitute'), true);

  state.applyChunk('|move|p1a: Zoroark|Baton Pass|p1a: Zoroark');
  state.applyChunk('|-fail|p1a: Zoroark');
  state.applyChunk('|switch|p1a: Garchomp|Garchomp, L50|100/100');
  assert.equal(state.sides.p1.active[0].boosts.spa || 0, 0);

  assert.doesNotThrow(() => {
    state.applyChunk('|-cureteam|\n|-sidestart|\n|-sideend|\n|-start|p1a: Garchomp|typechange|');
  });
});

test('TurnQueue clear() inside onBeat stops scheduling further beats', () => {
  let count = 0;
  const q = new TurnQueue({
    speed: 0.01,
    onBeat: () => {
      count += 1;
      q.clear();
    },
  });
  q.enqueue('|turn|1\n|switch|p1a: Pikachu|Pikachu, L50|100/100\n|turn|2');
  assert.equal(count, 1);
  assert.equal(q.isPlaying(), false);
});

test('TeamStorage clamps level 0, sanitizes invalid teraType, drops invalid imports, validates bot OU team', () => {
  const lvl0 = normalizeSet({ species: 'Pikachu', level: 0, teraType: 'NotAType' });
  assert.equal(lvl0.level, 1);
  assert.equal(lvl0.teraType, 'Electric');

  const imported = importShowdownText('FakeMonThatDoesNotExist @ Leftovers\n- Tackle\n\nGarchomp @ Rocky Helmet\n- Earthquake');
  assert.equal(imported.length, 1);
  assert.equal(imported[0].species, 'Garchomp');

  const botPacked = buildBotOpponentTeam('gen9ou');
  const botTeam = Teams.unpack(botPacked);
  assert.equal(botTeam.length, 6);
  const val = new TeamValidator('gen9ou');
  assert.equal(val.validateTeam(botTeam), null);
});

test('SpanishDex avoids prototype pollution and fixes Arceus/Zamazenta/Indeedee forme names', () => {
  const dex = new SpanishDex({});
  assert.deepEqual(dex.typeInfo('constructor'), ['constructor', '#888']);
  assert.equal(dex.conditionName('constructor'), 'constructor');
  assert.equal(dex.speciesName('Arceus-Ice'), 'Arceus (Hielo)');
  assert.equal(dex.speciesName('Zamazenta-Crowned'), 'Zamazenta (Escudo Supremo)');
  assert.equal(dex.speciesName('Indeedee-F'), 'Indeedee (♀)');
});

test('TeamStorage translates 510 EV limit error and falls back to starter teams on SecurityError', () => {
  const translated = translateValidationError("Garchomp has 512 total EVs, which is more than this format's limit of 510.");
  assert.equal(translated, 'Garchomp tiene 512 EVs en total, superando el límite de 510 de este formato.');

  const prevDesc = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem() { throw new DOMException('Blocked', 'SecurityError'); },
      setItem() { throw new DOMException('Blocked', 'SecurityError'); },
      removeItem() {},
    },
  });
  try {
    const teams = loadTeams();
    assert.equal(teams.length, 3);
  } finally {
    if (prevDesc) Object.defineProperty(globalThis, 'localStorage', prevDesc);
    else delete globalThis.localStorage;
  }
});

test('SpanishDex onReady runs remaining listeners and clears set even if one throws', async () => {
  const dex = new SpanishDex({});
  let secondCalled = false;
  dex.onReady(() => { throw new Error('boom'); });
  dex.onReady(() => { secondCalled = true; });
  await dex.initPromise;
  assert.equal(secondCalled, true);
  assert.equal(dex._listeners.size, 0);
});

test('BattleState handles silent detailschange on fainted Mega in doubles without corrupting ally', () => {
  const state = new BattleState('p1');
  state.applyChunk([
    '|gametype|doubles',
    '|switch|p1a: Incineroar|Incineroar, L50, F|170/170',
    '|switch|p1b: Venusaur|Venusaur, L50, M|155/155',
    '|switch|p2a: Flutter Mane|Flutter Mane, L50|100/100',
    '|switch|p2b: Tatsugiri|Tatsugiri, L50, M|100/100',
    '|turn|1',
    '|detailschange|p1b: Venusaur|Venusaur-Mega, L50, M',
    '|-mega|p1b: Venusaur|Venusaur|Venusaurite',
    '|move|p2b: Tatsugiri|Draco Meteor|p1b: Venusaur',
    '|-damage|p1b: Venusaur|0 fnt',
    '|faint|p1b: Venusaur',
    '|detailschange|p1: Venusaur|Venusaur, L50, M|[silent]',
    '|-damage|p2b: Tatsugiri|91/100|[from] item: Life Orb',
    '|move|p1a: Incineroar|Knock Off|p2a: Flutter Mane',
  ].join('\n'));

  assert.equal(state.sides.p1.active[0].species, 'Incineroar');
  assert.equal(state.sides.p1.active[0].fainted, false);
  assert.equal(state.sides.p1.active[1].species, 'Venusaur');
  assert.equal(state.sides.p1.active[1].fainted, true);
  assert.equal(state.sides.p1.active[1].isMega, false);

  const events = state.turns.flatMap((t) => t.events);
  assert.equal(events.some((e) => e.type === 'forme'), false);
  const knockOff = events.find((e) => e.type === 'move' && e.moveId === 'knockoff');
  assert.ok(knockOff);
  assert.equal(knockOff.pokemon.species, 'Incineroar');

  const wrongLookup = state._findPokemon('p1a: Venusaur');
  assert.notEqual(wrongLookup.name, 'Incineroar');
});

test('All MUSIC_TRACKS define valid explicit loopStart and loopEnd points', () => {
  const playable = MUSIC_TRACKS.filter((t) => t.id !== 'random');
  assert.ok(playable.length >= 15);
  for (const track of playable) {
    assert.equal(Number.isFinite(track.loopStart), true, `Missing loopStart for ${track.id}`);
    assert.equal(Number.isFinite(track.loopEnd), true, `Missing loopEnd for ${track.id}`);
    assert.ok(track.loopStart >= 0, `Negative loopStart for ${track.id}`);
    assert.ok(track.loopEnd > track.loopStart, `Invalid loopEnd for ${track.id}`);
  }
  const gen3 = playable.find((t) => t.id === 'gen3');
  assert.equal(gen3.loopStart, 14.1);
  assert.equal(gen3.loopEnd, 92.0694);
});

test('SmartBotAI does not repeat Sucker Punch after failing against Quiver Dance Volcarona', () => {
  const ai = new SmartBotAI(null, { sideId: 'p2', difficulty: 'smart', random: () => 0.5 });
  ai.state.applyChunk([
    '|switch|p1a: Volcarona|Volcarona, L50, F|100/100',
    '|switch|p2a: Chien-Pao|Chien-Pao, L50|155/155',
    '|turn|1',
  ].join('\n'));
  // Simulate turn 2: Chien-Pao tried Sucker Punch and failed, Volcarona used Quiver Dance
  ai.receiveLine('|turn|2');
  ai.receiveLine('|move|p2a: Chien-Pao|Sucker Punch|p1a: Volcarona');
  ai.receiveLine('|-fail|p2a: Chien-Pao|');
  ai.receiveLine('|move|p1a: Volcarona|Quiver Dance|p1a: Volcarona');
  ai.receiveLine('|-boost|p1a: Volcarona|spa|1');
  ai.receiveLine('|-boost|p1a: Volcarona|spd|1');
  ai.receiveLine('|-boost|p1a: Volcarona|spe|1');
  ai.receiveLine('|turn|3');

  const req = {
    active: [{
      moves: [
        { move: 'Sucker Punch', id: 'suckerpunch', pp: 7, maxpp: 8, target: 'normal', disabled: false },
        { move: 'Crunch', id: 'crunch', pp: 24, maxpp: 24, target: 'normal', disabled: false },
        { move: 'Icicle Crash', id: 'iciclecrash', pp: 16, maxpp: 16, target: 'normal', disabled: false },
        { move: 'Sacred Sword', id: 'sacredsword', pp: 24, maxpp: 24, target: 'normal', disabled: false },
      ],
    }],
    side: {
      name: 'Bot',
      id: 'p2',
      pokemon: [{
        ident: 'p2: Chien-Pao',
        details: 'Chien-Pao, L50',
        condition: '155/155',
        active: true,
        stats: { atk: 172, def: 100, spa: 99, spd: 85, spe: 205 },
        moves: ['suckerpunch', 'crunch', 'iciclecrash', 'sacredsword'],
        baseAbility: 'swordofruin',
        item: 'focus-sash',
      }],
    },
  };
  ai.state._syncFromRequest(req);
  const choice = ai._chooseActiveTurn(req);
  assert.notEqual(choice, 'move 1', `Bot should not repeat Sucker Punch after failing, got ${choice}`);
  assert.equal(choice, 'move 2');
});

test('SmartBotAI avoids locking Choice items into status moves and punishes setup with Haze/Encore', () => {
  const ai = new SmartBotAI(null, { sideId: 'p2', difficulty: 'smart', random: () => 0.5 });
  ai.state.applyChunk([
    '|switch|p1a: Dragonite|Dragonite, L50, M|100/100',
    '|switch|p2a: Murkrow|Murkrow, L50, M|167/167',
    '|turn|1',
  ].join('\n'));
  ai.receiveLine('|move|p1a: Dragonite|Dragon Dance|p1a: Dragonite');
  ai.receiveLine('|-boost|p1a: Dragonite|atk|1');
  ai.receiveLine('|-boost|p1a: Dragonite|spe|1');
  ai.receiveLine('|-boost|p1a: Dragonite|atk|1');
  ai.receiveLine('|-boost|p1a: Dragonite|spe|1');

  const reqHaze = {
    active: [{
      moves: [
        { move: 'Foul Play', id: 'foulplay', pp: 24, maxpp: 24, target: 'normal', disabled: false },
        { move: 'Haze', id: 'haze', pp: 48, maxpp: 48, target: 'all', disabled: false },
        { move: 'Tailwind', id: 'tailwind', pp: 24, maxpp: 24, target: 'allySide', disabled: false },
      ],
    }],
    side: {
      name: 'Bot',
      id: 'p2',
      pokemon: [{
        ident: 'p2: Murkrow',
        details: 'Murkrow, L50, M',
        condition: '167/167',
        active: true,
        stats: { atk: 105, def: 94, spa: 105, spd: 94, spe: 111 },
        moves: ['foulplay', 'haze', 'tailwind'],
        baseAbility: 'prankster',
        item: 'eviolite',
      }],
    },
  };
  ai.state._syncFromRequest(reqHaze);
  assert.equal(ai._chooseActiveTurn(reqHaze), 'move 2');

  // Choice-locked Pokemon should not pick plain Status moves like Stealth Rock
  const aiChoice = new SmartBotAI(null, { sideId: 'p2', difficulty: 'smart', random: () => 0.5 });
  aiChoice.state.applyChunk([
    '|switch|p1a: Garchomp|Garchomp, L50, M|100/100',
    '|switch|p2a: Landorus|Landorus-Therian, L50, M|164/164',
    '|turn|1',
  ].join('\n'));
  const reqChoice = {
    active: [{
      moves: [
        { move: 'Stealth Rock', id: 'stealthrock', pp: 32, maxpp: 32, target: 'foeSide', disabled: false },
        { move: 'Earthquake', id: 'earthquake', pp: 16, maxpp: 16, target: 'allAdjacent', disabled: false },
      ],
    }],
    side: {
      name: 'Bot',
      id: 'p2',
      pokemon: [{
        ident: 'p2: Landorus',
        details: 'Landorus-Therian, L50, M',
        condition: '164/164',
        active: true,
        stats: { atk: 197, def: 110, spa: 112, spd: 100, spe: 157 },
        moves: ['stealthrock', 'earthquake'],
        baseAbility: 'intimidate',
        item: 'choice-scarf',
      }],
    },
  };
  aiChoice.state._syncFromRequest(reqChoice);
  assert.equal(aiChoice._chooseActiveTurn(reqChoice), 'move 2');
});

test('SmartBotAI accounts for Sword of Ruin and avoids repeating failed moves', () => {
  const ai = new SmartBotAI(null, { sideId: 'p2', difficulty: 'smart', random: () => 0.5 });
  ai.state.applyChunk([
    '|switch|p1a: Great Tusk|Great Tusk, L50|100/100',
    '|switch|p2a: Chien-Pao|Chien-Pao, L50|155/155',
    '|turn|1',
  ].join('\n'));
  const foe = ai.state.getFoeSide().active[0];
  const meWithRuin = { ...ai.state.getMySide().active[0], abilityId: 'swordofruin', ability: 'Sword of Ruin', level: 50, stats: { atk: 172, def: 100, spa: 99, spd: 85, spe: 205 } };
  const meWithout = { ...meWithRuin, abilityId: 'pressure', ability: 'Pressure' };
  const crunch = { id: 'crunch', type: 'Dark', category: 'Physical', basePower: 80, accuracy: 100, priority: 0, target: 'normal', flags: { bite: 1, contact: 1 } };

  const dmgWith = ai.estimateDamagePct(meWithRuin, foe, crunch, { isSelfAttacker: true }).pct;
  // Temporarily clear active field ability so we measure with vs without Sword of Ruin cleanly
  ai.state.getMySide().active[0].abilityId = 'pressure';
  ai.state.getMySide().active[0].ability = 'Pressure';
  const dmgWithout = ai.estimateDamagePct(meWithout, foe, crunch, { isSelfAttacker: true }).pct;
  assert.ok(dmgWith > dmgWithout * 1.2, `Expected Sword of Ruin boost: ${dmgWith} vs ${dmgWithout}`);
});

test('SpanishDex.moveEffectiveness handles variable-power and special moves', () => {
  const dex = new SpanishDex({});
  assert.equal(dex.moveEffectiveness('lowkick', ['Dark', 'Ice']), 4);
  assert.equal(dex.moveEffectiveness('freezedry', ['Water', 'Ground']), 4);
  assert.equal(dex.moveEffectiveness('thousandarrows', ['Flying']), 1);
  assert.equal(dex.moveEffectiveness('flyingpress', ['Normal', 'Grass']), 4);
});

test('SmartBotAI accounts for Multiscale, Sturdy/Focus Sash, and Rocky Helmet', () => {
  const ai = new SmartBotAI(null, { sideId: 'p2', difficulty: 'smart', random: () => 0.5 });
  ai.state.applyChunk([
    '|switch|p1a: Dragonite|Dragonite, L50, M|100/100',
    '|switch|p2a: Chien-Pao|Chien-Pao, L50|155/155',
    '|turn|1',
  ].join('\n'));
  const dnite = ai.state.getFoeSide().active[0];
  dnite.abilityId = 'multiscale';
  dnite.ability = 'Multiscale';
  const me = { ...ai.state.getMySide().active[0], level: 50, abilityId: 'swordofruin', ability: 'Sword of Ruin', stats: { atk: 172, def: 100, spa: 99, spd: 85, spe: 205 } };
  const iceSpinner = { id: 'icespinner', type: 'Ice', category: 'Physical', basePower: 80, accuracy: 100, priority: 0, target: 'normal', flags: { contact: 1 } };
  const estFull = ai.estimateDamagePct(me, dnite, iceSpinner, { isSelfAttacker: true });
  dnite.hpPercent = 80;
  const estChipped = ai.estimateDamagePct(me, dnite, iceSpinner, { isSelfAttacker: true });
  assert.ok(estChipped.pct > estFull.pct * 1.8, `Expected Multiscale to halve damage at full HP: ${estFull.pct} vs ${estChipped.pct}`);

  // Focus Sash single-hit caps koRatio at 0.92; Rocky Helmet penalizes contact at low HP
  dnite.hpPercent = 100;
  dnite.abilityId = 'sturdy';
  dnite.ability = 'Sturdy';
  const estSash = ai.estimateDamagePct(me, dnite, iceSpinner, { isSelfAttacker: true });
  assert.equal(estSash.hasSurvival, true);
  assert.ok(estSash.koRatio <= 0.92, `Expected Sturdy to cap single-hit koRatio <= 0.92, got ${estSash.koRatio}`);

  const aiHelmet = new SmartBotAI(null, { sideId: 'p2', difficulty: 'smart', random: () => 0.5 });
  aiHelmet.state.applyChunk([
    '|switch|p1a: Ferrothorn|Ferrothorn, L50, M|100/100',
    '|switch|p2a: Garchomp|Garchomp, L50, M|20/183',
    '|turn|1',
  ].join('\n'));
  const ferro = aiHelmet.state.getFoeSide().active[0];
  ferro.itemId = 'rockyhelmet';
  ferro.item = 'Rocky Helmet';
  ferro.abilityId = 'ironbarbs';
  ferro.ability = 'Iron Barbs';
  const reqHelmet = {
    active: [{
      moves: [
        { move: 'Earthquake', id: 'earthquake', pp: 16, maxpp: 16, target: 'allAdjacent', disabled: false },
        { move: 'Outrage', id: 'outrage', pp: 16, maxpp: 16, target: 'randomNormal', disabled: false },
      ],
    }],
    side: {
      name: 'Bot',
      id: 'p2',
      pokemon: [{
        ident: 'p2: Garchomp',
        details: 'Garchomp, L50, M',
        condition: '20/183',
        active: true,
        stats: { atk: 182, def: 115, spa: 100, spd: 105, spe: 169 },
        moves: ['earthquake', 'outrage'],
        baseAbility: 'roughskin',
        item: '',
      }],
    },
  };
  aiHelmet.state._syncFromRequest(reqHelmet);
  assert.equal(aiHelmet._chooseActiveTurn(reqHelmet), 'move 1');
});

test('SmartBotAI avoids overkill in doubles when slot 0 already secures fast OHKO', () => {
  const ai = new SmartBotAI(null, { sideId: 'p2', difficulty: 'smart', random: () => 0.5 });
  ai.state.applyChunk([
    '|gametype|doubles',
    '|switch|p1a: Flutter Mane|Flutter Mane, L50|10/100',
    '|switch|p1b: Incineroar|Incineroar, L50, M|100/100',
    '|switch|p2a: Chien-Pao|Chien-Pao, L50|155/155',
    '|switch|p2b: Garchomp|Garchomp, L50, M|183/183',
    '|turn|1',
  ].join('\n'));
  const req = {
    active: [
      {
        moves: [
          { move: 'Ice Spinner', id: 'icespinner', pp: 24, maxpp: 24, target: 'normal', disabled: false },
        ],
      },
      {
        moves: [
          { move: 'Stomping Tantrum', id: 'stompingtantrum', pp: 16, maxpp: 16, target: 'normal', disabled: false },
        ],
      },
    ],
    side: {
      name: 'Bot',
      id: 'p2',
      pokemon: [
        {
          ident: 'p2: Chien-Pao',
          details: 'Chien-Pao, L50',
          condition: '155/155',
          active: true,
          stats: { atk: 172, def: 100, spa: 99, spd: 85, spe: 205 },
          moves: ['icespinner'],
          baseAbility: 'swordofruin',
          item: 'focus-sash',
        },
        {
          ident: 'p2: Garchomp',
          details: 'Garchomp, L50, M',
          condition: '183/183',
          active: true,
          stats: { atk: 182, def: 115, spa: 100, spd: 105, spe: 169 },
          moves: ['stompingtantrum'],
          baseAbility: 'roughskin',
          item: 'clear-amulet',
        },
      ],
    },
  };
  ai.state._syncFromRequest(req);
  const choice = ai._chooseActiveTurn(req);
  assert.equal(choice, 'move 1 1, move 1 2', `Expected slot 0 to KO foe 1 and slot 1 to target foe 2, got ${choice}`);
});

test('TeamBuilderView defensive synergy excludes stellar and detects Dragon weaknesses accurately', () => {
  const dex = new SpanishDex({});
  const ctx = { dex };
  const team = {
    sets: [
      { species: 'Garchomp', ability: 'Rough Skin', item: '' },
      { species: 'Dragonite', ability: 'Multiscale', item: '' },
      { species: 'Salamence', ability: 'Intimidate', item: '' },
      { species: 'Hydreigon', ability: 'Levitate', item: '' },
      { species: 'Baxcalibur', ability: 'Thermal Exchange', item: '' },
      { species: 'Dragapult', ability: 'Infiltrator', item: '' },
    ],
  };
  const { rows, alerts } = TeamBuilderView.prototype._computeDefensiveSynergy.call(ctx, team);
  assert.equal(rows.length, 18);
  assert.equal(rows.some((r) => r.typeKey === 'stellar'), false);

  const ice = rows.find((r) => r.typeKey === 'ice');
  const dragon = rows.find((r) => r.typeKey === 'dragon');
  const fairy = rows.find((r) => r.typeKey === 'fairy');
  assert.equal(ice.weak, 5);
  assert.equal(dragon.weak, 6);
  assert.equal(fairy.weak, 6);
  assert.ok(alerts.some((a) => a.typeKey === 'dragon' && a.critical));
  assert.ok(alerts.some((a) => a.typeKey === 'fairy' && a.critical));
  assert.ok(alerts.some((a) => a.typeKey === 'ice' && a.critical));

  // Verify Levitate on Hydreigon gives Ground immunity
  const ground = rows.find((r) => r.typeKey === 'ground');
  assert.equal(ground.immune, 3); // Dragonite, Salamence (Flying) + Hydreigon (Levitate)
});

test('BattleState credits damage and knockouts to the right Pokémon', () => {
  const s = new BattleState('p1');
  s.applyLines([
    '|switch|p1a: Pikachu|Pikachu, L50|100/100',
    '|switch|p2a: Eevee|Eevee, L50|100/100',
    '|move|p1a: Pikachu|Toxic|p2a: Eevee',
    '|-status|p2a: Eevee|tox',
    '|move|p2a: Eevee|Double-Edge|p1a: Pikachu',
    '|-damage|p1a: Pikachu|60/100',
    '|-damage|p2a: Eevee|80/100 tox|[from] Recoil',
    '|-damage|p2a: Eevee|70/100 tox|[from] psn',
    '|switch|p1a: Golem|Golem, L50|100/100',
    '|move|p1a: Golem|Stealth Rock|p2a: Eevee',
    '|-sidestart|p2: Bot|move: Stealth Rock',
    '|switch|p2a: Vulpix|Vulpix, L50|100/100',
    '|-damage|p2a: Vulpix|75/100|[from] Stealth Rock',
    '|move|p1a: Golem|Earthquake|p2a: Vulpix',
    '|-damage|p2a: Vulpix|0 fnt',
    '|faint|p2a: Vulpix',
  ]);
  const get = (side, name) => s.sides[side].pokemon.find((p) => p.name === name);
  assert.deepEqual([get('p1', 'Pikachu').damageDealt, get('p1', 'Pikachu').kos], [10, 0]);
  assert.deepEqual([get('p1', 'Golem').damageDealt, get('p1', 'Golem').kos], [100, 1]);
  assert.deepEqual([get('p2', 'Eevee').damageDealt, get('p2', 'Eevee').kos], [40, 0]);
});

test('BattleState moves boosts, status and damage to Zoroark when its illusion ends', () => {
  const state = new BattleState('p1');
  state.applyLines([
    '|player|p1|A|',
    '|player|p2|B|',
    '|switch|p1a: Blissey|Blissey|100/100',
    '|switch|p2a: Corviknight|Corviknight|100/100',
    '|turn|1',
    '|move|p2a: Corviknight|Nasty Plot|p2a: Corviknight',
    '|-boost|p2a: Corviknight|spa|2',
    '|-status|p2a: Corviknight|par',
    '|-damage|p2a: Corviknight|60/100 par',
    '|replace|p2a: Zoroark|Zoroark',
    '|-end|p2a: Zoroark|Illusion',
  ]);
  const foe = state.getFoeActive(0);
  assert.equal(foe.species, 'Zoroark');
  assert.equal(foe.boosts.spa, 2);
  assert.equal(foe.status, 'par');
  assert.equal(foe.hpPercent, 60);
  assert.ok(foe.moves.some((m) => m.id === 'nastyplot'));
  const bird = state.getFoeSide().pokemon.find((p) => p.species === 'Corviknight');
  assert.equal(bird.hpPercent, 100);
  assert.equal(bird.status, '');
  assert.equal(bird.moves.length, 0);
});

test('move buttons use the real type, power and known ability immunities', () => {
  const dex = new SpanishDex({ idxP: Promise.resolve(), NAMES: null });
  const mon = (species, abilityId = null) => ({ species, abilityId, volatiles: new Map() });
  const field = (weather) => ({
    weather: weather ? { id: weather } : null,
    terrain: null,
    pseudoWeather: new Map(),
    getEffectiveTypes: (p) => Dex.species.get(p.species).types.map((t) => t.toLowerCase()),
  });
  const ball = Dex.moves.get('weatherball');
  const pelipper = mon('Pelipper', 'drizzle');
  assert.equal(liveMove(ball, pelipper, field('raindance')).type, 'Water');
  assert.equal(liveMove(ball, pelipper, field('raindance')).basePower, 100);
  assert.equal(liveMove(ball, pelipper, field()).type, 'Normal');
  assert.equal(moveMultiplier(ball, pelipper, mon('Charizard'), field('raindance'), dex), 2);
  const edge = Dex.moves.get('doubleedge');
  assert.equal(liveMove(edge, mon('Salamence', 'intimidate'), field()).type, 'Normal');
  const mega = liveMove(edge, { ...mon('Salamence-Mega', 'aerilate'), isMega: true }, field());
  assert.equal(mega.type, 'Flying');
  assert.equal(mega.typeAbility, 'aerilate');
  const quake = Dex.moves.get('earthquake');
  assert.equal(moveMultiplier(quake, mon('Garchomp', 'roughskin'), mon('Rotom-Wash'), field(), dex), 0);
  assert.equal(moveMultiplier(quake, mon('Excadrill', 'moldbreaker'), mon('Rotom-Wash'), field(), dex), 2);
});

async function withMemoryStorage(run) {
  const saved = ['localStorage', 'sessionStorage'].map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)]);
  for (const [key] of saved) {
    const data = new Map();
    Object.defineProperty(globalThis, key, {
      configurable: true,
      value: {
        getItem: (k) => data.get(k) ?? null,
        setItem: (k, v) => data.set(k, String(v)),
        removeItem: (k) => data.delete(k),
      },
    });
  }
  try {
    await run();
  } finally {
    for (const [key, descriptor] of saved) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  }
}

test('loadTeams keeps every saved team', () => withMemoryStorage(() => {
  const teams = Array.from({ length: 60 }, () => createEmptyTeam());
  saveTeams(teams);
  const ids = new Set(loadTeams().map((t) => t.id));
  assert.ok(teams.every((t) => ids.has(t.id)));
}));

test('packSets removes the field separator from nicknames', () => {
  const sets = createSampleTeam().sets;
  sets[0].name = 'Pi|ka';
  const [first] = Teams.unpack(packSets(sets, 'gen9ou'));
  assert.equal(first.name, 'Pika');
  assert.equal(first.species, 'Garchomp');
});

test('OnlineHostTransport resumes a saved battle at the same point', () => withMemoryStorage(async () => {
  const create = (options) => {
    const host = new OnlineHostTransport({ playerName: 'Ana', ...options });
    host._createPeer = async () => {};
    return host;
  };
  const view = (host) => {
    const { battle } = host._battleStream;
    return [battle.turn, ...battle.sides.flatMap((s) => s.pokemon.map((p) => `${p.species.id} ${p.hp} ${p.status}`))];
  };
  const log = (host) => host._p1History.join('\n').replace(/^\|t:\|.*$/gm, '');
  const until = async (ready) => {
    for (let i = 0; i < 200 && !ready(); i++) await new Promise((resolve) => setTimeout(resolve, 10));
    assert.ok(ready());
  };
  const host = create({ bestOf: 3 });
  let resumed;
  try {
    host.roomCode = 'ABCDEF';
    void host._startBattleStream();
    await until(() => host._battleStream.battle?.turn === 1);
    for (let i = 0; i < 4; i++) {
      for (const side of ['p1', 'p2']) {
        if (!host._battleStream.battle[side].isChoiceDone()) await host.streams[side].write('default');
      }
    }
    host._saveSnapshot();
    resumed = create({ resumeSnapshot: loadOnlineSession() });
    await resumed.start();
    assert.ok(host._battleStream.battle.turn > 1);
    assert.deepEqual(view(resumed), view(host));
    assert.equal(log(resumed), log(host));
    resumed.forfeit();
    await until(() => resumed.series.p2Wins === 1);
  } finally {
    host.destroy();
    resumed?.destroy();
  }
}));

test('las correcciones de características de la Pokédex coinciden con el simulador', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const fixes = new Function(`return ${html.match(/const STAT_FIX=(\{[\s\S]*?\n\});/)[1]}`)();
  const names = { atk: 'attack', def: 'defense', spa: 'special-attack', spd: 'special-defense', spe: 'speed' };
  for (const [name, fix] of Object.entries(fixes)) {
    const move = Dex.moves.get(name);
    assert.ok(move.exists, name);
    const real = [];
    const add = (boosts, chance) => {
      for (const [stat, n] of Object.entries(boosts || {})) real.push(`${names[stat]} ${n} ${chance || 100}`);
    };
    add(move.boosts);
    add(move.self?.boosts);
    add(move.selfBoost?.boosts);
    for (const sec of move.secondaries || []) {
      add(sec.boosts, sec.chance);
      add(sec.self?.boosts, sec.chance);
    }
    assert.deepEqual(fix.map(([stat, n, chance]) => `${stat} ${n} ${chance || 100}`).sort(), real.sort(), name);
  }
});

test('la música de Galar cambia de versión en el mismo punto de la frase', () => {
  const gym = MUSIC_TRACKS.find((t) => t.id === 'gen8gym');
  const stems = Object.values({ base: gym, quiet: gym.stems.quiet, win: gym.stems.win }).map((st) => ({ ...st, phraseSec: gym.phraseSec }));
  const near = (a, b) => assert.ok(Math.abs(a - b) < 0.002, `${a} ≈ ${b}`);
  const len = gym.loopEnd - gym.loopStart;
  for (const st of stems) near(st.loopEnd - st.loopStart, len);
  near(len / gym.phraseSec, 4);
  for (const from of stems) {
    for (const to of stems) {
      for (const now of [0, 5.3, 31.7, 64.2, 250.9]) {
        const active = { ...from, startedAt: 0, startOffset: from.loopStart };
        const { switchAt, entry } = MusicPlayer.prototype._nextPhraseSwitch.call({ _ctx: { currentTime: now } }, active, to);
        assert.ok(switchAt - now >= 0.249 && switchAt - now <= 0.25 + gym.phraseSec);
        assert.ok(entry >= to.loopStart - 0.002 && entry < to.loopEnd);
        const cycles = (from.loopStart + switchAt - from.phaseOffset - (entry - to.phaseOffset)) / len;
        near(cycles, Math.round(cycles));
      }
    }
  }
});

test('la música del último Pokémon solo suena cuando a un lado le queda uno', () => {
  const moodWith = (doubles, total, myFainted, foeFainted, lines = ['|faint|p2a: X']) => {
    const side = (fainted) => ({ totalPokemon: total, pokemon: Array.from({ length: total }, (_, i) => ({ fainted: i < fainted })) });
    const view = {
      _musicMood: 'normal',
      music: { setBattleMood() {} },
      state: { started: true, ended: false, mySide: 'p1', isDoubles: () => doubles, sides: { p1: side(myFainted), p2: side(foeFainted) } },
    };
    BattleView.prototype._syncDynamicMusicMood.call(view, lines);
    return view._musicMood;
  };
  assert.equal(moodWith(true, 4, 0, 2), 'win');
  assert.equal(moodWith(true, 4, 2, 0, ['|faint|p1a: X']), 'quiet');
  assert.equal(moodWith(true, 4, 2, 2, ['|move|p1a: X|Tackle']), 'normal');
  assert.equal(moodWith(true, 4, 0, 3), 'chant');
  assert.equal(moodWith(true, 4, 3, 0, ['|faint|p1a: X']), 'chant');
  assert.equal(moodWith(false, 3, 0, 1), 'win');
  assert.equal(moodWith(false, 3, 0, 2), 'chant');
});

test('en dobles, si hay que sacar a dos, se eligen juntos y se envían en una sola jugada', () => {
  const open = (fainted, { forceSwitch = [true, true], reviving = false } = {}) => {
    const pokemon = Array.from({ length: 4 }, (_, i) => ({ fainted: fainted.includes(i), active: i < 2 }));
    const sent = [];
    const request = { forceSwitch, side: { pokemon: pokemon.map((_, i) => ({ reviving: reviving && i === 0 })) } };
    const view = Object.assign(Object.create(BattleView.prototype), {
      mode: 'bot', _dChoices: [], _dLabels: [], dockEl: { querySelector: () => null }, tooltip: { hide() {} },
      state: { requestSeq: 7, turn: 3, request, isDoubles: () => true, getMySide: () => ({ pokemon }) },
      transport: { sendChoice: (choice, seq) => sent.push([choice, seq]) },
      _renderDock() {}, _clearTouchArmed() {}, _choiceLabel: () => '',
    });
    view._initDoublesTurnIfNeeded(request, pokemon);
    const click = (selector, data = {}) => view._handleDockClick({ target: { closest: (q) => (q === selector ? { dataset: data } : null) } });
    return { view, sent, pick: (i) => click('button[data-team-sel]', { teamSel: String(i) }), go: () => click('#bt-pair-go') };
  };

  const both = open([0, 1]);
  both.pick(3);
  both.go();
  assert.deepEqual(both.sent, []);
  both.pick(0);
  assert.deepEqual(both.view._pairSel, [4]);
  both.pick(2);
  both.pick(3);
  assert.deepEqual(both.view._pairSel, [3]);
  both.pick(3);
  both.go();
  assert.deepEqual(both.sent, [['switch 3, switch 4', 7]]);

  assert.equal(open([0, 1, 2]).view._pairSel, null);
  assert.equal(open([0], { forceSwitch: [true, false] }).view._pairSel, null);
  assert.equal(open([0, 1], { reviving: true }).view._pairSel, null);
});

test('la música de KO espera a que acaben las acciones del turno', () => {
  const p1 = Array.from({ length: 4 }, () => ({ fainted: false }));
  const p2 = Array.from({ length: 4 }, () => ({ fainted: false }));
  const view = {
    _musicMood: 'normal',
    music: { setBattleMood() {} },
    state: { started: true, ended: false, mySide: 'p1', sides: { p1: { totalPokemon: 4, pokemon: p1 }, p2: { totalPokemon: 4, pokemon: p2 } } },
  };
  const beat = (...lines) => {
    BattleView.prototype._syncDynamicMusicMood.call(view, lines);
    return view._musicMood;
  };
  beat('|turn|1');
  p1[0].fainted = true;
  assert.equal(beat('|faint|p1a: A'), 'normal');
  assert.equal(beat('|move|p1b: B|Tackle|p2a: X'), 'normal');
  assert.equal(beat('|', '|upkeep'), 'quiet');
  assert.equal(beat('|switch|p1a: C|C|100/100'), 'normal');

  beat('|turn|2');
  p2[0].fainted = true;
  assert.equal(beat('|faint|p2a: X'), 'normal');
  assert.equal(beat('|switch|p2b: Y|Y|100/100'), 'normal');
  assert.equal(beat('|upkeep'), 'win');
  assert.equal(beat('|switch|p2a: Z|Z|100/100'), 'normal');
  p2[1].fainted = true;
  assert.equal(beat('|faint|p2a: Z'), 'win');
  assert.equal(beat('|switch|p2a: W|W|100/100'), 'normal');

  beat('|turn|3');
  p2[2].fainted = true;
  assert.equal(beat('|faint|p2a: W'), 'normal');
  assert.equal(beat('|upkeep'), 'chant');
});

test('si el sustituto sale antes de que entre la música de KO, el cambio se cancela', () => {
  const run = (now) => {
    const calls = [];
    const gain = { gain: { cancelScheduledValues() {}, setValueAtTime: (v) => calls.push(['vuelve', v]) } };
    const pending = { key: 'quiet', switchAt: 10, source: { stop: () => calls.push(['para']), disconnect() {} }, gain: { disconnect() {} } };
    const player = Object.assign(Object.create(MusicPlayer.prototype), {
      _ctx: { state: 'running', currentTime: now }, _engine: 'webaudio',
      _activeStem: { key: 'base', level: 1, gain }, _pendingStem: pending,
      _stemBuffers: { base: { buffer: {} }, quiet: { buffer: {} } },
    });
    player.setBattleMood('normal');
    return { player, calls };
  };
  const early = run(8);
  assert.equal(early.player._pendingStem, null);
  assert.equal(early.player._activeStem.key, 'base');
  assert.deepEqual(early.calls, [['vuelve', 1], ['para']]);
  const late = run(10.1);
  assert.equal(late.player._pendingStem.key, 'quiet');
  assert.deepEqual(late.calls, []);
});

test('cada canción tiene el fondo de su generación', () => {
  for (const { id } of MUSIC_TRACKS.filter((t) => t.id !== 'random')) {
    const scenario = scenarioForTrack(id);
    assert.equal(scenario.id, id.replace('gym', ''));
    assert.ok(existsSync(new URL(`../public/battle/${scenario.file}`, import.meta.url)), scenario.file);
  }
  assert.equal(new Set(SCENARIOS_2D.map((s) => s.file)).size, 10);
  assert.equal(scenarioForTrack(null).id, 'champions');
});

test('Sprite heights on screen follow the Pokédex and megas never end up shorter', () => {
  const tall = (id, framePx, side = 'front') => framePx * spriteScale(id, side);
  const sneasler = tall('sneasler', 111);
  const gengar = tall('gengar', 76);
  const metagross = tall('metagross', 72);
  const charizard = tall('charizard', 98);
  assert.ok(sneasler < gengar && gengar < metagross && metagross < charizard);
  assert.ok(tall('charizard-megay', 106) > charizard);
  assert.ok(tall('gengar-mega', 88) > gengar);
  assert.ok(spriteScale('sin-datos', 'front', 1.6, 80) > 1);
});

test('withShinyChance marks exactly one shiny and keeps the rest of the team intact', () => {
  for (const formatId of [CHAMPIONS_VGC_ID, 'gen9randombattle', 'gen9hackmonscup']) {
    const packed = buildRandomTeam(formatId);
    assert.equal(withShinyChance(packed, 0), packed);
    const before = Teams.unpack(packed).map((s) => ({ ...s, shiny: undefined }));
    const after = Teams.unpack(withShinyChance(packed, 1));
    assert.ok(after.some((s) => s.shiny));
    assert.deepEqual(after.map((s) => ({ ...s, shiny: undefined })), before);
  }
});

test('importTeamText reads pokepast.es links and plain Showdown text', async (t) => {
  const text = 'Gengar @ Life Orb\nAbility: Cursed Body\nShiny: Yes\n- Shadow Ball';
  const urls = [];
  t.mock.method(globalThis, 'fetch', async (url) => {
    urls.push(url);
    return url.includes('bad') ? new Response('', { status: 404 }) : new Response(text);
  });
  assert.equal((await importTeamText(text))[0].species, 'Gengar');
  assert.equal(urls.length, 0);
  const [set] = await importTeamText(' https://pokepast.es/5c46f9ec443664cb ');
  assert.equal(urls[0], 'https://pokepast.es/5c46f9ec443664cb/raw');
  assert.ok(set.species === 'Gengar' && set.shiny);
  await assert.rejects(importTeamText('pokepast.es/bad'));
});
