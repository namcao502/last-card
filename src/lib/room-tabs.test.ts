// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { enterRoomTab, otherTabsInRoom, soundAllowedHere } from './room-tabs';

/** A stand-in channel: records what this tab posts and lets the test deliver another tab's messages. */
function fakeChannel() {
  const sent: unknown[] = [];
  const ch = { onmessage: null as ((e: MessageEvent) => void) | null, postMessage: (m: unknown) => sent.push(m), close: () => {} };
  const deliver = (data: unknown) => ch.onmessage?.({ data } as MessageEvent);
  return { ch: ch as unknown as BroadcastChannel, sent, deliver };
}

describe('room tabs', () => {
  it('enterRoomTab_OtherTabSameRoom_CountsItAndRepliesToHello', () => {
    const f = fakeChannel();
    const leave = enterRoomTab('ABCD', () => f.ch);
    expect(f.sent.map((m) => (m as { type: string }).type)).toEqual(['hello', 'active']);
    f.deliver({ type: 'hello', tabId: 'other', roomId: 'ABCD' });
    expect(otherTabsInRoom()).toBe(1);
    expect(f.sent.at(-1)).toMatchObject({ type: 'here', roomId: 'ABCD' });
    f.deliver({ type: 'here', tabId: 'elsewhere', roomId: 'WXYZ' });
    expect(otherTabsInRoom()).toBe(1); // a different room does not count
    f.deliver({ type: 'bye', tabId: 'other' });
    expect(otherTabsInRoom()).toBe(0);
    leave();
  });

  it('soundAllowedHere_OtherTabUsedLater_MutesUntilThisTabIsFocused', () => {
    const f = fakeChannel();
    const leave = enterRoomTab('ABCD', () => f.ch);
    expect(soundAllowedHere()).toBe(true);
    f.deliver({ type: 'active', tabId: 'other', roomId: 'ABCD' });
    expect(soundAllowedHere()).toBe(false);
    window.dispatchEvent(new Event('focus'));
    expect(soundAllowedHere()).toBe(true);
    leave();
    expect(soundAllowedHere()).toBe(true);
  });
});
