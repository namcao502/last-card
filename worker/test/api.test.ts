import { describe, expect, it } from 'vitest';
import type { CreateRoomResponse, LobbyRoom } from '@last-card/protocol';
import { api, createRoom, emulatorToken } from './helpers';

describe('POST /api/rooms', () => {
  it('returns 401 JSON without a token', async () => {
    const res = await api('/api/rooms', { method: 'POST' });
    expect(res.status).toBe(401);
    expect(await res.json()).toEqual({ error: 'Sign in first', code: 'signInFirst' });
  });
  it('returns 403 for an anonymous account', async () => {
    const res = await api('/api/rooms', { method: 'POST', token: emulatorToken({ sub: 'anon', provider: 'anonymous' }) });
    expect(res.status).toBe(403);
  });
  it('returns 400 for a non-object body', async () => {
    const res = await api('/api/rooms', { method: 'POST', token: emulatorToken({ sub: 'u400' }), body: '[1]' });
    expect(res.status).toBe(400);
  });
  it('creates a room with a 4-char code', async () => {
    const res = await createRoom('host1', { name: 'Alice' });
    expect(res.status).toBe(200);
    const { code } = await res.json<CreateRoomResponse>();
    expect(code).toMatch(/^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{4}$/);
  });
  it('rate limits createRoom to 5 per minute', async () => {
    for (let i = 0; i < 5; i++) expect((await createRoom('spammer')).status).toBe(200);
    const res = await createRoom('spammer');
    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({ error: 'Too many requests - slow down', code: 'rateLimited' });
  });
});

describe('GET /api/lobbies', () => {
  it('lists a public room and not a private one', async () => {
    const pub = await (await createRoom('pubHost', { name: 'Pub', isPublic: true })).json<CreateRoomResponse>();
    const priv = await (await createRoom('privHost', { name: 'Priv', isPublic: false })).json<CreateRoomResponse>();
    const res = await api('/api/lobbies', { token: emulatorToken({ sub: 'browser' }) });
    expect(res.status).toBe(200);
    const lobbies = await res.json<LobbyRoom[]>();
    const codes = lobbies.map((l) => l.code);
    expect(codes).toContain(pub.code);
    expect(codes).not.toContain(priv.code);
    expect(lobbies.find((l) => l.code === pub.code)).toMatchObject({ hostId: 'pubHost', hostName: 'Pub', players: 1, phase: 'lobby' });
  });
  it('requires a token', async () => {
    expect((await api('/api/lobbies')).status).toBe(401);
  });
});

describe('router', () => {
  it('returns 404 JSON for an unknown /api path', async () => {
    const res = await api('/api/nope');
    expect(res.status).toBe(404);
    expect(await res.json()).toEqual({ error: 'Not found', code: 'notFound' });
  });
});
