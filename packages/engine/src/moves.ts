import { isBlack, isDraw, cardName, cardPoints, type Card, type CardColor, type CardKind } from './cards';
import { activePlayers, cardsLeft, nextActiveIndex, recycleTarget, WIN_TEXT, type GameState, type PlayerState, type PlayerSeed, type PendingDraw } from './state';
import { isLeadPlayable } from './rules';
import { needsColor } from './card-traits';
import { EFFECTS, type EffectFn } from './effects';
import { advance, eliminateIfOverloaded, logDetail, pushLog, seatName } from './turn-helpers';
import { classifySet, type Combo } from './combos';
import { createRng, shuffle } from './rng';
import type { Move } from './types';

export const clone = (s: GameState): GameState => ({
  ...s,
  players: s.players.map(p => ({ ...p, hand: [...p.hand] })),
  drawPile: [...s.drawPile], discardPile: [...s.discardPile],
  pending: s.pending ? { ...s.pending } : null,
  pendingUntil: s.pendingUntil ? { ...s.pendingUntil } : null,
  drawnPlayable: s.drawnPlayable ? { ...s.drawnPlayable } : null,
  duel: s.duel ? { ...s.duel } : null,
  bombResponse: s.bombResponse ? { ...s.bombResponse, pending: [...s.bombResponse.pending] } : null,
  targetResponse: s.targetResponse ? { ...s.targetResponse } : null,
  log: [...s.log],
});

const drawSource = (c: Card): PendingDraw['source'] => isBlack(c) ? 'blackDraw' : 'colorDraw';
const drawActiveColor = (c: Card, move: Extract<Move, { type: 'play' }>): Card['color'] =>
  isBlack(c) ? (move.chosenColor ?? 'red') : c.color;

/** Main play-line text and any color the play chose (for a color chip). */
function describePlay(combo: Combo, move: Extract<Move, { type: 'play' }>): { text: string; chosenColor?: CardColor } {
  const lead = combo.lead;
  const chosenColor = needsColor(lead) ? move.chosenColor : undefined;
  if (combo.kind === 'divPair') return { text: 'played a pair of /2' };
  if (combo.kind === 'pair') return { text: `played a pair of ${lead.value}s` };
  if (combo.kind === 'run') return { text: `played a run ${combo.cards[0].value}-${combo.cards[combo.cards.length - 1].value}` };
  if (combo.kind === 'pairsRun') return { text: `played ${combo.cards.length / 2} consecutive pairs` };
  if (combo.kind === 'x2') return { text: `played ${cardName(combo.draw!)} with x2`, chosenColor };
  return { text: `played ${cardName(lead)}`, chosenColor };
}

function reshuffle(s: GameState): void {
  if (s.discardPile.length <= 1) return;
  const top = s.discardPile.pop()!;
  s.drawPile = shuffle(s.discardPile, createRng(s.seed + ':' + s.discardPile.length));
  s.discardPile = [top];
}

/** Moves up to `count` cards from the draw pile into the hand; returns the cards actually drawn. */
export function drawCards(s: GameState, p: PlayerState, count: number): Card[] {
  const drawn: Card[] = [];
  for (let i = 0; i < count; i++) {
    if (s.drawPile.length === 0) reshuffle(s);
    if (s.drawPile.length === 0) break;
    const c = s.drawPile.pop()!;
    p.hand.push(c); drawn.push(c);
  }
  eliminateIfOverloaded(s, p);
  return drawn;
}

/** Win checks: any active player emptied, or only one active player remains (RD18, RD20). */
function checkEnd(s: GameState): GameState {
  const emptied = s.players.find(p => p.status === 'active' && p.hand.length === 0);
  if (emptied) {
    s.winnerId = emptied.id; s.phase = 'gameOver';
    pushLog(s, { actorId: emptied.id, actorName: emptied.name, kind: 'win', text: WIN_TEXT.emptied });
    return s;
  }
  const act = activePlayers(s);
  if (act.length === 1) {
    s.winnerId = act[0].id; s.phase = 'gameOver';
    pushLog(s, { actorId: act[0].id, actorName: act[0].name, kind: 'win', text: WIN_TEXT.lastStanding });
  }
  return s;
}

/** RD23: with nothing left to draw, a full round of passes ends the game; the fewest cards win. */
function countEmptyPass(before: GameState, s: GameState, passed: boolean): GameState {
  if (s.phase === 'gameOver' || before.phase === 'bombResponse' || before.phase === 'targetResponse') return s; // a response is not a turn
  if (!passed || cardsLeft(before) !== 0) return { ...s, emptyPasses: 0 };
  const emptyPasses = (before.emptyPasses ?? 0) + 1;
  return emptyPasses < activePlayers(s).length ? { ...s, emptyPasses } : endOnFewestCards(s, WIN_TEXT.deckOut);
}

/** Fewest cards, then fewest hand points, then the first to act from here. */
function endOnFewestCards(s: GameState, text: string): GameState {
  const order: PlayerState[] = [];
  let i = s.players[s.turnIndex].status === 'active' ? s.turnIndex : nextActiveIndex(s, s.turnIndex, 1);
  for (let k = activePlayers(s).length; k > 0; k--) { order.push(s.players[i]); i = nextActiveIndex(s, i, 1); }
  const points = (p: PlayerState): number => p.hand.reduce((sum, c) => sum + cardPoints(c), 0);
  const winner = order.sort((a, b) => a.hand.length - b.hand.length || points(a) - points(b))[0];
  s.winnerId = winner.id; s.phase = 'gameOver';
  pushLog(s, { actorId: winner.id, actorName: winner.name, kind: 'win', text });
  return s;
}

/** RD24: time is up. Whatever is owed (stack, threat, bomb, swap) is paid first, then the fewest cards win. */
export function endOnTime(state: GameState): GameState {
  if (state.phase === 'gameOver') return state;
  let s = clone(state);
  while (s.phase !== 'gameOver' && (s.pending || s.pendingUntil || s.phase === 'bombResponse' || s.phase === 'targetResponse')) s = resolveSkip(s);
  return s.phase === 'gameOver' ? s : endOnFewestCards(s, WIN_TEXT.timeUp);
}

export function applyMove(state: GameState, move: Move): GameState {
  return countEmptyPass(state, resolveMove(state, move), move.type === 'draw');
}

function resolveMove(state: GameState, move: Move): GameState {
  const s = clone(state);
  if (s.phase === 'bombResponse') return resolveBombResponse(s, move); // each hit player responds in turn
  if (s.phase === 'targetResponse') return resolveTargetResponse(s, move);
  switch (move.type) {
    case 'draw': return resolveDraw(s);
    case 'shield': return resolveShield(s);
    case 'counter': return resolveCounter(s);
    case 'play': return applyPlay(s, move);
  }
}

/** The player whose turn it is, accounting for the duel sub-phase. */
const acting = (s: GameState): PlayerState =>
  s.phase === 'duel' && s.duel ? s.players.find(p => p.id === s.duel!.activeId)! : s.players[s.turnIndex];

/** Accept a draw-until-color threat: the player on turn draws until the color, then is skipped. */
function resolveDrawUntil(s: GameState): GameState {
  const p = acting(s);
  const color = s.pendingUntil!.color;
  const drawn: Card[] = [];
  for (let i = 0; i < 200; i++) {
    if (s.drawPile.length === 0) reshuffle(s);
    if (s.drawPile.length === 0) break;
    const c = s.drawPile.pop()!; p.hand.push(c); drawn.push(c);
    if (c.color === color) break;
  }
  eliminateIfOverloaded(s, p);
  pushLog(s, { actorId: p.id, actorName: p.name, kind: 'draw', text: `drew ${drawn.length} until ${color}`, drawCount: drawn.length, cards: drawn });
  s.pendingUntil = null;
  s.currentColor = color;
  advance(s, 1);                                             // turn consumed: the victim is skipped
  return checkEnd(s);
}

function resolveDraw(s: GameState): GameState {
  const p = acting(s);
  if (s.pendingUntil) return resolveDrawUntil(s);            // a plain draw = accept the threat
  if (s.pending) {
    const total = s.pending.total;
    const drawn = drawCards(s, p, total);
    pushLog(s, { actorId: p.id, actorName: p.name, kind: 'draw', text: `drew ${total}`, drawCount: total, stackId: s.chainId, cards: drawn });
    s.pending = null; s.colorLocked = false;
    if (s.phase === 'duel') return endDuel(s, p.id);   // drawing ends a duel
    advance(s, 1);
  } else if (s.drawnPlayable && s.drawnPlayable.playerId === p.id) {
    // Second draw this turn = keep the card just drawn and pass (no new card).
    pushLog(s, { actorId: p.id, actorName: p.name, kind: 'draw', text: 'kept the drawn card' });
    advance(s, 1);
  } else {
    const before = p.hand.length;
    drawCards(s, p, 1);
    const drawn = p.hand.length > before ? p.hand[p.hand.length - 1] : undefined;
    pushLog(s, { actorId: p.id, actorName: p.name, kind: 'draw', text: 'drew a card', drawCount: 1 });
    // If the drawn card is playable, keep the turn open so the player may play it (or draw again to keep it).
    if (drawn && p.status === 'active' && isLeadPlayable(s, drawn))
      s.drawnPlayable = { playerId: p.id, cardId: drawn.id };
    else
      advance(s, 1);
  }
  return checkEnd(s);
}

function discardKind(s: GameState, p: PlayerState, kind: 'shield' | 'counter'): void {
  const i = p.hand.findIndex(c => c.kind === kind);
  if (i >= 0) s.discardPile.push(p.hand.splice(i, 1)[0]);
}
function resolveShield(s: GameState): GameState {           // push pending to next player
  const p = acting(s); discardKind(s, p, 'shield');        // legality forbids this being the last card (RD19)
  if (s.pending) s.pending.source = 'blackDraw';           // shield is black, so it locks the stack to black-only
  pushLog(s, { actorId: p.id, actorName: p.name, kind: 'shield', text: 'shielded', stackId: s.pending ? s.chainId : undefined });
  logDetail(s, p, 'passed the stack (now black) to the next player', { stackId: s.pending ? s.chainId : undefined });
  advance(s, 1);                                            // pending preserved, passes to next
  return checkEnd(s);
}
function resolveCounter(s: GameState): GameState {          // bounce pending to previous player
  const p = acting(s); discardKind(s, p, 'counter');
  if (s.pending) s.pending.source = 'blackDraw';           // counter is black, so it locks the stack to black-only
  pushLog(s, { actorId: p.id, actorName: p.name, kind: 'counter', text: 'countered', stackId: s.pending ? s.chainId : undefined });
  logDetail(s, p, 'bounced the stack (now black) to the previous player', { stackId: s.pending ? s.chainId : undefined });
  stepBack(s);
  return checkEnd(s);
}

/** Pass the turn backward one active seat (toggles between the duelists in a duel). */
function stepBack(s: GameState): void {
  const dir = s.direction; s.direction = (-dir) as 1 | -1;
  advance(s, 1); s.direction = dir;
}

/** A reverse flips the table direction, except inside a duel, which only toggles its two players (RD11). */
function flipOutsideDuel(s: GameState): void {
  if (s.phase !== 'duel') s.direction = (-s.direction) as 1 | -1;
}

/** RD14: a recycle answering a live stack copies the stack card on top (legality checked which ones).
 *  Recycle is black, so the stack becomes black-only, and it sets the chosen color. */
function recycleOnStack(s: GameState, actor: PlayerState, move: Extract<Move, { type: 'play' }>): void {
  const copied = recycleTarget(s.discardPile.slice(0, -1))!.card;
  const p = s.pending!;
  p.source = 'blackDraw';
  s.currentColor = move.chosenColor ?? s.currentColor;
  logDetail(s, actor, `copied ${cardName(copied)}`, { stackId: s.chainId, cards: [copied] });
  if (copied.kind === 'counter') {
    logDetail(s, actor, 'bounced the stack (now black) to the previous player', { stackId: s.chainId });
    stepBack(s);
    return;
  }
  if (copied.kind === 'mult') p.total += p.topValue;
  else if (copied.kind === 'draw' || copied.kind === 'reverseDraw') {
    p.total += copied.value ?? 0;
    p.topValue = copied.value ?? 0;
    if (copied.kind === 'reverseDraw') flipOutsideDuel(s);
  }
  logDetail(s, actor, copied.kind === 'shield'
    ? 'passed the stack (now black) to the next player'
    : `draw stack is now ${p.total} (black)`, { stackId: s.chainId });
  advance(s, 1);
}

function applyPlay(s: GameState, move: Extract<Move, { type: 'play' }>): GameState {
  s.drawnPlayable = null;                                  // committing a play ends any post-draw decision
  const actor = s.players.find(p => p.id === move.playerId)!;
  const cards = move.cardIds.map(id => actor.hand.find(c => c.id === id)!);
  const combo = (classifySet(cards) as { ok: true; combo: Combo }).combo; // legality already validated
  actor.hand = actor.hand.filter(c => !move.cardIds.includes(c.id));
  for (const c of combo.cards) s.discardPile.push(c);
  const stacking = s.pending != null;                      // responding to an existing draw stack
  const opensStack = s.pending == null && isDraw(combo.lead);
  if (opensStack) s.chainId++;                             // a fresh draw chain begins
  const desc = describePlay(combo, move);
  pushLog(s, {
    actorId: actor.id, actorName: actor.name, kind: 'play', text: desc.text,
    cards: combo.cards, chosenColor: desc.chosenColor,
    stackId: stacking || opensStack ? s.chainId : undefined,
  });

  // --- Stack responses (pending exists): draw-extend, x2, div ---
  if (s.pending) {
    if (combo.isX2) {
      s.pending.total += (combo.draw!.value ?? 0) * 2;     // RD4: double the attached draw
      s.pending.topValue = combo.draw!.value ?? 0;
      s.pending.source = drawSource(combo.draw!);
      s.currentColor = drawActiveColor(combo.draw!, move);
      logDetail(s, actor, `x2 - draw stack is now ${s.pending.total}`, { stackId: s.chainId });
      advance(s, 1);
    } else if (combo.lead.kind === 'mult') {               // RD4: x2 alone doubles the current stack top (+= topValue)
      s.pending.total += s.pending.topValue;               // topValue unchanged: no new + card was played
      s.pending.source = 'blackDraw';                      // x2 is black, so it locks the stack to black-only stacking
      logDetail(s, actor, `x2 - draw stack is now ${s.pending.total} (black)`, { stackId: s.chainId });
      advance(s, 1);
    } else if (combo.lead.kind === 'div') {                // RD5: halve (two /2: quarter), then this player draws
      const by = combo.cards.length * 2;
      s.pending.total = Math.floor(s.pending.total / by);
      const drawn = drawCards(s, actor, s.pending.total);
      logDetail(s, actor, `/${by} - drew ${s.pending.total}, stack cleared`, { stackId: s.chainId, cards: drawn });
      s.pending = null; s.colorLocked = false;
      if (s.phase === 'duel') return endDuel(s, actor.id);  // RD11: /2 resolves the stack -> duel ends
      advance(s, 1);
    } else if (combo.lead.kind === 'reverseDraw') {        // RD13: extends the stack like a +draw, but flips direction
      s.pending.total += combo.lead.value ?? 0;
      s.pending.topValue = combo.lead.value ?? 0;
      s.pending.source = 'blackDraw';                      // reverseDraw is always black; color is unchanged
      flipOutsideDuel(s);
      logDetail(s, actor, `reversed; draw stack is now ${s.pending.total}`, { stackId: s.chainId });
      advance(s, 1);
    } else if (combo.lead.kind === 'recycle') {            // RD14: copy the stack card on top
      recycleOnStack(s, actor, move);
    } else {                                               // single draw extends the stack
      s.pending.total += combo.lead.value ?? 0;
      s.pending.topValue = combo.lead.value ?? 0;
      s.pending.source = drawSource(combo.lead);
      s.currentColor = drawActiveColor(combo.lead, move);
      logDetail(s, actor, `draw stack is now ${s.pending.total}`, { stackId: s.chainId });
      advance(s, 1);                                        // duel-aware advance toggles the duelist
    }
    return checkEnd(s);
  }

  // --- Normal play (no pending) ---
  s.currentColor = isBlack(combo.lead)
    ? (move.chosenColor ?? s.currentColor)               // black sets color (RD1)
    : combo.finalTop.color;
  s.colorLocked = combo.locksColor;

  // Draw card with no pending: open a new stack.
  if (isDraw(combo.lead)) {
    s.pending = { total: combo.lead.value ?? 0, topValue: combo.lead.value ?? 0,
      source: drawSource(combo.lead) };
    s.currentColor = drawActiveColor(combo.lead, move);
    logDetail(s, actor, `opened a +${combo.lead.value} draw stack`, { stackId: s.chainId });
    advance(s, 1);
    return checkEnd(s);
  }

  // Special effects (skip/playAgain/minus/reverseDraw/recycle/duel/bomb/targeted/drawUntilColor/wild).
  applyEffect(s, combo, move);
  return checkEnd(s);
}

function endDuel(s: GameState, loserId: string): GameState {
  const { challengerId, opponentId } = s.duel!;
  const winner = s.players.find(p => p.id === (loserId === challengerId ? opponentId : challengerId))!;
  pushLog(s, { actorId: winner.id, actorName: winner.name, kind: 'system', text: `won the duel against ${seatName(s, loserId)}` });
  const challengerIdx = s.players.findIndex(p => p.id === challengerId);
  s.phase = 'playing'; s.duel = null; s.pending = null; s.colorLocked = false;
  s.turnIndex = challengerIdx;
  advance(s, 1);                                            // pass to the player after the challenger
  return checkEnd(s);
}

/** RD12: each hit player responds in seat order; shield/counter bounces 4 to the bomber. */
function resolveBombResponse(s: GameState, move: Move): GameState {
  const br = s.bombResponse!;
  const responder = s.players.find(p => p.id === br.pending[0])!;
  if (move.type === 'shield' || move.type === 'counter') {
    discardKind(s, responder, move.type);                  // consume the held card
    br.bomberDraw += 4;                                     // 4 per responder who bounces
    pushLog(s, { actorId: responder.id, actorName: responder.name, kind: move.type, text: `${move.type === 'shield' ? 'shielded' : 'countered'} the bomb` });
  } else {                                                  // any other move (draw) = accept
    const drawn = drawCards(s, responder, 4);
    pushLog(s, { actorId: responder.id, actorName: responder.name, kind: 'draw', text: 'took 4 from the bomb', drawCount: 4, cards: drawn });
  }
  br.pending.shift();
  return br.pending.length > 0 ? s : finishBomb(s);
}

/** RD25: the target blocks a targeted card with a shield / counter, or accepts it. */
function resolveTargetResponse(s: GameState, move: Move): GameState {
  const { actorId, targetId } = s.targetResponse!;
  const actor = s.players.find(p => p.id === actorId)!;
  const target = s.players.find(p => p.id === targetId)!;
  if (move.type === 'shield' || move.type === 'counter') {
    discardKind(s, target, move.type);
    pushLog(s, { actorId: target.id, actorName: target.name, kind: move.type, text: `${move.type === 'shield' ? 'shielded' : 'countered'} the swap` });
  } else {                                                  // any other move (draw) = accept
    [actor.hand, target.hand] = [target.hand, actor.hand];
    logDetail(s, actor, `swapped hands with ${target.name}`, { targetId: target.id });
  }
  return endTargetResponse(s);
}

/** Back to normal play, from the player after whoever played the targeted card. */
function endTargetResponse(s: GameState): GameState {
  s.phase = 'playing';
  s.turnIndex = s.players.findIndex(p => p.id === s.targetResponse!.actorId);
  s.targetResponse = null;
  advance(s, 1);
  return checkEnd(s);
}

function finishBomb(s: GameState): GameState {
  const br = s.bombResponse!;
  const bomber = s.players.find(p => p.id === br.bomberId)!;
  if (br.bomberDraw > 0) {
    const drawn = drawCards(s, bomber, br.bomberDraw);
    pushLog(s, { actorId: bomber.id, actorName: bomber.name, kind: 'draw', text: `took ${br.bomberDraw} back from the bomb`, drawCount: br.bomberDraw, cards: drawn });
  }
  s.currentColor = br.endColor;
  s.phase = 'playing'; s.bombResponse = null;
  s.turnIndex = s.players.findIndex(p => p.id === br.bomberId);
  advance(s, 1);
  return checkEnd(s);
}

const EFFECT_TABLE: Partial<Record<CardKind, EffectFn>> = {
  ...EFFECTS,
  recycle: (s, _actor, _lead, move) => applyRecycle(s, move),
};
const defaultEffect: EffectFn = s => advance(s, 1);          // number / pair / run / pairsRun

function applyEffect(s: GameState, combo: Combo, move: Extract<Move, { type: 'play' }>): void {
  const actor = s.players.find(p => p.id === move.playerId)!;
  (EFFECT_TABLE[combo.lead.kind] ?? defaultEffect)(s, actor, combo.lead, move);
}

/** Copy the effect of the card beneath the recycle just played (RD14). By design this
 *  re-applies the effect directly and skips the copied card's normal play preconditions
 *  (e.g. a recycled bomb does not require a number on top); legality already validated the
 *  recycle's own inputs (targetId/giftCardId/color) in isMoveLegal. */
function applyRecycle(s: GameState, move: Extract<Move, { type: 'play' }>): void {
  // See through stacked recycles to the real card beneath (excludes the recycle just played).
  // `copied` is therefore never a recycle, so applyEffect cannot re-enter this function.
  const target = recycleTarget(s.discardPile.slice(0, -1));
  if (!target) { advance(s, 1); return; }                   // nothing to copy (legality guards this)
  const copied = target.card;
  const actor = s.players.find(p => p.id === move.playerId)!;
  logDetail(s, actor, `copied ${cardName(copied)}`, { cards: [copied] });  // the client reads the copied kind for effects
  // RD14: a recycle lets the player pick the active color (it wins over the copied card's own color);
  // if no color was chosen, fall back to the copied card's color (colored) or the current color (black).
  const recycledColor = move.chosenColor ?? (isBlack(copied) ? s.currentColor : copied.color);
  if (isDraw(copied)) {
    // Recycle is black, so like shield/counter/x2 the stack it opens is black-only.
    s.pending = { total: copied.value ?? 0, topValue: copied.value ?? 0, source: 'blackDraw' };
    s.currentColor = recycledColor;
    s.chainId++;                                            // recycle copying a draw opens a fresh chain
    logDetail(s, actor, `opened a +${copied.value} draw stack`, { stackId: s.chainId });
    advance(s, 1); return;
  }
  s.currentColor = recycledColor;
  const synthetic: Combo = { kind: 'single', cards: [copied], lead: copied, finalTop: copied, locksColor: false, isX2: false };
  applyEffect(s, synthetic, move);
}

/**
 * Advance past the player on turn WITHOUT a normal draw (disconnect "pass").
 * Forced situations still auto-resolve with the safe default so the state stays
 * valid: a pending draw stack is absorbed, a bomb or swap response is accepted, and a
 * duel is exited. A plain turn is simply skipped with no penalty.
 */
export function skipTurn(state: GameState): GameState {
  return countEmptyPass(state, resolveSkip(state), true);
}

function resolveSkip(state: GameState): GameState {
  const s = clone(state);
  if (s.phase === 'bombResponse' && s.bombResponse)
    return resolveBombResponse(s, { type: 'draw', playerId: s.bombResponse.pending[0] });
  if (s.phase === 'targetResponse' && s.targetResponse)
    return resolveTargetResponse(s, { type: 'draw', playerId: s.targetResponse.targetId });
  if (s.pendingUntil) return resolveDrawUntil(s);    // accept a draw-until-color threat
  if (s.pending) return resolveDraw(s);              // absorb the forced stack (ends a duel if mid-duel)
  if (s.phase === 'duel') return endDuel(s, s.duel!.activeId); // no stack: just exit the duel
  const skipped = s.players[s.turnIndex];
  advance(s, 1);
  pushLog(s, { actorId: skipped.id, actorName: skipped.name, kind: 'skip', text: 'was skipped' });
  return checkEnd(s);
}

/**
 * Remove a player from active play (disconnect timeout): they become audience
 * (status 'out'). If they were mid-action, the turn / duel / bomb resolves
 * around their departure. No-op if they are not currently an active player.
 */
export function forfeit(state: GameState, playerId: string): GameState {
  const s = clone(state);
  const p = s.players.find(x => x.id === playerId);
  if (!p || p.status !== 'active') return s;
  p.status = 'out';
  pushLog(s, { actorId: p.id, actorName: p.name, kind: 'system', text: 'left the game' });

  if (s.phase === 'bombResponse' && s.bombResponse) {
    s.bombResponse.pending = s.bombResponse.pending.filter(id => id !== playerId);
    return s.bombResponse.pending.length > 0 ? checkEnd(s) : finishBomb(s);
  }
  if (s.phase === 'targetResponse' && s.targetResponse)  // either side gone: the swap is off
    return [s.targetResponse.actorId, s.targetResponse.targetId].includes(playerId) ? endTargetResponse(s) : checkEnd(s);
  if (s.phase === 'duel' && s.duel && (s.duel.challengerId === playerId || s.duel.opponentId === playerId))
    return endDuel(s, playerId);                      // a duelist left -> back to normal play
  if (s.players[s.turnIndex]?.id === playerId) {      // it was their normal turn
    s.pending = null; s.colorLocked = false;          // any stack aimed at them dissipates
    advance(s, 1);
  }
  return checkEnd(s);
}

/**
 * Add a player to a live game, or reactivate an out player (reconnect). New
 * players are APPENDED so existing turnIndex stays valid, and are dealt a
 * starting hand. A reactivated player keeps their hand (topped up if empty).
 * Active existing players are a no-op, and so are knocked-out ones (RD20: out until the next game).
 */
export function seatPlayer(state: GameState, seed: PlayerSeed): GameState {
  const s = clone(state);
  const existing = s.players.find(p => p.id === seed.id);
  if (existing) {
    if (existing.status === 'out' && !existing.knockedOut) {
      existing.status = 'active';
      if (existing.hand.length === 0) drawCards(s, existing, s.config.startingHandSize);
      pushLog(s, { actorId: existing.id, actorName: existing.name, kind: 'system', text: 'rejoined' });
    }
    return s;
  }
  const p: PlayerState = { id: seed.id, name: seed.name, isBot: seed.isBot, connected: true, status: 'active', hand: [] };
  s.players.push(p);
  drawCards(s, p, s.config.startingHandSize);
  pushLog(s, { actorId: p.id, actorName: p.name, kind: 'system', text: 'joined the game' });
  return s;
}

/** Drop an out player's old entry (their hand goes under the discard pile), so an id is never at the table twice. */
function withoutPlayer(state: GameState, id: string): GameState {
  const s = clone(state);
  const gone = s.players.find(p => p.id === id);
  if (!gone) return s;
  const onTurn = s.players[s.turnIndex];
  s.discardPile.unshift(...gone.hand);
  s.players = s.players.filter(p => p !== gone);
  s.turnIndex = Math.max(0, s.players.indexOf(onTurn));
  return s;
}

/**
 * A human takes over an active bot's seat mid-game: same hand and turn position, every id reference remapped.
 * Returns the input unchanged when `botId` is not an active bot.
 */
export function takeOverSeat(state: GameState, botId: string, seed: PlayerSeed): GameState {
  const bot = state.players.find((p) => p.id === botId);
  if (!bot || !bot.isBot || bot.status !== 'active') return state;
  const s = withoutPlayer(state, seed.id);
  const swap = (id: string): string => (id === botId ? seed.id : id);
  s.players = s.players.map((p) => (p.id === botId ? { ...p, id: seed.id, name: seed.name, isBot: false, connected: true } : p));
  if (s.duel) s.duel = { challengerId: swap(s.duel.challengerId), opponentId: swap(s.duel.opponentId), activeId: swap(s.duel.activeId) };
  if (s.bombResponse) s.bombResponse = { ...s.bombResponse, bomberId: swap(s.bombResponse.bomberId), pending: s.bombResponse.pending.map(swap) };
  if (s.targetResponse) s.targetResponse = { ...s.targetResponse, actorId: swap(s.targetResponse.actorId), targetId: swap(s.targetResponse.targetId) };
  if (s.drawnPlayable) s.drawnPlayable = { ...s.drawnPlayable, playerId: swap(s.drawnPlayable.playerId) };
  if (s.winnerId !== null) s.winnerId = swap(s.winnerId);
  // Old lines keep the bot's name; ids follow the seat so the UI groups them with the new owner.
  s.log = s.log.map((e) => ({ ...e, actorId: swap(e.actorId), ...(e.targetId !== undefined ? { targetId: swap(e.targetId) } : {}) }));
  pushLog(s, { actorId: seed.id, actorName: seed.name, kind: 'system', text: `took over ${bot.name}'s seat` });
  return s;
}

export { advance, eliminateIfOverloaded } from './turn-helpers';
export { checkEnd, reshuffle };
