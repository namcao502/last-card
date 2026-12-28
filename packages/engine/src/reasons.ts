/** Stable codes for every move rejection (isMoveLegal, classifySet); the client maps them to UI text. */
export const REASON_CODES = [
  // classifySet
  'noCards', 'badPairOrX2', 'badRun', 'badSet',
  // isMoveLegal
  'gameNotInProgress', 'notYourTurn', 'notInGame', 'noCardOfKind', 'lastCardShield', 'bombResponseOnly', 'targetResponseOnly',
  'drawnCardOnly', 'nothingToShield', 'duplicateCard', 'invalidColor', 'cardNotInHand', 'cannotFinishBlack',
  'drawTooLow', 'drawBlackOnly', 'drawCannotStack', 'chooseColor', 'stackPlayOnly', 'untilResponseOnly',
  'stackOnlyCard', 'useShieldAction', 'notPlayable', 'mustContinueColor', 'chooseOpponent', 'chooseGift',
  'cannotFinishGift', 'invalidDiscard', 'discardColor', 'bombOnNumber', 'nothingToRecycle',
  'nothingToRecycleOpening', 'chooseColorRecycled', 'chooseOpponentRecycled', 'cannotFinishRecycledGift',
  'cannotEmptyRecycledMinus', 'stealLastCard', 'recycleStackCopy', 'nothingToRecycleStackCard',
] as const;

export type ReasonCode = (typeof REASON_CODES)[number];

/** Values a translation may interpolate (e.g. { kind: 'shield' }). */
export type ReasonDetails = Record<string, string | number>;

export interface Rejection { ok: false; reason: string; code: ReasonCode; details?: ReasonDetails }

/** Build a rejection: `reason` is the English fallback shown when the client has no translation. */
export function reject(code: ReasonCode, reason: string, details?: ReasonDetails): Rejection {
  return details ? { ok: false, reason, code, details } : { ok: false, reason, code };
}
