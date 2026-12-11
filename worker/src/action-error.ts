import type { ReasonDetails } from '@last-card/engine';
import type { ServerErrorCode } from '@last-card/protocol';

/** A rejected room action; the message and stable code go back to the client as the result error. */
export class ActionError extends Error {
  constructor(message: string, readonly code: ServerErrorCode, readonly details?: ReasonDetails) {
    super(message);
  }
}
