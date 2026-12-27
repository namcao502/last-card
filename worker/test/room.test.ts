import { describe, expect, it } from 'vitest';
import { CLOSE_ROOM_DELETED, type CreateRoomResponse, type StateMessage } from '@last-card/protocol';
import { createRoom, emulatorToken, openSocket } from './helpers';

async function newRoom(uid: string): Promise<string> {
  return (await (await createRoom(uid, { name: 'Host' })).json<CreateRoomResponse>()).code;
}

describe('room WebSocket', () => {
  it('closes an unknown room at once with the "room deleted" code', async () => {
    const { next } = await openSocket('ZZZZ');
    expect(await next()).toEqual({ kind: 'close', code: CLOSE_ROOM_DELETED });
  });
  it('closes 4001 on a message before hello', async () => {
    const { ws, next } = await openSocket(await newRoom('h1'));
    ws.send(JSON.stringify({ type: 'action', id: '1', action: 'start', args: {} }));
    expect(await next()).toEqual({ kind: 'close', code: 4001 });
  });
  it('closes 4001 on a hello with an invalid token', async () => {
    const { ws, next } = await openSocket(await newRoom('h2'));
    ws.send(JSON.stringify({ type: 'hello', token: 'bad' }));
    expect(await next()).toEqual({ kind: 'close', code: 4001 });
  });
  it('sends the member the chat history, then a state snapshot, after hello', async () => {
    const code = await newRoom('h3');
    const { ws, next } = await openSocket(code);
    ws.send(JSON.stringify({ type: 'hello', token: emulatorToken({ sub: 'h3' }) }));
    expect(await next()).toEqual({ kind: 'message', data: { type: 'chat', messages: [] } });
    const event = await next();
    if (event.kind !== 'message') throw new Error(`expected a message, got close ${event.code}`);
    const state = event.data as StateMessage;
    expect(state.type).toBe('state');
    expect(state.meta).toEqual(expect.objectContaining({ code, hostId: 'h3', phase: 'lobby' }));
    expect(state.seats).toEqual([expect.objectContaining({ id: 'h3', name: 'Host', seatIndex: 0, status: 'active' })]);
    expect(state.presence.h3.online).toBe(true);
    ws.close(1000);
  });
  it('answers an action after hello with a result', async () => {
    const { ws, next } = await openSocket(await newRoom('h4'));
    ws.send(JSON.stringify({ type: 'hello', token: emulatorToken({ sub: 'h4' }) }));
    await next(); // chat history
    await next(); // state
    ws.send(JSON.stringify({ type: 'action', id: 'a1', action: 'pause', args: {} }));
    expect(await next()).toEqual({ kind: 'message', data: { type: 'result', id: 'a1', ok: false, error: 'No game in progress', code: 'noGameInProgress' } });
    ws.close(1000);
  });
});
