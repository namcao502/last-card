// Achievements: per-game tally from the log, unlock rules, and the room -> directory -> API flow.
import { env } from 'cloudflare:workers';
import { describe, expect, it } from 'vitest';
import { createGame, DEFAULT_CONFIG, type Card, type CardKind, type GameState, type LogEntry } from '@last-card/engine';
import type { AchievementId, AchievementsResponse } from '@last-card/protocol';
import {
  achievementProgress, addGame, ALL_SPECIAL_KINDS, EMPTY_PROGRESS, gameFacts, nextTally, type GameFacts, type GameTally,
} from '../src/achievements';
import { DIRECTORY_NAME } from '../src/directory';
import { api, connect, emulatorToken, newRoomCode } from './helpers';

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
  ({ comeback: false, ironSkin: false, lastStanding: false, overloaded: false, biggestPlay: 0, blocks: 0, kinds: [], ...over });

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

  it('last standing needs an overloaded opponent, not just one who left', () => {
    const left = won(after(newGame(), [{ kind: 'system', actorId: 'b', text: 'left the game' }]), cardsOf(3));
    expect(gameFacts(left, tallyOf(left), 'a').lastStanding).toBe(false);
    const out = won(after(newGame(), [{ kind: 'eliminate', actorId: 'b' }]), cardsOf(3));
    expect(gameFacts(out, tallyOf(out), 'a').lastStanding).toBe(true);
    expect(gameFacts(out, tallyOf(out), 'b').overloaded).toBe(true);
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

describe('GET /api/achievements/me', () => {
  const mine = async (uid: string): Promise<AchievementsResponse> => {
    const res = await api('/api/achievements/me', { token: emulatorToken({ sub: uid }) });
    expect(res.status).toBe(200);
    return res.json<AchievementsResponse>();
  };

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
    const over = await host.waitState((s) => s.meta.myUnlocked !== undefined);
    expect(over.meta.myUnlocked).toEqual(['firstGame', 'firstWin']);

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
    expect((await host.waitState((s) => s.meta.phase === 'gameOver')).meta.myUnlocked).toBeUndefined();
    expect((await mine('achSolo')).every((a) => a.value === 0 && a.unlockedAt === null)).toBe(true);
  });

  it('games recorded before achievements existed count, and an unlock is reported once', async () => {
    const directory = env.DIRECTORY.getByName(DIRECTORY_NAME);
    const { runInDurableObject } = await import('cloudflare:test');
    await runInDurableObject(directory, async (_d, state) => {
      state.storage.sql.exec("INSERT INTO player_stats (uid, name, photo_url, games, wins, updated_at) VALUES ('achOld', 'Old', NULL, 30, 10, 1)");
    });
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
