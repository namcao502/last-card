import { describe, it, beforeAll, afterAll } from 'vitest';
import { initializeTestEnvironment, assertFails, assertSucceeds, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { ref, get, set, update, serverTimestamp } from 'firebase/database';
import { readFileSync } from 'node:fs';

let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: 'last-card-test',
    database: { rules: readFileSync('database.rules.json', 'utf8'), host: '127.0.0.1', port: 9000 },
  });
  // Seed a room with two members via the privileged context.
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.database();
    await set(ref(db, 'rooms/R1/members/alice'), true);
    await set(ref(db, 'rooms/R1/members/bob'), true);
    await set(ref(db, 'rooms/R1/seats/alice/name'), 'Alice');
    await set(ref(db, 'rooms/R1/seats/bob/name'), 'Bob');
    await set(ref(db, 'rooms/R1/members/carol'), true);
    await set(ref(db, 'rooms/R1/seats/carol/name'), 'Carol');
    await set(ref(db, 'rooms/R1/public'), { turnId: 'alice' });
    await set(ref(db, 'hands/R1/alice'), { cards: [] });
    await set(ref(db, 'hands/R1/bob'), { cards: [] });
  });
});
afterAll(async () => { await env.cleanup(); });

/** The client's chat write: the message and the sender's rate stamp in ONE multi-path update. */
const postChat = (db: Parameters<typeof ref>[0], uid: string, msgId: string, over: Record<string, unknown> = {}) =>
  update(ref(db, 'rooms/R1'), {
    [`chat/${msgId}`]: { uid, name: uid.charAt(0).toUpperCase() + uid.slice(1), kind: 'text', body: 'hi', ts: serverTimestamp(), ...over },
    [`chatRate/${uid}`]: serverTimestamp(),
  });

describe('RTDB rules', () => {
  it('a member can read public state', async () => {
    const db = env.authenticatedContext('alice').database();
    await assertSucceeds(get(ref(db, 'rooms/R1/public')));
  });
  it('a non-member cannot read the room', async () => {
    const db = env.authenticatedContext('eve').database();
    await assertFails(get(ref(db, 'rooms/R1/public')));
  });
  it('a player can read their own hand', async () => {
    const db = env.authenticatedContext('alice').database();
    await assertSucceeds(get(ref(db, 'hands/R1/alice')));
  });
  it('a player cannot read another player hand', async () => {
    const db = env.authenticatedContext('alice').database();
    await assertFails(get(ref(db, 'hands/R1/bob')));
  });
  it('a client cannot write public state directly', async () => {
    const db = env.authenticatedContext('alice').database();
    await assertFails(set(ref(db, 'rooms/R1/public/turnId'), 'alice'));
  });
  it('a client cannot write a hand directly', async () => {
    const db = env.authenticatedContext('alice').database();
    await assertFails(set(ref(db, 'hands/R1/alice'), { cards: [{ id: 'x', color: 'red', kind: 'number', value: 1 }] }));
  });
  it('a member can post a chat message authored by themselves', async () => {
    const db = env.authenticatedContext('bob').database();
    await assertSucceeds(postChat(db, 'bob', 'm1'));
  });
  it('a second message within a second is rate-limited', async () => {
    const db = env.authenticatedContext('alice').database();
    await assertSucceeds(postChat(db, 'alice', 'm2'));
    await assertFails(postChat(db, 'alice', 'm3'));
  });
  it('a chat message without the rate stamp is rejected', async () => {
    const db = env.authenticatedContext('bob').database();
    await assertFails(set(ref(db, 'rooms/R1/chat/m4'),
      { uid: 'bob', name: 'Bob', kind: 'text', body: 'hi', ts: serverTimestamp() }));
  });
  it('a chat message under another member name is rejected', async () => {
    // carol has not posted yet, so only the name check can reject this
    const db = env.authenticatedContext('carol').database();
    await assertFails(postChat(db, 'carol', 'm5', { name: 'Alice' }));
  });
  it('a client cannot read or reset its own rate-limit counters', async () => {
    const db = env.authenticatedContext('alice').database();
    await assertFails(get(ref(db, 'ratelimit/alice')));
    await assertFails(set(ref(db, 'ratelimit/alice/createRoom'), null));
  });
  it('a member can write their own presence', async () => {
    const db = env.authenticatedContext('alice').database();
    await assertSucceeds(set(ref(db, 'rooms/R1/presence/alice'), { online: true, lastSeen: Date.now() }));
  });
  it('a non-member cannot write presence', async () => {
    const db = env.authenticatedContext('eve').database();
    await assertFails(set(ref(db, 'rooms/R1/presence/eve'), { online: true, lastSeen: Date.now() }));
  });
  it('a member cannot write another user presence', async () => {
    const db = env.authenticatedContext('alice').database();
    await assertFails(set(ref(db, 'rooms/R1/presence/bob'), { online: true, lastSeen: Date.now() }));
  });
});
