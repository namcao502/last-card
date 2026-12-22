export type ShareOutcome = 'shared' | 'copied' | 'cancelled' | 'failed';

export interface ShareInvite { url: string; title: string; text: string }

/** Touch devices with the Web Share API get the system share sheet; everyone else copies the link. */
export async function shareInvite(invite: ShareInvite, nav: Navigator = navigator): Promise<ShareOutcome> {
  const coarse = typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
  if (coarse && typeof nav.share === 'function') {
    try {
      await nav.share(invite);
      return 'shared';
    } catch (e) {
      // The user closing the sheet is not an error; anything else falls back to copying.
      if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled';
    }
  }
  try {
    await nav.clipboard.writeText(invite.url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
