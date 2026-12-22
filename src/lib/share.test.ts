// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareInvite } from './share';

const invite = { url: 'https://x/?room=ABCD', title: 'Last Card', text: 'Join' };
const setPointer = (coarse: boolean) => {
  vi.stubGlobal('matchMedia', (q: string) => ({ matches: coarse && q.includes('coarse') }));
};

describe('shareInvite', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('shareInvite_Touch_UsesShareSheet', async () => {
    setPointer(true);
    const share = vi.fn().mockResolvedValue(undefined);
    const writeText = vi.fn();
    expect(await shareInvite(invite, { share, clipboard: { writeText } } as unknown as Navigator)).toBe('shared');
    expect(share).toHaveBeenCalledWith(invite);
    expect(writeText).not.toHaveBeenCalled();
  });

  it('shareInvite_TouchSheetClosed_Cancelled', async () => {
    setPointer(true);
    const share = vi.fn().mockRejectedValue(new DOMException('closed', 'AbortError'));
    expect(await shareInvite(invite, { share, clipboard: { writeText: vi.fn() } } as unknown as Navigator)).toBe('cancelled');
  });

  it('shareInvite_Desktop_CopiesLink', async () => {
    setPointer(false);
    const writeText = vi.fn().mockResolvedValue(undefined);
    expect(await shareInvite(invite, { share: vi.fn(), clipboard: { writeText } } as unknown as Navigator)).toBe('copied');
    expect(writeText).toHaveBeenCalledWith(invite.url);
  });

  it('shareInvite_ClipboardBlocked_Failed', async () => {
    setPointer(false);
    const writeText = vi.fn().mockRejectedValue(new Error('denied'));
    expect(await shareInvite(invite, { clipboard: { writeText } } as unknown as Navigator)).toBe('failed');
  });
});
