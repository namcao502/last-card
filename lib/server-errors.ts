import type { ReasonDetails } from '@last-card/engine';
import type { ServerErrorCode } from '@last-card/protocol';
import type { Dict } from '@/lib/i18n';

/** An error with a stable code the UI translates; thrown by the practice engine wrapper. */
export class ServerError extends Error {
  constructor(message: string, readonly reasonCode: ServerErrorCode, readonly details?: ReasonDetails) {
    super(message);
    this.name = 'ServerError';
  }
}

interface CodedError { message: string; reasonCode?: unknown; details?: ReasonDetails }

/** Swap a card kind or colour detail for its name in the UI language. */
function localizeDetails(details: ReasonDetails | undefined, t: Dict): ReasonDetails {
  const out: ReasonDetails = { ...details };
  const { kind, color } = out;
  if (typeof kind === 'string' && kind in t.cards) {
    const entry = (t.cards as Record<string, unknown>)[kind];
    if (typeof entry === 'object' && entry !== null && 'name' in entry) out.kind = String((entry as { name: unknown }).name);
  }
  if (typeof color === 'string' && color in t.colors) out.color = t.colors[color as keyof typeof t.colors];
  return out;
}

/** The UI-language text for a server/engine error; unknown codes fall back to the English message. */
export function translateServerError(err: unknown, t: Dict): string {
  if (!(err instanceof Error)) return t.errors.generic;
  const { message, reasonCode, details } = err as Error & CodedError;
  if (typeof reasonCode !== 'string' || !Object.hasOwn(t.serverErrors, reasonCode)) return message;
  const text = t.serverErrors[reasonCode as ServerErrorCode];
  return typeof text === 'function' ? text(localizeDetails(details, t)) : text;
}
