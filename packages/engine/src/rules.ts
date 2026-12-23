import { isBlack, type Card, type CardColor, type CardKind } from './cards';
import type { RuleConfig } from './config';
import { colorsOf, generates, overcomes, type PlayColor } from './elements';
import { topCard, recycleTarget, activeId, type GameState, type PendingDraw } from './state';
import { classifySet } from './combos';
import { CARD_TRAITS, needsColor, isTargeted, isDrawLike } from './card-traits';
import { reject, type Rejection } from './reasons';
import type { Move, LegalityResult } from './types';

/** Stack cards a recycle may copy when it answers a live draw stack (RD14). */
const RECYCLE_ON_STACK: ReadonlySet<CardKind> = new Set<CardKind>(['draw', 'reverseDraw', 'mult', 'shield', 'counter']);
/** Cards that only act on a live stack: on top with no stack, someone already drew, so nothing is left to copy. */
const STACK_CARDS: ReadonlySet<CardKind> = new Set<CardKind>(['mult', 'div', 'shield', 'counter']);

/** The card a recycle played now would copy, or null when the pile holds a lone card (the opener). */
export function recycleSource(discardPile: Card[]): Card | null {
  if (discardPile.length <= 1) return null;
  return recycleTarget(discardPile)?.card ?? null;
}

/** Whether a recycle may answer the live stack by copying `copied` (the stack card on top). */
export function canRecycleOnStack(pending: PendingDraw, copied: Card | null): boolean {
  if (!copied || !RECYCLE_ON_STACK.has(copied.kind)) return false;
  return !isDrawLike(copied) || (copied.value ?? 0) >= pending.topValue;
}

/** Whether a recycle has something to copy with no stack on the player. */
export function canRecycleOffStack(copied: Card | null): boolean {
  return copied != null && !STACK_CARDS.has(copied.kind);
}

/** A card the player could lead with no stack on them; adds the recycle copy check to isPlayable. */
export function isLeadPlayable(state: GameState, card: Card): boolean {
  if (card.kind === 'recycle' && !canRecycleOffStack(recycleSource(state.discardPile))) return false;
  // A play-again chain must keep its colour, so the generate rule does not apply inside it.
  return isPlayable(card, topCard(state), state.currentColor, state.colorLocked, state.goAgain ? undefined : state.config.elements);
}

/** Whether playing `card` now also triggers the overcome rule: same number, and its colour beats the current one. */
export function triggersOvercome(state: GameState, card: Card): boolean {
  const top = topCard(state);
  return state.config.elements?.overcome === true && !state.colorLocked && !isBlack(card)
    && card.kind === 'number' && top.kind === 'number' && card.value === top.value
    && overcomes(card.color as PlayColor) === state.currentColor;
}

export function canStackDraw(pending: PendingDraw, card: Card): boolean {
  return isDrawLike(card)
    && (card.value ?? 0) >= pending.topValue
    && (pending.source !== 'blackDraw' || isBlack(card));
}

function stackDrawReject(pending: PendingDraw, card: Card): Rejection {
  if ((card.value ?? 0) < pending.topValue) return reject('drawTooLow', 'Draw value too low to stack');
  if (pending.source === 'blackDraw' && !isBlack(card)) return reject('drawBlackOnly', 'Only black draw cards can stack on a black draw');
  return reject('drawCannotStack', 'Draw card cannot stack');
}

/** Pure matching (no pending logic). Pending rules are enforced in isMoveLegal. */
export function isPlayable(card: Card, top: Card, currentColor: CardColor, colorLocked: boolean, elements?: RuleConfig['elements']): boolean {
  // Stack-response-only cards are never a normal lead play: shield/counter are played via their
  // dedicated moves, and x2//2 only act on a pending draw stack (all enforced in isMoveLegal /
  // surfaced by the pending branches of the client + getPlayableCards).
  if (CARD_TRAITS[card.kind].ownMove || CARD_TRAITS[card.kind].stackOnly) return false;
  if (card.kind === 'bomb') return top.kind === 'number'; // RD12: bomb plays only onto a number top
  if (isBlack(card)) return true;                       // colorless plays on anything, bypasses lock
  if (colorLocked) return card.color === currentColor;
  if (card.color === currentColor) return true;
  if (elements?.generate && currentColor !== 'black' && card.color === generates(currentColor)) return true;
  if (card.kind === 'number' && top.kind === 'number') return card.value === top.value;
  if (card.kind !== 'number') return card.kind === top.kind;
  return false;
}

export function getPlayableCards(state: GameState, playerId: string): Card[] {
  const p = state.players.find(x => x.id === playerId);
  if (!p) return [];
  if (state.drawnPlayable && state.drawnPlayable.playerId === playerId) {
    const c = p.hand.find(x => x.id === state.drawnPlayable!.cardId);
    return c && isLeadPlayable(state, c) ? [c] : [];
  }
  if (state.pendingUntil)
    return p.hand.filter(c => c.kind === 'drawUntilColor' || c.kind === 'recycle');
  if (state.pending) {
    const recycleOk = canRecycleOnStack(state.pending, recycleSource(state.discardPile));
    return p.hand.filter(c => canStackDraw(state.pending!, c) || CARD_TRAITS[c.kind].stackOnly || (c.kind === 'recycle' && recycleOk));
  }
  return p.hand.filter(c => isLeadPlayable(state, c));
}

export function isMoveLegal(state: GameState, move: Move): LegalityResult {
  if (!['playing', 'duel', 'bombResponse'].includes(state.phase)) return reject('gameNotInProgress', 'Game not in progress');
  if (move.playerId !== activeId(state)) return reject('notYourTurn', 'Not your turn');
  const me = state.players.find(p => p.id === move.playerId);
  if (!me || me.status !== 'active') return reject('notInGame', 'You are not in the game');

  // Bomb response: each hit player may only accept (draw 4), shield, or counter.
  if (state.phase === 'bombResponse') {
    if (move.type === 'draw') return { ok: true };
    if (move.type === 'shield' || move.type === 'counter') {
      if (!me.hand.some(c => c.kind === move.type)) return reject('noCardOfKind', `You have no ${move.type} card`, { kind: move.type });
      if (me.hand.length === 1) return reject('lastCardShield', 'Cannot use your last card as shield/counter (RD19) - you must accept');
      return { ok: true };
    }
    return reject('bombResponseOnly', 'Respond to the bomb: draw, shield, or counter');
  }

  // After drawing a playable card this turn, the only options are to play THAT card or draw again to keep it.
  if (state.drawnPlayable && state.drawnPlayable.playerId === me.id && move.type !== 'draw'
      && !(move.type === 'play' && move.cardIds.length === 1 && move.cardIds[0] === state.drawnPlayable.cardId))
    return reject('drawnCardOnly', 'You may only play the card you just drew, or draw to keep it');

  if (move.type === 'draw') return { ok: true };
  if (move.type === 'shield' || move.type === 'counter') {
    if (!state.pending) return reject('nothingToShield', 'Nothing to shield/counter');
    if (!me.hand.some(c => c.kind === move.type)) return reject('noCardOfKind', `You have no ${move.type} card`, { kind: move.type });
    if (me.hand.length === 1) return reject('lastCardShield', 'Cannot play your last card as shield/counter (RD19)');
    return { ok: true };
  }

  // play
  if (new Set(move.cardIds).size !== move.cardIds.length) return reject('duplicateCard', 'Duplicate card in play');
  if (move.chosenColor != null && !colorsOf(state.config).includes(move.chosenColor as PlayColor))
    return reject('invalidColor', 'Invalid color');
  const cards = move.cardIds.map(id => me.hand.find(c => c.id === id)).filter(Boolean) as Card[];
  if (cards.length !== move.cardIds.length) return reject('cardNotInHand', 'Card not in hand');
  const res = classifySet(cards);
  if (!res.ok) return res;
  const c = res.combo;
  const top = topCard(state);

  // RD19: cannot empty your hand on a black final card.
  if (me.hand.length === c.cards.length && isBlack(c.finalTop))
    return reject('cannotFinishBlack', 'You cannot finish on a black card');

  if (state.pending) {
    if (c.isX2) {
      if (!canStackDraw(state.pending, c.draw!)) return stackDrawReject(state.pending, c.draw!);
      return needsColor(c.draw!) && !move.chosenColor ? reject('chooseColor', 'Choose a color') : { ok: true };
    }
    if (c.kind === 'single' && c.lead.kind === 'mult') return { ok: true }; // x2 alone: doubles the current stack top
    if (c.kind === 'single' && isDrawLike(c.lead)) {
      if (!canStackDraw(state.pending, c.lead)) return stackDrawReject(state.pending, c.lead);
      return needsColor(c.lead) && !move.chosenColor ? reject('chooseColor', 'Choose a color') : { ok: true };
    }
    if (c.kind === 'single' && c.lead.kind === 'div') return { ok: true };
    if (c.kind === 'single' && c.lead.kind === 'recycle') {  // RD14: copies the stack card on top
      if (!canRecycleOnStack(state.pending, recycleSource(state.discardPile)))
        return reject('recycleStackCopy', 'On a stack, recycle can only copy a +draw, reverse, x2, shield or counter');
      return { ok: true };
    }
    return reject('stackPlayOnly', 'Only a draw, x2, /2 or recycle may be played on a stack');
  }

  // A draw-until-color threat may only be bounced with a draw-until-color or a recycle
  // (which copies the threat on top). Anything else must draw to accept it. The color and
  // recycle-input checks below still apply to the two allowed plays.
  if (state.pendingUntil && c.lead.kind !== 'drawUntilColor' && c.lead.kind !== 'recycle')
    return reject('untilResponseOnly', 'Respond with draw-until-color, recycle, or draw');

  if (c.isX2 || CARD_TRAITS[c.lead.kind].stackOnly)
    return reject('stackOnlyCard', 'x2 and /2 only play on a draw stack');
  if (CARD_TRAITS[c.lead.kind].ownMove)
    return reject('useShieldAction', 'Use the shield/counter action');
  if (!isPlayable(c.lead, top, state.currentColor, state.colorLocked, state.config.elements))
    return reject('notPlayable', 'Card is not playable on the pile');
  if (state.goAgain && !isBlack(c.lead) && c.lead.color !== state.currentColor && c.lead.kind !== 'playAgain')
    return reject('mustContinueColor', 'Must continue with the play-again color');
  if (needsColor(c.lead) && !move.chosenColor) return reject('chooseColor', 'Choose a color');
  if (isTargeted(c.lead)) {
    const t = state.players.find(p => p.id === move.targetId);
    if (!t || t.status !== 'active' || t.id === me.id) return reject('chooseOpponent', 'Choose a valid opponent');
    if (c.lead.kind === 'steal' && t.hand.length < 2) return reject('stealLastCard', "You cannot steal a player's last card");
  }
  if (c.lead.kind === 'gift') {
    if (!move.giftCardId || move.cardIds.includes(move.giftCardId) || !me.hand.find(x => x.id === move.giftCardId))
          return reject('chooseGift', 'Choose a card to gift');
    // RD19: gift also sheds the gifted card; you cannot empty your hand finishing on a (black) gift.
    if (me.hand.length === c.cards.length + 1) return reject('cannotFinishGift', 'Cannot finish on a gift');
  }
  if (c.lead.kind === 'minus' && move.minusDiscardIds?.length) {
    for (const id of move.minusDiscardIds) {
      if (move.cardIds.includes(id)) return reject('invalidDiscard', 'Invalid card to discard');
      const card = me.hand.find(x => x.id === id);
      if (!card) return reject('cardNotInHand', 'Card not in hand');
      if (card.color !== c.lead.color) return reject('discardColor', 'Can only discard cards of the minus color');
    }
  }
  if (c.lead.kind === 'bomb' && top.kind !== 'number') return reject('bombOnNumber', 'Bomb plays only on a number');
  if (c.lead.kind === 'recycle') {
    // See through stacked recycles to the real card the play would copy (RD14): a recycle on a
    // recycle copies what that recycle pointed at, so it can do nothing a direct recycle couldn't.
    if (state.discardPile.length <= 1) return reject('nothingToRecycleOpening', 'Nothing to recycle (opening card)'); // RD14
    const copied = recycleSource(state.discardPile);
    if (!copied) return reject('nothingToRecycle', 'Nothing to recycle');
    if (!canRecycleOffStack(copied))
      return reject('nothingToRecycleStackCard', 'x2, /2, shield and counter do nothing without a stack - nothing to recycle');
    if (needsColor(copied) && !move.chosenColor) return reject('chooseColorRecycled', 'Choose a color for the recycled card');
    if (isTargeted(copied)) {                      // recycling a targeted card needs the same target/gift inputs
      const t = state.players.find(p => p.id === move.targetId);
      if (!t || t.status !== 'active' || t.id === me.id) return reject('chooseOpponentRecycled', 'Choose a valid opponent for the recycled card');
      if (copied.kind === 'steal' && t.hand.length < 2) return reject('stealLastCard', "You cannot steal a player's last card");
      if (copied.kind === 'gift') {
        if (!move.giftCardId || move.cardIds.includes(move.giftCardId) || !me.hand.find(x => x.id === move.giftCardId))
          return reject('chooseGift', 'Choose a card to gift');
        // RD19: recycle is black; a recycled gift also sheds the gifted card -> mustn't empty the hand.
        if (me.hand.length === c.cards.length + 1) return reject('cannotFinishRecycledGift', 'Cannot finish on a recycled gift');
      }
    }
    // A recycled minus only dumps cards of the copied minus's color; RD19: recycle is black, so the
    // play (recycle + chosen dumps) must not empty your hand.
    if (copied.kind === 'minus' && move.minusDiscardIds?.length) {
      for (const id of move.minusDiscardIds) {
        if (move.cardIds.includes(id)) return reject('invalidDiscard', 'Invalid card to discard');
        const card = me.hand.find(x => x.id === id);
        if (!card) return reject('cardNotInHand', 'Card not in hand');
        if (card.color !== copied.color) return reject('discardColor', 'Can only discard cards of the minus color');
      }
      const after = me.hand.filter(x => !move.cardIds.includes(x.id) && !move.minusDiscardIds!.includes(x.id));
      if (after.length === 0) return reject('cannotEmptyRecycledMinus', 'Cannot empty your hand on a recycled minus');
    }
  }
  return { ok: true };
}
