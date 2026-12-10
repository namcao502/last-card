// Chat, mute and report rules (ported from the chat cases of functions/test/rules.test.ts).
import { describe, expect, it, vi } from 'vitest';
import { env } from 'cloudflare:workers';
import { runInDurableObject } from 'cloudflare:test';
import type { ChatMessage, ChatMsg } from '@last-card/protocol';
import { ROOM_KEYS } from '../src/room-store';
import { connect, newRoomCode, type RoomClient } from './helpers';

const chats = (c: RoomClient): ChatMsg[] =>
  c.received.filter((m): m is ChatMessage => m.type === 'chat').flatMap((m) => m.messages);

async function waitChat(c: RoomClient, count: number): Promise<ChatMsg[]> {
  await vi.waitFor(() => expect(chats(c).length).toBeGreaterThanOrEqual(count));
  return chats(c);
}

async function room(p: string): Promise<{ code: string; host: RoomClient; guest: RoomClient }> {
  const code = await newRoomCode(`${p}h`);
  const host = await connect(code, `${p}h`, { member: true });
  const guest = await connect(code, `${p}p`);
  await guest.act('join', { name: 'Guest' });
  return { code, host, guest };
}

describe('chat', () => {
  it('broadcasts a trimmed message under the sender seat name to members only', async () => {
    const { code, host, guest } = await room('cb');
    const outsider = await connect(code, 'cbx');
    expect(await guest.act('chat', { kind: 'text', body: '  hello  ' })).toMatchObject({ ok: true });
    const [msg] = await waitChat(host, 1);
    expect(msg).toMatchObject({ uid: 'cbp', name: 'Guest', kind: 'text', body: 'hello' });
    expect(msg.id).toBeTruthy();
    expect(msg.ts).toBeGreaterThan(0);
    expect(chats(outsider)).toEqual([]);
    expect(await outsider.act('chat', { kind: 'text', body: 'hi' })).toMatchObject({ ok: false, error: 'You are not in this room' });
  });

  it('allows one message per second per user and rejects a blank body', async () => {
    const { guest } = await room('cr');
    expect(await guest.act('chat', { kind: 'emote', body: 'x' })).toMatchObject({ ok: true });
    expect(await guest.act('chat', { kind: 'text', body: 'y' })).toMatchObject({ ok: false, error: 'One message per second - slow down' });
    expect(await guest.act('chat', { kind: 'text', body: '   ' })).toMatchObject({ ok: false, error: 'Message is empty' });
  });

  it('sends the last 50 messages to a member before the first state', async () => {
    const { code } = await room('ch');
    await runInDurableObject(env.ROOM.getByName(code), async (_room, state) => {
      const old: ChatMsg[] = Array.from({ length: 60 }, (_, i) => ({ id: `m${i}`, uid: 'chh', name: 'Host', kind: 'text', body: `b${i}`, ts: i }));
      state.storage.kv.put(ROOM_KEYS.chat, old.slice(-50));
    });
    const late = await connect(code, 'chh', { member: true });
    const first = late.received[0];
    expect(first.type).toBe('chat');
    const history = (first as ChatMessage).messages;
    expect(history).toHaveLength(50);
    expect(history[49].id).toBe('m59');
  });
});

describe('mute', () => {
  it('lets only the host mute others, blocks muted senders, and lists them in state', async () => {
    const { host, guest } = await room('mu');
    expect(await guest.act('setChatMuted', { uid: 'muh', muted: true })).toMatchObject({ ok: false, error: 'Only the host may mute' });
    expect(await host.act('setChatMuted', { uid: 'muh', muted: true })).toMatchObject({ ok: false, error: 'You cannot mute yourself' });
    expect(await host.act('setChatMuted', { uid: 'mup', muted: true })).toMatchObject({ ok: true });
    await guest.waitState((s) => s.chatMuted.includes('mup'));
    expect(await guest.act('chat', { kind: 'text', body: 'hi' })).toMatchObject({ ok: false, error: 'You are muted' });
    expect(await host.act('setChatMuted', { uid: 'mup', muted: false })).toMatchObject({ ok: true });
    await guest.waitState((s) => s.chatMuted.length === 0);
    expect(await guest.act('chat', { kind: 'text', body: 'hi' })).toMatchObject({ ok: true });
  });
});

describe('report', () => {
  it('needs an existing message from someone else, stores one record, and logs it', async () => {
    const { code, host, guest } = await room('rp');
    await host.act('chat', { kind: 'text', body: 'rude' });
    const [msg] = await waitChat(guest, 1);
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    expect(await guest.act('report', { messageId: 'nope' })).toMatchObject({ ok: false, error: 'Message not found' });
    expect(await host.act('report', { messageId: msg.id })).toMatchObject({ ok: false, error: 'You cannot report your own message' });
    expect(await guest.act('report', { messageId: msg.id })).toMatchObject({ ok: true });
    expect(await guest.act('report', { messageId: msg.id })).toMatchObject({ ok: true }); // duplicate: ok, no new record
    const reports = await runInDurableObject(env.ROOM.getByName(code), async (_room, state) =>
      state.storage.kv.get<Record<string, unknown>>(ROOM_KEYS.reports));
    expect(Object.keys(reports ?? {})).toEqual([`rpp/${msg.id}`]);
    const logged = log.mock.calls.map((c) => String(c[0])).filter((l) => l.includes('chat_report'));
    log.mockRestore();
    expect(logged).toHaveLength(1);
    expect(JSON.parse(logged[0])).toMatchObject({ event: 'chat_report', roomCode: code, reporterUid: 'rpp', targetUid: 'rph', body: 'rude', msgId: msg.id });
  });
});
