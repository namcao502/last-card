import { z } from 'zod';
import type { CardColor } from './cards';
import type { Rejection } from './reasons';

export type Move =
  | { type: 'play'; playerId: string; cardIds: string[];
      chosenColor?: CardColor; targetId?: string; giftCardId?: string;
      minusDiscardIds?: string[] }   // minus: the same-color cards the player chose to discard
  | { type: 'draw'; playerId: string }
  | { type: 'shield'; playerId: string }
  | { type: 'counter'; playerId: string };

export type LegalityResult = { ok: true } | Rejection;

// Shape check for a Move arriving from an untrusted client (the submitMove callable).
// A chosen color is never black: black is not a color a player can name.
const id = z.string().min(1).max(64);
const idList = z.array(id).max(60);
const moveSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('play'), playerId: id, cardIds: idList.min(1),
    chosenColor: z.enum(['red', 'green', 'blue', 'yellow', 'purple']).optional(),
    targetId: id.optional(), giftCardId: id.optional(), minusDiscardIds: idList.optional(),
  }),
  z.object({ type: z.literal('draw'), playerId: id }),
  z.object({ type: z.literal('shield'), playerId: id }),
  z.object({ type: z.literal('counter'), playerId: id }),
]);

/** Parse untrusted input into a Move, or null when it is malformed. Null fields are dropped first:
 *  the Firebase callable client encodes an undefined optional as null. */
export function parseMove(raw: unknown): Move | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const withoutNulls = Object.fromEntries(Object.entries(raw).filter(([, v]) => v !== null));
  const res = moveSchema.safeParse(withoutNulls);
  return res.success ? res.data : null;
}
