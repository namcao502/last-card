import type { Card, CardColor } from './cards';
import { maxHandOf } from './config';
import { createRng, shuffle } from './rng';
import { nextActiveIndex, type GameState, type PlayerState, type LogEntry } from './state';

/** Keep the game history bounded so the serialized state stays small. Granular per-effect logging
 *  emits several lines per action, so the cap is generous (only plays and penalty draws carry cards). */
const LOG_MAX = 120;

/** Append a history entry (auto-assigns seq) and drop the oldest past the cap. */
export function pushLog(s: GameState, e: Omit<LogEntry, 'seq'>): void {
  s.log.push({ seq: s.eventSeq++, ...e });
  if (s.log.length > LOG_MAX) s.log.shift();
}

/** Push an indented consequence sub-line (rendered under the main action, without actor/glyphs). */
export function logDetail(s: GameState, actor: PlayerState, text: string, opts?: { chosenColor?: CardColor; stackId?: number; targetId?: string; cards?: Card[] }): void {
  pushLog(s, { actorId: actor.id, actorName: actor.name, kind: 'system', text, detail: true, ...opts });
}

export const seatName = (s: GameState, id: string | undefined): string => s.players.find(p => p.id === id)?.name ?? '?';

/** Advance to the next ACTIVE seat (skips eliminated players); clears per-turn flags.
 *  Duel-aware: inside a duel it toggles between the two duelists instead. */
export function advance(s: GameState, steps = 1): void {
  s.drawnPlayable = null;                                   // any turn change ends a post-draw decision
  if (s.phase === 'duel' && s.duel) {                       // in a duel, toggle between the two duelists
    s.duel.activeId = s.duel.activeId === s.duel.challengerId ? s.duel.opponentId : s.duel.challengerId;
    s.goAgain = false; return;
  }
  s.turnIndex = nextActiveIndex(s, s.turnIndex, steps);
  s.goAgain = false;
}

/** The discard pile, all but its top card, becomes the new draw pile. */
export function reshuffle(s: GameState): void {
  if (s.discardPile.length <= 1) return;
  const top = s.discardPile.pop()!;
  s.drawPile = shuffle(s.discardPile, createRng(s.seed + ':' + s.discardPile.length));
  s.discardPile = [top];
}

/** Moves up to `count` cards from the draw pile into the hand, with no overload check; returns the cards drawn. */
export function takeCards(s: GameState, p: PlayerState, count: number): Card[] {
  const drawn: Card[] = [];
  for (let i = 0; i < count; i++) {
    if (s.drawPile.length === 0) reshuffle(s);
    if (s.drawPile.length === 0) break;
    const c = s.drawPile.pop()!;
    p.hand.push(c); drawn.push(c);
  }
  return drawn;
}

/** Single elimination chokepoint (RD20): call after ANY hand growth (draws, gift, steal, drawUntilColor).
 *  The hand goes under the discard pile: kept, those cards would leave the game and the deck could run dry for good.
 *  RD26: a player who has not played a card yet is dealt a new starting hand instead, once: a table that
 *  only ever draws must still end. */
export function eliminateIfOverloaded(s: GameState, p: PlayerState): void {
  if (p.hand.length > maxHandOf(s.config) && p.status === 'active') {
    const held = p.hand.length;
    s.discardPile.unshift(...p.hand);
    p.hand = [];
    if (p.secondChance) {
      p.secondChance = false;
      takeCards(s, p, s.config.startingHandSize);
      pushLog(s, { actorId: p.id, actorName: p.name, kind: 'system', text: `overloaded (${held}) before playing a card: back in with ${p.hand.length}` });
      return;
    }
    p.status = 'out';
    p.knockedOut = true;
    pushLog(s, { actorId: p.id, actorName: p.name, kind: 'eliminate', text: `overloaded (${held}) and is out` });
  }
}
