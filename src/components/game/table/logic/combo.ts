import { canStackDraw, classifySet, isBlack, isPlayable, type Card } from '@last-card/engine';
import type { PublicState } from '@/lib/hooks/useRoom';

/** What the client knows about the table when it judges a multi-card play. */
export interface ComboContext {
  pub: Pick<PublicState, 'discardTop' | 'currentColor' | 'colorLocked' | 'pending' | 'pendingUntil' | 'goAgain' | 'phase'>;
  handSize: number;
  drawnPlayableCardId: string | null;
}

export type ComboProblem =
  | 'invalid' | 'noCombos' | 'stackOnlyX2' | 'x2NeedsStack' | 'x2CannotStack'
  | 'leadNotPlayable' | 'mustContinueColor' | 'cannotFinishBlack';

export type SetLegality = { ok: true } | { ok: false; reason: ComboProblem };

const isColoredNumber = (c: Card): boolean => c.kind === 'number' && c.color !== 'black' && c.value !== null;

/** Answering a bomb or a swap: only a shield, a counter or accepting. */
const isResponse = (ctx: ComboContext): boolean => ctx.pub.phase === 'bombResponse' || ctx.pub.phase === 'targetResponse';

/** Only a plain turn (no stack, draw-until threat, bomb / swap response or just-drawn card) allows pairs and runs. */
const allowsNumberCombos = (ctx: ComboContext): boolean =>
  ctx.drawnPlayableCardId === null && !isResponse(ctx) && !ctx.pub.pendingUntil && !ctx.pub.pending;

/** x2 sets and a pair of /2 answer a stack. */
const allowsStackSets = (ctx: ComboContext): boolean =>
  ctx.drawnPlayableCardId === null && !isResponse(ctx) && !ctx.pub.pendingUntil && !!ctx.pub.pending;

/** Mirrors the engine's lead checks for a pair / run on a normal turn. */
function canLead(c: Card, ctx: ComboContext): boolean {
  const { discardTop, currentColor, colorLocked, goAgain } = ctx.pub;
  if (!isPlayable(c, discardTop, currentColor, colorLocked)) return false;
  return !(goAgain && !isBlack(c) && c.color !== currentColor);
}

/** Mirrors rules.ts isMoveLegal for a multi-card set; singles keep isCardPlayable. */
export function setLegality(cards: Card[], ctx: ComboContext): SetLegality {
  const res = classifySet(cards);
  if (!res.ok) return { ok: false, reason: 'invalid' };
  const c = res.combo;
  if (c.kind === 'single') return { ok: true };
  if (ctx.handSize === c.cards.length && isBlack(c.finalTop)) return { ok: false, reason: 'cannotFinishBlack' };
  if (ctx.drawnPlayableCardId !== null || isResponse(ctx) || ctx.pub.pendingUntil)
    return { ok: false, reason: 'noCombos' };
  if (ctx.pub.pending) {
    if (c.kind === 'divPair') return { ok: true };
    if (!c.isX2) return { ok: false, reason: 'stackOnlyX2' };
    return canStackDraw(ctx.pub.pending, c.draw as Card) ? { ok: true } : { ok: false, reason: 'x2CannotStack' };
  }
  if (c.isX2 || c.kind === 'divPair') return { ok: false, reason: 'x2NeedsStack' };
  if (!isPlayable(c.lead, ctx.pub.discardTop, ctx.pub.currentColor, ctx.pub.colorLocked))
    return { ok: false, reason: 'leadNotPlayable' };
  if (ctx.pub.goAgain && !isBlack(c.lead) && c.lead.color !== ctx.pub.currentColor)
    return { ok: false, reason: 'mustContinueColor' };
  return { ok: true };
}

/** Ids of the OTHER hand cards that can join `card` in a multi-card set the engine would accept. */
export function comboMates(hand: Card[], card: Card, ctx: ComboContext): string[] {
  if (card.kind === 'draw' || card.kind === 'mult') {
    const pending = ctx.pub.pending;
    if (!allowsStackSets(ctx) || !pending) return [];
    const want = card.kind === 'draw' ? 'mult' : 'draw';
    if (card.kind === 'draw' && !canStackDraw(pending, card)) return [];
    return hand
      .filter((c) => c.id !== card.id && c.kind === want && (want === 'mult' || canStackDraw(pending, c)))
      .map((c) => c.id);
  }
  // Two /2 quarter the stack; not as the last two cards, since a black card may not end the hand.
  if (card.kind === 'div')
    return allowsStackSets(ctx) && ctx.handSize > 2 ? hand.filter((c) => c.id !== card.id && c.kind === 'div').map((c) => c.id) : [];
  if (!isColoredNumber(card) || !allowsNumberCombos(ctx)) return [];

  const sameColor = hand.filter((c) => isColoredNumber(c) && c.color === card.color);
  const values = new Set(sameColor.map((c) => c.value as number));
  const mine = card.value as number;

  // Walk the maximal consecutive chain of distinct values around the card.
  let lo = mine;
  let hi = mine;
  while (values.has(lo - 1)) lo--;
  while (values.has(hi + 1)) hi++;

  // A run is led by its lowest card, so a usable run starts at the starter or at a playable lower card.
  const leads = [...values].filter((v) => v >= lo && v <= mine && (v === mine || canLead(sameColor.find((c) => c.value === v) as Card, ctx)));
  const lowestLead = leads.length === 0 ? mine : Math.min(...leads);
  const runPossible = hi - lowestLead >= 2;

  return sameColor
    .filter((c) => {
      if (c.id === card.id) return false;
      const v = c.value as number;
      if (v === mine) return true;
      return runPossible && v >= lowestLead && v <= hi;
    })
    .map((c) => c.id);
}

/** Ids of playable cards that have at least one combo mate. */
export function comboStarters(hand: Card[], isPlayableCard: (c: Card) => boolean, ctx: ComboContext): string[] {
  return hand.filter((c) => isPlayableCard(c) && comboMates(hand, c, ctx).length !== 0).map((c) => c.id);
}
