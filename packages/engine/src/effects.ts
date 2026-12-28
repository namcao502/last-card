import type { Card, CardKind } from './cards';
import { nextActiveIndex, type GameState, type PlayerState } from './state';
import { createRng } from './rng';
import { advance, eliminateIfOverloaded, logDetail, seatName } from './turn-helpers';
import type { Move } from './types';

export type EffectFn = (s: GameState, actor: PlayerState, lead: Card, move: Extract<Move, { type: 'play' }>) => void;

/** Special-card effects. A kind without an entry just advances one seat (number / pair / run / pairsRun).
 *  recycle is wired in moves.ts because it re-enters applyEffect. */
export const EFFECTS: Partial<Record<CardKind, EffectFn>> = {
  skip: (s, actor) => {
    const skipped = s.players[nextActiveIndex(s, s.turnIndex, 1)];
    logDetail(s, actor, `skips ${skipped.name}`, { targetId: skipped.id });
    advance(s, 2);
  },
  playAgain: (s, actor) => { s.goAgain = true; logDetail(s, actor, 'plays again'); }, // same player continues (no advance)
  minus: (s, actor, lead, move) => {
    const ids = new Set(move.minusDiscardIds ?? []);   // discard exactly the chosen same-color cards
    if (ids.size) {
      // Dumped cards go to the BOTTOM of the discard pile: they stay in the game (a reshuffle
      // returns them to the draw pile) but never sit where a recycle would copy them.
      const dumped = actor.hand.filter(c => ids.has(c.id));
      actor.hand = actor.hand.filter(c => !ids.has(c.id));
      s.discardPile.unshift(...dumped);
      logDetail(s, actor, `dumped ${ids.size} ${lead.color} card${ids.size === 1 ? '' : 's'}`);
    }
    advance(s, 1);
  },
  reverseDraw: (s, actor, lead) => {                       // RD13: flip direction, then open a defendable +draw
    s.direction = (-s.direction) as 1 | -1;                // stack is aimed at the previous player (the new "next")
    const target = s.players[nextActiveIndex(s, s.turnIndex, 1)];
    s.pending = { total: lead.value ?? 0, topValue: lead.value ?? 0, source: 'blackDraw' };
    s.chainId++;                                           // a fresh draw chain begins
    logDetail(s, actor, `reversed direction; +${lead.value} stack on ${target.name}`, { stackId: s.chainId });
    advance(s, 1);                                         // responding to the stack IS that player's turn
  },
  duel: (s, actor, _lead, move) => {                       // RD11: enter 1v1; color chosen upfront
    s.phase = 'duel';
    s.pending = { total: 4, topValue: 4, source: 'blackDraw' };
    s.chainId++;                                           // the +4 duel opens a fresh draw chain
    s.duel = { challengerId: actor.id, opponentId: move.targetId!, activeId: move.targetId! };
    s.currentColor = move.chosenColor ?? s.currentColor;
    logDetail(s, actor, `challenges ${seatName(s, move.targetId)} to a +4 duel`, { targetId: move.targetId });
    // no advance; duel takes over
  },
  bomb: (s, actor, _lead, move) => {                       // RD12: open the sequential response phase
    const order: string[] = [];
    let i = s.players.findIndex(p => p.id === actor.id);
    for (let k = 0; k < s.players.length; k++) {
      i = nextActiveIndex(s, i, 1);
      if (s.players[i].id === actor.id) break;            // looped back to the bomber
      order.push(s.players[i].id);
    }
    const endColor = move.chosenColor ?? s.currentColor;
    if (order.length === 0) { s.currentColor = endColor; advance(s, 1); return; } // no one to hit
    s.phase = 'bombResponse';
    s.bombResponse = { bomberId: actor.id, pending: order, bomberDraw: 0, endColor };
    logDetail(s, actor, 'bomb! every other player must draw 4 or shield/counter');
    // no advance; the response phase takes over
  },
  drawUntilColor: (s, actor, _lead, move) => {             // RD17: open OR bounce a draw-until-color threat
    s.pendingUntil = { color: move.chosenColor ?? s.currentColor };
    s.currentColor = move.chosenColor ?? s.currentColor;
    const victim = s.players[nextActiveIndex(s, s.turnIndex, 1)];
    logDetail(s, actor, `${victim.name} must draw until ${s.currentColor}`, { targetId: victim.id });
    advance(s, 1);                                         // pass the threat to the next player to answer
  },
  swap: (s, actor, _lead, move) => {
    // RD25: the target may block it first; moves.ts trades the hands once it is accepted.
    s.phase = 'targetResponse';
    s.targetResponse = { kind: 'swap', actorId: actor.id, targetId: move.targetId! };
    logDetail(s, actor, `wants to swap hands with ${seatName(s, move.targetId)}`, { targetId: move.targetId });
  },
  steal: (s, actor, _lead, move) => {
    const t = s.players.find(p => p.id === move.targetId)!;
    if (t.hand.length) {
      const j = Math.floor(createRng(s.seed + ':' + s.discardPile.length)() * t.hand.length);
      actor.hand.push(t.hand.splice(j, 1)[0]);
      eliminateIfOverloaded(s, actor);
      logDetail(s, actor, `took a random card from ${t.name}`, { targetId: t.id });
    } else {
      logDetail(s, actor, `tried to steal from ${t.name} (no cards)`, { targetId: t.id });
    }
    advance(s, 1);
  },
  gift: (s, actor, _lead, move) => {
    const t = s.players.find(p => p.id === move.targetId)!;
    const gi = actor.hand.findIndex(c => c.id === move.giftCardId);
    if (gi >= 0) { t.hand.push(actor.hand.splice(gi, 1)[0]); eliminateIfOverloaded(s, t); }
    logDetail(s, actor, `gave a card to ${t.name}`, { targetId: t.id });
    advance(s, 1);
  },
  eye: (s, actor, _lead, move) => { logDetail(s, actor, `peeked at ${seatName(s, move.targetId)}'s hand`, { targetId: move.targetId }); advance(s, 1); },
  wild: s => { advance(s, 1); },                           // color already on the play line's chip
};
