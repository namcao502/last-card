import { describe, it, expect } from 'vitest';
import { activeId } from '@last-card/engine';
import {
  PRACTICE_ME, startPractice, applyPracticeMove, nextBotMove, safeBotMove, toView, practiceTimeoutMove,
} from './practice-game';

describe('practice-game', () => {
  it('practiceTimeoutMove_DrawsOnMyTurn', () => {
    const s = { ...startPractice(2, 'Me', 'seed-a'), turnIndex: 0 };
    expect(practiceTimeoutMove(s)).toEqual({ type: 'draw', playerId: PRACTICE_ME });
  });

  it('practiceTimeoutMove_NullOnBotTurn', () => {
    const s = { ...startPractice(2, 'Me', 'seed-a'), turnIndex: 1 };
    expect(practiceTimeoutMove(s)).toBeNull();
  });

  it('toView_PassesTurnDeadline', () => {
    const s = startPractice(2, 'Me', 'seed-a');
    expect(toView(s).pub.turnDeadline).toBeNull();
    expect(toView(s, undefined, 123).pub.turnDeadline).toBe(123);
  });

  it('startPractice_FiveColours_AddsPurple', () => {
    const purple = (s: ReturnType<typeof startPractice>) => s.drawPile.filter((c) => c.color === 'purple').length;
    expect(purple(startPractice(2, 'Me', 'seed-a', 5))).toBeGreaterThan(0);
    expect(purple(startPractice(2, 'Me', 'seed-a'))).toBe(0);
  });
  it('startPractice_DealsHandsToAllPlayers', () => {
    const s = startPractice(3, 'Me', 'seed-a');
    expect(s.players).toHaveLength(4);
    expect(s.players[0].id).toBe(PRACTICE_ME);
    expect(s.players[1].id).toBe('bot-1');
    for (const p of s.players) expect(p.hand.length).toBeGreaterThan(0);
  });

  it('applyPracticeMove_IllegalMove_Throws', () => {
    const s = startPractice(2, 'Me', 'seed-a');
    expect(() => applyPracticeMove(s, { type: 'draw', playerId: 'bot-1' })).toThrow('Not your turn');
  });

  it('applyPracticeMove_Draw_AdvancesTurn', () => {
    const s = startPractice(2, 'Me', 'seed-a');
    const humanFirst = activeId(s) === PRACTICE_ME;
    const mover = activeId(s)!;
    const r = applyPracticeMove(s, { type: 'draw', playerId: mover });
    expect(r.state).not.toBe(s);
    expect(r.state.log.length).toBeGreaterThan(s.log.length);
    expect(humanFirst || mover.startsWith('bot')).toBe(true);
  });

  it('nextBotMove_HumanTurn_ReturnsNull', () => {
    const s = { ...startPractice(2, 'Me', 'seed-a') };
    s.turnIndex = 0;
    expect(nextBotMove(s)).toBeNull();
  });

  it('nextBotMove_BotTurn_ReturnsMove', () => {
    const s = { ...startPractice(2, 'Me', 'seed-a'), turnIndex: 1 };
    const m = nextBotMove(s);
    expect(m).not.toBeNull();
    expect(m!.playerId).toBe('bot-1');
  });

  it('toView_HidesBotHands', () => {
    const s = startPractice(3, 'Me', 'seed-a');
    const v = toView(s);
    expect(v.hand.cards).toEqual(s.players[0].hand);
    const exposed = JSON.stringify({ pub: v.pub, seats: v.seats });
    for (const bot of s.players.slice(1)) for (const c of bot.hand) expect(exposed).not.toContain(`"${c.id}"`);
    expect(v.seats).toHaveLength(4);
    expect(v.seats[1]).toMatchObject({ id: 'bot-1', isBot: true, handCount: s.players[1].hand.length, seatIndex: 1 });
    expect(Object.keys(v.seats[1])).not.toContain('hand');
    expect(v.meta).toMatchObject({ hostId: PRACTICE_ME, code: 'PRACTICE', paused: false });
    expect(v.pub.turnDeadline).toBeNull();
  });

  it('practiceLoop_BotsOnly_FinishesWithinLimit', () => {
    let s = startPractice(3, 'Me', 'seed-loop');
    for (let i = 0; i < 2000 && s.phase !== 'gameOver'; i++) {
      const id = activeId(s)!;
      const move = safeBotMove(s, id);
      s = applyPracticeMove(s, move).state;
    }
    expect(s.phase).toBe('gameOver');
  });
});
