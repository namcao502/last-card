import { isBlack, type Card, type CardColor } from './cards';
import { colorsOf } from './config';
import { canStackDraw, getPlayableCards } from './rules';
import { recycleTarget, type GameState, type PlayerState } from './state';
import type { Move } from './types';
import { needsColor, isTargeted } from './card-traits';

function bestColor(s: GameState, hand: Card[]): CardColor {
  const count = (color: CardColor): number => hand.filter(c => c.color === color).length;
  return [...colorsOf(s.config)].sort((a, b) => count(b) - count(a))[0];
}
/** The opponent with the fewest cards; a steal skips one-card hands (it may not take a last card). */
function weakest(s: GameState, botId: string, kind?: Card['kind']): PlayerState | undefined {
  const minHand = kind === 'steal' ? 2 : 0;
  return s.players.filter(p => p.id !== botId && p.status === 'active' && p.hand.length >= minHand)
    .sort((a, b) => a.hand.length - b.hand.length)[0];
}
const rank = (c: Card) => c.kind === 'number' ? 0 : isBlack(c) ? (c.kind === 'wild' ? 3 : 2) : 1;

export function botChooseMove(state: GameState, botId: string): Move {
  const me = state.players.find(p => p.id === botId)!;
  const lastCard = me.hand.length === 1;                     // RD19: the last card may not be black

  // Responding to a bomb: bounce it with counter/shield if held, else accept the 4.
  if (state.phase === 'bombResponse') {
    if (lastCard) return { type: 'draw', playerId: botId };
    if (me.hand.some(c => c.kind === 'counter')) return { type: 'counter', playerId: botId };
    if (me.hand.some(c => c.kind === 'shield')) return { type: 'shield', playerId: botId };
    return { type: 'draw', playerId: botId };
  }

  // Asked for a swap: block it only when it would leave us with more cards than we hold.
  if (state.phase === 'targetResponse' && state.targetResponse) {
    const actor = state.players.find(p => p.id === state.targetResponse!.actorId);
    const worse = (actor?.hand.length ?? 0) > me.hand.length;
    const block = worse && !lastCard ? me.hand.find(c => c.kind === 'shield' || c.kind === 'counter') : undefined;
    return { type: block ? (block.kind as 'shield' | 'counter') : 'draw', playerId: botId };
  }

  // Facing a draw-until-color threat: bounce with a (non-last) draw-until-color or recycle, else accept.
  if (state.pendingUntil) {
    const bounce = me.hand.length > 1
      ? (me.hand.find(c => c.kind === 'drawUntilColor') ?? me.hand.find(c => c.kind === 'recycle'))
      : undefined;
    if (bounce) return { type: 'play', playerId: botId, cardIds: [bounce.id], chosenColor: bestColor(state, me.hand) };
    return { type: 'draw', playerId: botId };
  }

  // Facing a draw stack: stack a draw (smallest that qualifies), else shield/counter, else draw.
  if (state.pending) {
    const stackable = me.hand.filter(c => canStackDraw(state.pending!, c) && !(lastCard && isBlack(c)))
      .sort((a, b) => (a.value ?? 0) - (b.value ?? 0))[0];
    if (stackable) {
      const m: Extract<Move, { type: 'play' }> = { type: 'play', playerId: botId, cardIds: [stackable.id] };
      if (isBlack(stackable)) m.chosenColor = bestColor(state, me.hand);
      return m;
    }
    if (lastCard) return { type: 'draw', playerId: botId };   // every other answer is black
    // x2 alone escalates the stack and passes it on without drawing (RD4).
    const mult = me.hand.find(c => c.kind === 'mult');
    if (mult) return { type: 'play', playerId: botId, cardIds: [mult.id] };
    if (me.hand.some(c => c.kind === 'shield')) return { type: 'shield', playerId: botId };
    if (me.hand.some(c => c.kind === 'counter')) return { type: 'counter', playerId: botId };
    const divs = me.hand.filter(c => c.kind === 'div').slice(0, 2);
    // A second /2 is worth its card only when it saves two draws or more, and it may not be the last card (RD19).
    const total = state.pending.total;
    const both = divs.length === 2 && me.hand.length > 2 && Math.floor(total / 2) - Math.floor(total / 4) >= 2;
    if (divs.length) return { type: 'play', playerId: botId, cardIds: (both ? divs : divs.slice(0, 1)).map(c => c.id) };
    return { type: 'draw', playerId: botId };
  }

  // Normal turn: pick the simplest legal single card. RD19: never go out on a black card
  // (incl. gift, which also sheds the gifted card -> would empty a 2-card hand).
  // A recycle takes on the card it copies (RD14), so its inputs come from that card.
  const copied = recycleTarget(state.discardPile)?.card;
  const effectiveOf = (c: Card): Card => (c.kind === 'recycle' && copied ? copied : c);
  const playable = getPlayableCards(state, botId)
    .filter(c => !(lastCard && isBlack(c)) && !(effectiveOf(c).kind === 'gift' && me.hand.length <= 2)
      && c.kind !== 'mult' && c.kind !== 'div'
      && !(isTargeted(effectiveOf(c)) && !weakest(state, botId, effectiveOf(c).kind)));
  if (playable.length === 0) return { type: 'draw', playerId: botId };
  const card = [...playable].sort((a, b) => rank(a) - rank(b))[0];
  const effective = effectiveOf(card);

  const m: Extract<Move, { type: 'play' }> = { type: 'play', playerId: botId, cardIds: [card.id] };
  if (needsColor(effective) || card.kind === 'recycle') m.chosenColor = bestColor(state, me.hand);
  if (isTargeted(effective)) m.targetId = weakest(state, botId, effective.kind)?.id;
  if (effective.kind === 'gift') m.giftCardId = me.hand.find(c => c.id !== card.id)?.id;
  // A recycled minus dumps nothing: dumping could empty the hand on a black card (RD19).
  if (card.kind === 'minus') m.minusDiscardIds = me.hand.filter(c => c.id !== card.id && c.color === card.color).map(c => c.id);
  return m;
}
