import { isBlack, type Card, type CardColor } from './cards';
import { colorsOf, generates, type PlayColor } from './elements';
import { canStackDraw, getPlayableCards, triggersOvercome } from './rules';
import { recycleTarget, type GameState, type PlayerState } from './state';
import type { Move } from './types';
import { needsColor, isTargeted } from './card-traits';

/** Cards in `hand` that could follow `color`: its own, plus the colour it generates when that rule is on. */
function followers(s: GameState, hand: Card[], color: PlayColor): number {
  const next = s.config.elements?.generate ? generates(color) : color;
  return hand.filter(c => c.color === color || c.color === next).length;
}
function bestColor(s: GameState, hand: Card[]): CardColor {
  return [...colorsOf(s.config)].sort((a, b) => followers(s, hand, b) - followers(s, hand, a))[0];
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
    const div = me.hand.find(c => c.kind === 'div');
    if (div) return { type: 'play', playerId: botId, cardIds: [div.id] };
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
  // Five elements: among equally cheap cards take the one that hits the next player, then the best colour to stay on.
  const elementScore = (c: Card): number => (state.config.elements && !isBlack(c)
    ? (triggersOvercome(state, c) ? 100 : 0) + followers(state, me.hand.filter(x => x.id !== c.id), c.color as PlayColor)
    : 0);
  const card = [...playable].sort((a, b) => rank(a) - rank(b) || elementScore(b) - elementScore(a))[0];
  const effective = effectiveOf(card);

  const m: Extract<Move, { type: 'play' }> = { type: 'play', playerId: botId, cardIds: [card.id] };
  if (needsColor(effective) || card.kind === 'recycle') m.chosenColor = bestColor(state, me.hand);
  if (isTargeted(effective)) m.targetId = weakest(state, botId, effective.kind)?.id;
  if (effective.kind === 'gift') m.giftCardId = me.hand.find(c => c.id !== card.id)?.id;
  // A recycled minus dumps nothing: dumping could empty the hand on a black card (RD19).
  if (card.kind === 'minus') m.minusDiscardIds = me.hand.filter(c => c.id !== card.id && c.color === card.color).map(c => c.id);
  return m;
}
