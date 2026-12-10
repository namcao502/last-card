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
    await set(ref(db, 'rooms/R1/meta/hostId'), 'alice');
    for (const [uid, name] of [['dave', 'Dave'], ['erin', 'Erin']]) {
      await set(ref(db, `rooms/R1/members/${uid}`), true);
      await set(ref(db, `rooms/R1/seats/${uid}/name`), name);
    }
    await set(ref(db, 'rooms/R1/chat/rp1'), { uid: 'bob', name: 'Bob', kind: 'text', body: 'rude', ts: 1 });
    await set(ref(db, 'rooms/R1/chat/rp2'), { uid: 'alice', name: 'Alice', kind: 'text', body: 'mine', ts: 2 });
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

  describe('chat mute', () => {
    it('the host can mute a member chat', async () => {
      const db = env.authenticatedContext('alice').database();
      await assertSucceeds(set(ref(db, 'rooms/R1/chatMuted/dave'), true));
    });
    it('a non-host cannot mute', async () => {
      const db = env.authenticatedContext('bob').database();
      await assertFails(set(ref(db, 'rooms/R1/chatMuted/carol'), true));
    });
    it('the host cannot mute themselves', async () => {
      const db = env.authenticatedContext('alice').database();
      await assertFails(set(ref(db, 'rooms/R1/chatMuted/alice'), true));
    });
    it('a muted member cannot post', async () => {
      const db = env.authenticatedContext('dave').database();
      await assertFails(postChat(db, 'dave', 'mu1'));
    });
    it('the host can unmute, after which the member can post', async () => {
      const host = env.authenticatedContext('alice').database();
      const db = env.authenticatedContext('dave').database();
      await assertSucceeds(set(ref(host, 'rooms/R1/chatMuted/dave'), null));
      await assertSucceeds(postChat(db, 'dave', 'mu2'));
    });
  });

  describe('chat reports', () => {
    const report = (db: Parameters<typeof ref>[0], reporter: string, msgId: string, over: Record<string, unknown> = {}) =>
      set(ref(db, `reports/R1/${reporter}/${msgId}`),
        { targetUid: 'bob', targetName: 'Bob', body: 'rude', ts: serverTimestamp(), ...over });

    it('a member can report another member message', async () => {
      const db = env.authenticatedContext('carol').database();
      await assertSucceeds(report(db, 'carol', 'rp1'));
    });
    it('a report of a missing message is rejected', async () => {
      const db = env.authenticatedContext('carol').database();
      await assertFails(report(db, 'carol', 'nope'));
    });
    it('a report with a body that differs from the message is rejected', async () => {
      const db = env.authenticatedContext('erin').database();
      await assertFails(report(db, 'erin', 'rp1', { body: 'something else' }));
    });
    it('reporting your own message is rejected', async () => {
      const db = env.authenticatedContext('alice').database();
      await assertFails(report(db, 'alice', 'rp2', { targetUid: 'alice', targetName: 'Alice', body: 'mine' }));
    });
    it('the same report twice is rejected', async () => {
      const db = env.authenticatedContext('erin').database();
      await assertSucceeds(report(db, 'erin', 'rp1'));
      await assertFails(report(db, 'erin', 'rp1'));
    });
    it('nobody can read reports', async () => {
      const db = env.authenticatedContext('carol').database();
      await assertFails(get(ref(db, 'reports/R1/carol/rp1')));
      await assertFails(get(ref(db, 'reports/R1')));
    });
  });
});
