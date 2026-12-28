import type { Card, CardColor } from './cards';
import { maxHandOf } from './config';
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

/** Single elimination chokepoint (RD20): call after ANY hand growth (draws, gift, steal, drawUntilColor).
 *  The hand goes under the discard pile: kept, those cards would leave the game and the deck could run dry for good. */
export function eliminateIfOverloaded(s: GameState, p: PlayerState): void {
  if (p.hand.length > maxHandOf(s.config) && p.status === 'active') {
    p.status = 'out';
    p.knockedOut = true;
    pushLog(s, { actorId: p.id, actorName: p.name, kind: 'eliminate', text: `overloaded (${p.hand.length}) and is out` });
    s.discardPile.unshift(...p.hand);
    p.hand = [];
  }
}
