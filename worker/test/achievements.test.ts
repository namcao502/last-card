// Achievements: per-game tally from the log, unlock rules, and the room -> directory -> API flow.
import { env } from 'cloudflare:workers';
import { runInDurableObject } from 'cloudflare:test';
import { describe, expect, it, vi } from 'vitest';
import { applyMove, createGame, DEFAULT_CONFIG, WIN_TEXT, type Card, type CardKind, type GameState, type LogEntry } from '@last-card/engine';
import type { AchievementId, AchievementsResponse, LeaderboardEntry, Profile } from '@last-card/protocol';
import {
  achievementProgress, addGame, liveSignature, ALL_SPECIAL_KINDS, EMPTY_PROGRESS, gameFacts, nextTally, type GameFacts, type GameTally,
} from '../src/achievements';
import { DIRECTORY_NAME } from '../src/directory';
import { editGame } from './game-helpers';
import { api, connect, emulatorToken, newRoomCode, type RoomClient } from './helpers';

const card = (kind: CardKind, id: string = kind): Card => ({ id, kind, color: 'black', value: null });
const cardsOf = (n: number): Card[] => Array.from({ length: n }, (_, i) => card('wild', `x${i}`));

function newGame(seed = 's1'): GameState {
  return createGame([{ id: 'a', name: 'A', isBot: false }, { id: 'b', name: 'B', isBot: false }], DEFAULT_CONFIG, seed);
}
/** The game after `entries` were logged (seq assigned), with optional hands. */
function after(game: GameState, entries: Array<Partial<LogEntry>>, hands: Record<string, Card[]> = {}): GameState {
  const log = entries.map((e, i): LogEntry => ({ seq: game.eventSeq + i, actorId: 'a', actorName: 'A', kind: 'play', text: '', ...e }));
  return {
    ...game, log: [...game.log, ...log], eventSeq: game.eventSeq + entries.length,
    players: game.players.map((p) => ({ ...p, hand: hands[p.id] ?? p.hand })),
  };
}
const tallyOf = (...states: GameState[]): GameTally =>
  states.reduce<GameTally | undefined>((t, s) => nextTally(t, s), undefined)!;
const won = (game: GameState, hand: Card[] = []): GameState => ({
  ...game, phase: 'gameOver', winnerId: 'a', players: game.players.map((p) => (p.id === 'a' ? { ...p, hand } : p)),
});
const facts = (over: Partial<GameFacts> = {}): GameFacts =>
  ({ comeback: false, ironSkin: false, lastStanding: false, overloaded: false, biggestPlay: 0, blocks: 0, kinds: [],
    fiveColors: false, deckOut: false, bigTable: false, bombBlocks: 0, duelWins: 0,
    cleanWin: false, photoFinish: false, survivor: false, timeUp: false, bombs: 0, steals: 0, biggestHit: 0, knockOuts: 0, ...over });

describe('nextTally', () => {
  it('counts each log line once, even when a state is stored again', () => {
    const g = after(newGame(), [{ kind: 'shield' }]);
    const g2 = after(g, [{ kind: 'counter' }]);
    expect(tallyOf(g, g, g2).players.a.blocks).toBe(2);
  });

  it('keeps the peaks after the hand shrinks again', () => {
    const start = newGame();
    const big = after(start, [{ kind: 'draw', drawCount: 12 }], { a: cardsOf(19) });
    const small = after(big, [{ kind: 'play', cards: cardsOf(4) }], { a: cardsOf(1) });
    expect(tallyOf(start, big, small).players.a).toMatchObject({ peakHand: 19, peakDraw: 12, peakPlay: 4 });
  });

  it('counts the cards a /2 made its player draw', () => {
    expect(tallyOf(after(newGame(), [{ kind: 'system', detail: true, cards: cardsOf(10) }])).players.a.peakDraw).toBe(10);
  });

  it('counts bomb blocks and duel wins, also on a tally stored before they existed', () => {
    const g = after(newGame(), [
      { kind: 'shield', text: 'shielded the bomb' }, { kind: 'counter', text: 'countered' }, { kind: 'system', text: 'won the duel against B' },
    ]);
    const old = { seed: 's1', nextSeq: 0, players: { a: { peakHand: 7, peakDraw: 0, peakPlay: 0, blocks: 3, overloaded: false, kinds: [] } } } as unknown as GameTally;
    expect(nextTally(old, g).players.a).toMatchObject({ blocks: 5, bombBlocks: 1, duelWins: 1 });
  });

  it('credits a paid stack to the last other player on it, with the knock-out', () => {
    const chain = after(newGame(), [
      { kind: 'play', actorId: 'a', stackId: 1, cards: [card('draw')] },
      { kind: 'shield', actorId: 'b', stackId: 1 },
      { kind: 'play', actorId: 'a', stackId: 1, cards: [card('mult')] },
    ]);
    const paid = after(chain, [{ kind: 'eliminate', actorId: 'b' }, { kind: 'draw', actorId: 'b', stackId: 1, drawCount: 24 }]);
    const { a, b } = tallyOf(chain, paid, paid).players;
    expect(a).toMatchObject({ biggestHit: 24, knockOuts: 1 });
    expect(b).toMatchObject({ biggestHit: 0, knockOuts: 0 });
    // An ordinary draw is nobody's doing.
    expect(tallyOf(after(newGame(), [{ kind: 'draw', actorId: 'b', drawCount: 1 }])).players.a.biggestHit).toBe(0);
  });

  it('credits a stack played through the real engine', () => {
    const plus: Card = { id: 'plus', kind: 'draw', color: 'black', value: 10 };
    const base = newGame();
    const start: GameState = { ...base, players: base.players.map((p) => (p.id === 'a' ? { ...p, hand: [plus, ...cardsOf(3)] } : { ...p, secondChance: false, hand: cardsOf(25) })) };
    const played = applyMove(start, { type: 'play', playerId: 'a', cardIds: ['plus'], chosenColor: 'red' });
    const end = applyMove(played, { type: 'draw', playerId: 'b' });
    expect(tallyOf(start, played, end).players.a).toMatchObject({ biggestHit: 10, knockOuts: 1 });
  });

  it('counts bombs and steals played', () => {
    const g = after(newGame(), [{ cards: [card('bomb')] }, { cards: [card('steal')] }, { cards: [card('steal')] }]);
    expect(tallyOf(g).players.a).toMatchObject({ bombs: 1, steals: 2 });
  });

  it('starts over for the next game', () => {
    const first = after(newGame('s1'), [{ kind: 'shield' }]);
    expect(tallyOf(first, newGame('s2')).players.a.blocks).toBe(0);
  });

  it('collects special kinds without numbers', () => {
    const g = after(newGame(), [{ cards: [card('eye'), card('number')] }, { cards: [card('eye')] }, { kind: 'shield' }]);
    expect(tallyOf(g).players.a.kinds).toEqual(['eye', 'shield']);
  });
});

describe('gameFacts', () => {
  it('comeback and iron skin need the win', () => {
    const start = newGame();
    const big = after(start, [{ kind: 'draw', drawCount: 10 }], { a: cardsOf(15), b: cardsOf(15) });
    const end = won(big);
    const tally = tallyOf(start, big, end);
    expect(gameFacts(end, tally, 'a')).toMatchObject({ comeback: true, ironSkin: true, lastStanding: false });
    expect(gameFacts(end, tally, 'b')).toMatchObject({ comeback: false, ironSkin: false });
  });

  it('a big starting hand alone is no comeback', () => {
    const base = newGame();
    const start = { ...base, config: { ...base.config, startingHandSize: 15 }, players: base.players.map((p) => ({ ...p, hand: cardsOf(15) })) };
    const end = won(start);
    expect(gameFacts(end, tallyOf(start, end), 'a').comeback).toBe(false);
  });

  it('winning with five colours, on an empty deck and at a table of six people', () => {
    const base = newGame();
    const people = Array.from({ length: 6 }, (_, i) => ({ ...base.players[0], id: i === 0 ? 'a' : `p${i}` }));
    const end = won(after({ ...base, config: { ...base.config, colors: 5 }, players: people }, [{ kind: 'win', text: WIN_TEXT.deckOut }]));
    expect(gameFacts(end, tallyOf(end), 'a')).toMatchObject({ fiveColors: true, deckOut: true, bigTable: true });
    expect(gameFacts(end, tallyOf(end), 'p1')).toMatchObject({ fiveColors: false, deckOut: false, bigTable: false });
    const plain = won(after(base, [{ kind: 'win', text: WIN_TEXT.timeUp }]));
    expect(gameFacts(plain, tallyOf(plain), 'a')).toMatchObject({ fiveColors: false, deckOut: false, bigTable: false });
    const five = { ...end, players: end.players.map((p, i) => (i === 5 ? { ...p, isBot: true } : p)) };
    expect(gameFacts(five, tallyOf(five), 'a').bigTable).toBe(false);
  });

  it('clean win, photo finish, survivor and a win on time', () => {
    const win = (text: string, entries: Array<Partial<LogEntry>>, handA: Card[], handB: Card[]): GameFacts => {
      const end = won(after(newGame(), [...entries, { kind: 'win', text }], { a: handA, b: handB }), handA);
      return gameFacts(end, tallyOf(end), 'a');
    };
    expect(win(WIN_TEXT.emptied, [], [], cardsOf(1))).toMatchObject({ cleanWin: true, photoFinish: true, survivor: false, timeUp: false });
    expect(win(WIN_TEXT.emptied, [{ kind: 'draw', drawCount: 1 }], [], cardsOf(2))).toMatchObject({ cleanWin: false, photoFinish: false });
    expect(win(WIN_TEXT.lastStanding, [], cardsOf(25), cardsOf(1))).toMatchObject({ cleanWin: false, photoFinish: false, survivor: true });
    expect(win(WIN_TEXT.timeUp, [], cardsOf(2), cardsOf(3))).toMatchObject({ timeUp: true, cleanWin: false });
  });

  it('last standing needs an overloaded opponent, not just one who left', () => {
    const left = won(after(newGame(), [{ kind: 'system', actorId: 'b', text: 'left the game' }]), cardsOf(3));
    expect(gameFacts(left, tallyOf(left), 'a').lastStanding).toBe(false);
    const knocked = won(after(newGame(), [{ kind: 'eliminate', actorId: 'b' }]), cardsOf(3));
    const out: GameState = { ...knocked, players: knocked.players.map((p) => (p.id === 'b' ? { ...p, status: 'out' } : p)) };
    expect(gameFacts(out, tallyOf(out), 'a').lastStanding).toBe(true);
    expect(gameFacts(out, tallyOf(out), 'b').overloaded).toBe(true);
    // Fewest cards with an empty deck: someone overloaded earlier, but an opponent is still in.
    const third = { ...out, players: [...out.players, { ...out.players[0], id: 'c', name: 'C', hand: cardsOf(9) }] };
    expect(gameFacts(third, tallyOf(third), 'a').lastStanding).toBe(false);
  });
});

describe('progress', () => {
  const unlocked = (games: number, wins: number, progress = EMPTY_PROGRESS): AchievementId[] =>
    achievementProgress({ games, wins, ...progress }).filter((a) => a.value >= a.goal).map((a) => a.id);

  it('unlocks milestones at their goal', () => {
    expect(unlocked(0, 0)).toEqual([]);
    expect(unlocked(24, 9)).toEqual(['firstGame', 'firstWin']);
    expect(unlocked(100, 50)).toEqual(['firstGame', 'regular', 'veteran', 'firstWin', 'ace', 'legend']);
  });

  it('three wins in a row unlock the streak; a loss starts it over', () => {
    const play = (...wins: boolean[]) => wins.reduce((acc, w) => addGame(acc, w, facts()), EMPTY_PROGRESS);
    expect(unlocked(3, 3, play(true, true, true))).toContain('streak');
    expect(unlocked(4, 3, play(true, true, false, true))).not.toContain('streak');
    expect(play(true, true, false).streak).toBe(0);
  });

  it('adds blocks and kinds up across games', () => {
    const half = Math.floor(ALL_SPECIAL_KINDS.length / 2);
    const one = addGame(EMPTY_PROGRESS, false, facts({ blocks: 13, kinds: ALL_SPECIAL_KINDS.slice(0, half + 1) }));
    expect(unlocked(0, 0, one)).toEqual([]);
    const two = addGame(one, false, facts({ blocks: 12, kinds: ALL_SPECIAL_KINDS.slice(half) }));
    expect(unlocked(0, 0, two)).toEqual(['shieldMaster', 'collector']);
  });
});

describe('second set of achievements', () => {
  it('unlock at their goals; blocks and duels already count mid-game', () => {
    const reached = (f: Partial<GameFacts>): AchievementId[] => achievementProgress({ games: 0, wins: 0, ...addGame(EMPTY_PROGRESS, true, facts(f)) })
      .filter((a) => a.value >= a.goal).map((a) => a.id);
    expect(reached({ fiveColors: true, deckOut: true, bigTable: true, bombBlocks: 1, duelWins: 5 }))
      .toEqual(['fiveColors', 'deckOut', 'bombBlock', 'duelist', 'bigTable']);
    expect(reached({ duelWins: 4, bombs: 9, steals: 9, biggestHit: 19 })).toEqual([]);
    expect(reached({ cleanWin: true, photoFinish: true, survivor: true, timeUp: true, bombs: 10, steals: 10, biggestHit: 20, knockOuts: 1 }))
      .toEqual(['cleanWin', 'photoFinish', 'survivor', 'timeUp', 'bomber', 'thief', 'bigHit', 'knockOut']);
    const signatures = [facts(), facts({ bombBlocks: 1 }), facts({ duelWins: 1 }), facts({ bombs: 1 }), facts({ steals: 1 }), facts({ biggestHit: 1 }), facts({ knockOuts: 1 })].map(liveSignature);
    expect(new Set(signatures).size).toBe(signatures.length);
  });
});

async function myAchievements(uid: string): Promise<AchievementsResponse> {
  const res = await api('/api/achievements/me', { token: emulatorToken({ sub: uid }) });
  expect(res.status).toBe(200);
  return res.json<AchievementsResponse>();
}
/** Give `uid` this record as if it had been played, so its milestones unlock on the next read. */
async function seedStats(uid: string, games: number, wins: number): Promise<void> {
  await runInDurableObject(env.DIRECTORY.getByName(DIRECTORY_NAME), async (_d, state) => {
    state.storage.sql.exec('INSERT INTO player_stats (uid, name, photo_url, games, wins, updated_at) VALUES (?, ?, NULL, ?, ?, 1)', uid, uid, games, wins);
  });
  await myAchievements(uid);
}

describe('GET /api/achievements/me', () => {
  const mine = async (uid: string): Promise<AchievementsResponse['items']> => (await myAchievements(uid)).items;

  it('requires a token', async () => {
    expect((await api('/api/achievements/me')).status).toBe(401);
  });

  it('a finished game unlocks for each player, shown on the results and in the list', async () => {
    const code = await newRoomCode('achHost', { name: 'Hana' });
    const host = await connect(code, 'achHost', { member: true });
    const guest = await connect(code, 'achGuest');
    await guest.act('join', { name: 'Gil' });
    expect(await host.act('start')).toMatchObject({ ok: true });
    expect(await guest.act('becomeAudience')).toMatchObject({ ok: true });
    // An earlier push still in flight may show game over first; the one after recording carries the unlocks.
    // Everyone sees every player's unlocks.
    for (const client of [host, guest]) {
      const over = await client.waitState((s) => s.meta.unlocked !== undefined);
      expect(over.meta.unlocked).toEqual({ achHost: ['firstGame', 'firstWin'], achGuest: ['firstGame'] });
    }

    const hostList = await mine('achHost');
    expect(hostList.find((a) => a.id === 'firstWin')?.unlockedAt).toEqual(expect.any(Number));
    expect(hostList.find((a) => a.id === 'regular')).toMatchObject({ value: 1, goal: 25, unlockedAt: null });
    expect((await mine('achGuest')).filter((a) => a.unlockedAt !== null).map((a) => a.id)).toEqual(['firstGame']);
  });

  it('a game against bots only unlocks nothing', async () => {
    const code = await newRoomCode('achSolo', { name: 'Solo' });
    const host = await connect(code, 'achSolo', { member: true });
    await host.act('addBot');
    await host.act('start');
    await host.act('becomeAudience');
    expect((await host.waitState((s) => s.meta.phase === 'gameOver')).meta.unlocked).toBeUndefined();
    expect((await mine('achSolo')).every((a) => a.value === 0 && a.unlockedAt === null)).toBe(true);
  });

  it('games recorded before achievements existed count, and an unlock is reported once', async () => {
    const directory = env.DIRECTORY.getByName(DIRECTORY_NAME);
    await seedStats('achOld', 30, 10);
    const first = await mine('achOld');
    expect(first.filter((a) => a.unlockedAt !== null).map((a) => a.id)).toEqual(['firstGame', 'regular', 'firstWin', 'ace']);
    expect(await mine('achOld')).toEqual(first);
    const news = await directory.recordGame([{ uid: 'achOld', name: 'Old', photoUrl: null, won: true, facts: facts({ biggestPlay: 5 }) }]);
    expect(news.achOld).toEqual(['bigPlay']);
    // An unlock stays after its live value falls back (a win streak ended by a loss).
    const play = (won: boolean) => directory.recordGame([{ uid: 'achOld', name: 'Old', photoUrl: null, won, facts: facts() }]);
    await play(true);
    expect((await play(true)).achOld).toEqual(['streak']);
    await play(false);
    expect((await mine('achOld')).find((a) => a.id === 'streak')).toMatchObject({ value: 0, unlockedAt: expect.any(Number) as number });
  });
});

describe('unlocks during a game', () => {
  const run: Card[] = [1, 2, 3, 4].map((value) => ({ id: `run${value}`, kind: 'number', color: 'red', value }));
  const unlocks = (client: RoomClient) => client.received.filter((m) => m.type === 'unlocked');
  /** Start the game and let the host play a run of four. */
  async function playRun(code: string, host: RoomClient, uid: string): Promise<void> {
    expect(await host.act('start')).toMatchObject({ ok: true });
    await host.waitState((s) => s.meta.phase === 'playing');
    await editGame(code, (g) => ({
      ...g, currentColor: 'red', turnIndex: g.players.findIndex((p) => p.id === uid),
      discardPile: [{ id: 'top', kind: 'number', color: 'red', value: 9 }],
      players: g.players.map((p) => (p.id === uid ? { ...p, hand: [...run, card('wild', 'w1'), card('wild', 'w2')] } : p)),
    }));
    expect(await host.act('move', { move: { type: 'play', playerId: uid, cardIds: run.map((c) => c.id) } })).toMatchObject({ ok: true });
  }

  it('tells the whole room at once, saves it, and repeats it on the results only', async () => {
    const code = await newRoomCode('lvHost', { name: 'Hana' });
    const host = await connect(code, 'lvHost', { member: true });
    const guest = await connect(code, 'lvGuest');
    await guest.act('join', { name: 'Gil' });
    await playRun(code, host, 'lvHost');
    for (const client of [host, guest]) {
      await vi.waitFor(() => expect(unlocks(client)).toEqual([{ type: 'unlocked', uid: 'lvHost', ids: ['bigPlay'] }]));
    }
    // Saved right away: an abandoned game keeps it. Finished-game milestones still wait.
    const saved = (await myAchievements('lvHost')).items.filter((a) => a.unlockedAt !== null).map((a) => a.id);
    expect(saved).toEqual(['bigPlay']);

    await guest.act('becomeAudience');
    const over = await host.waitState((s) => s.meta.unlocked?.lvHost !== undefined && s.meta.unlocked.lvHost.length > 1);
    expect(over.meta.unlocked?.lvHost).toEqual(['bigPlay', 'firstGame', 'firstWin']);
    expect(unlocks(host)).toHaveLength(1);
  });

  it('stays quiet against bots only', async () => {
    const code = await newRoomCode('lvSolo', { name: 'Solo' });
    const host = await connect(code, 'lvSolo', { member: true });
    await host.act('addBot');
    await playRun(code, host, 'lvSolo');
    await host.act('becomeAudience');
    await host.waitState((s) => s.meta.phase === 'gameOver');
    expect(unlocks(host)).toEqual([]);
    expect((await myAchievements('lvSolo')).items.every((a) => a.unlockedAt === null)).toBe(true);
  });

  it('counts this game on top of the saved totals', async () => {
    const directory = env.DIRECTORY.getByName(DIRECTORY_NAME);
    await directory.recordGame([{ uid: 'lvSum', name: 'S', photoUrl: null, won: false, facts: facts({ blocks: 24 }) }]);
    expect(await directory.unlockLive([{ uid: 'lvSum', facts: facts({ blocks: 0 }) }])).toEqual({});
    expect(await directory.unlockLive([{ uid: 'lvSum', facts: facts({ blocks: 1 }) }])).toEqual({ lvSum: ['shieldMaster'] });
    expect(await directory.unlockLive([{ uid: 'lvSum', facts: facts({ blocks: 2 }) }])).toEqual({});
    // Reading does not add the live game twice: the total is still the finished one.
    expect((await myAchievements('lvSum')).items.find((a) => a.id === 'shieldMaster')?.value).toBe(24);
  });
});

describe('PUT /api/achievements/badge', () => {
  const putBadge = (uid: string, badge: unknown) =>
    api('/api/achievements/badge', { method: 'PUT', token: emulatorToken({ sub: uid }), body: JSON.stringify({ badge }) });

  it('sets and clears an unlocked badge, refuses a locked or unknown one', async () => {
    await seedStats('bdSet', 1, 1);
    expect((await putBadge('bdSet', 'firstWin')).status).toBe(200);
    expect((await myAchievements('bdSet')).badge).toBe('firstWin');
    expect((await putBadge('bdSet', 'legend')).status).toBe(403);
    expect((await putBadge('bdSet', 'nope')).status).toBe(400);
    expect((await myAchievements('bdSet')).badge).toBe('firstWin');
    expect((await putBadge('bdSet', null)).status).toBe(200);
    expect((await myAchievements('bdSet')).badge).toBeNull();
    expect((await api('/api/achievements/badge', { method: 'PUT', body: '{}' })).status).toBe(401);
  });

  it('shows at the table (host, joining player) and on the leaderboard', async () => {
    await seedStats('bdHost', 1, 900);
    await seedStats('bdGuest', 1, 0);
    await putBadge('bdHost', 'legend');
    await putBadge('bdGuest', 'firstGame');
    const code = await newRoomCode('bdHost', { name: 'Hana' });
    const host = await connect(code, 'bdHost', { member: true });
    const guest = await connect(code, 'bdGuest');
    await guest.act('join', { name: 'Gil' });
    const state = await host.waitState((s) => s.seats.length === 2);
    expect(state.seats.map((s) => s.badge)).toEqual(['legend', 'firstGame']);
    // A reconnect after removing the badge clears it from the seat.
    await putBadge('bdHost', null);
    await connect(code, 'bdHost', { member: true });
    await guest.waitState((s) => s.seats.some((x) => x.id === 'bdHost' && x.badge === undefined));

    const res = await api('/api/leaderboard', { token: emulatorToken({ sub: 'viewer' }) });
    const rows = await res.json<LeaderboardEntry[]>();
    expect(rows.find((r) => r.uid === 'bdHost')?.badge).toBeNull();
    expect(rows.find((r) => r.uid === 'bdGuest')?.badge).toBe('firstGame');
  });
});

describe('reward card backs', () => {
  it('a locked back is saved as classic, an unlocked one is kept', async () => {
    const save = async (uid: string) => (await api('/api/profile', {
      method: 'PUT', token: emulatorToken({ sub: uid }),
      body: JSON.stringify({ displayName: 'Hana', avatar: 'photo', tableTheme: 'tea', cardBack: 'royal', sound: true }),
    })).json<Profile>();
    expect((await save('cbNew')).cardBack).toBe('classic');
    await seedStats('cbAce', 10, 10);
    expect((await save('cbAce')).cardBack).toBe('royal');
  });
});
