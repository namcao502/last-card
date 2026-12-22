// Per-account profile: read, validated save, rate limit, Google accounts only.
import { describe, expect, it } from 'vitest';
import type { Profile } from '@last-card/protocol';
import { api, emulatorToken } from './helpers';

const profile: Profile = { displayName: 'Hana', avatar: 'drawing', tableTheme: 'tea', cardBack: 'gold', sound: false };
const put = (uid: string, body: unknown) =>
  api('/api/profile', { method: 'PUT', token: emulatorToken({ sub: uid }), body: JSON.stringify(body) });
const get = (uid: string) => api('/api/profile', { token: emulatorToken({ sub: uid }) });

describe('/api/profile', () => {
  it('is null before the first save, then returns what was saved', async () => {
    expect(await (await get('pfNew')).json()).toBeNull();
    expect((await put('pfNew', profile)).status).toBe(200);
    expect(await (await get('pfNew')).json()).toEqual(profile);
    expect(await (await get('pfOther')).json()).toBeNull();
  });

  it('rejects an invalid profile and anonymous or missing tokens', async () => {
    expect((await put('pfBad', { ...profile, cardBack: 'rainbow' })).status).toBe(400);
    expect((await put('pfBad', { ...profile, displayName: '   ' })).status).toBe(400);
    expect((await api('/api/profile')).status).toBe(401);
    expect((await api('/api/profile', { token: emulatorToken({ sub: 'anon', provider: 'anonymous' }) })).status).toBe(403);
  });

  it('rate limits saves to 20 per minute', async () => {
    for (let i = 0; i < 20; i++) expect((await put('pfSpam', profile)).status).toBe(200);
    expect((await put('pfSpam', profile)).status).toBe(429);
  });
});
