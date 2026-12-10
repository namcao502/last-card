import { describe, it, afterEach, expect } from 'vitest';
import {
  createGame, applyMove, activeId, DEFAULT_CONFIG,
  type GameState, type PlayerSeed,
} from '@last-card/engine';
import { db } from '../src/firebase.js';
import { applyAuthoritative, project } from '../src/game.js';
import { driveTurnOnce } from '../src/bots.js';
import { sanitize, normalize } from '../src/serde.js';
import { guard } from '../src/guard.js';
import { RATE_LIMITS } from '../src/ratelimit.js';

// Admin-side orchestration against the RTDB emulator. MUST run under the database emulator:
//   firebase emulators:exec --only database "vitest run --root functions test/game.integration.test.ts"
// (importing ../src/firebase.js calls getDatabase(), which needs FIREBASE_DATABASE_EMULATOR_HOST -
// set automatically by emulators:exec). The admin SDK bypasses the security rules, so reads/writes
// here are not gated by database.rules.json (those are covered by rules.test.ts).

const config = DEFAULT_CONFIG;
const humans = (n: number): PlayerSeed[] =>
  Array.from({ length: n }, (_, i) => ({ id: `h${i + 1}`, name: `H${i + 1}`, isBot: false }));

/** Write authoritative state + the /rooms projection, then seed seats.isBot and presence -
 *  project() omits those, but driveTurnOnce reads them to classify bot vs online vs offline. */
async function seedRoom(roomId: string, state: GameState, online: Record<string, boolean> = {}): Promise<void> {
  await db.ref(`secure/${roomId}`).set(sanitize(state));
  await project(roomId, state); // sets rooms/{id}/meta/phase + public + seats/{id}/{handCount,status,turn} + hands
  const updates: Record<string, unknown> = {};
  for (const p of state.players) {
    updates[`seats/${p.id}/isBot`] = p.isBot;
    if (!p.isBot) updates[`presence/${p.id}`] = { online: online[p.id] ?? true, lastSeen: Date.now() };
  }
  await db.ref(`rooms/${roomId}`).update(updates);
}

async function loadSecure(roomId: string): Promise<GameState | null> {
  const snap = await db.ref(`secure/${roomId}`).get();
  return snap.exists() ? normalize(snap.val()) : null;
}

afterEach(async () => {
  await Promise.all(['secure', 'rooms', 'hands', 'lobbies', 'peek'].map((r) => db.ref(r).set(null)));
});

describe('applyAuthoritative', () => {
  it('returns null for an absent game (no transaction)', async () => {
    expect(await applyAuthoritative('missing', (s) => s)).toBeNull();
  });

  it('commits a transform and projects to /rooms, /seats and /hands', async () => {
    const roomId = 'r-commit';
    const state = createGame(humans(2), config, 's-commit');
    await seedRoom(roomId, state);
    const turnId = state.players[state.turnIndex].id;

    const result = await applyAuthoritative(roomId, (s) => applyMove(s, { type: 'draw', playerId: turnId }));
    expect(result).not.toBeNull();

    // The drawer took a card: 7 dealt -> 8 in hand, reflected in both /secure and the projection.
    expect(result!.players.find((p) => p.id === turnId)!.hand).toHaveLength(8);
    expect((await db.ref(`rooms/${roomId}/seats/${turnId}/handCount`).get()).val()).toBe(8);
    const pub = (await db.ref(`rooms/${roomId}/public`).get()).val();
    expect(pub.turnId).toBeTruthy();
    expect((await db.ref(`hands/${roomId}/${turnId}/cards`).get()).exists()).toBe(true);
  });

  it('aborts (returns null) and leaves state unchanged when the transform returns undefined', async () => {
    const roomId = 'r-abort';
    const state = createGame(humans(2), config, 's-abort');
    await seedRoom(roomId, state);
    const before = await loadSecure(roomId);

    expect(await applyAuthoritative(roomId, () => undefined)).toBeNull();

    const after = await loadSecure(roomId);
    expect(after!.players.map((p) => p.hand.length)).toEqual(before!.players.map((p) => p.hand.length));
  });
});

describe('driveTurnOnce', () => {
  it('plays for a bot on turn', async () => {
    const roomId = 'r-bot';
    const seeds: PlayerSeed[] = [
      { id: 'bot1', name: 'Bot', isBot: true },
      { id: 'h1', name: 'H1', isBot: false },
    ];
    const state = createGame(seeds, config, 's-bot'); // turnIndex 0 = bot1
    await seedRoom(roomId, state);
    const before = await loadSecure(roomId);

    await driveTurnOnce(roomId, 'bot1');

    const after = await loadSecure(roomId);
    const moved = after!.players.find((p) => p.id === 'bot1')!.hand.length
      !== before!.players.find((p) => p.id === 'bot1')!.hand.length;
    // The bot acted: its hand changed (played or drew) and/or the turn left it.
    expect(moved || activeId(after!) !== 'bot1').toBe(true);
  }, 20000);

  it('leaves an online human untouched (the client timer handles them)', async () => {
    const roomId = 'r-online';
    const state = createGame(humans(2), config, 's-online'); // h1 on turn
    await seedRoom(roomId, state, { h1: true });
    const before = await loadSecure(roomId);

    await driveTurnOnce(roomId, 'h1');

    const after = await loadSecure(roomId);
    expect(after!.players.map((p) => p.hand.length)).toEqual(before!.players.map((p) => p.hand.length));
    expect(activeId(after!)).toBe('h1');
  });

  it('skips an offline human within the reconnect grace (no forfeit)', async () => {
    const roomId = 'r-skip';
    const state = createGame(humans(2), config, 's-skip'); // h1 on turn
    await seedRoom(roomId, state, { h1: false }); // presence lastSeen = now -> within 30s grace
    await driveTurnOnce(roomId, 'h1');

    const after = await loadSecure(roomId);
    expect(after!.players.find((p) => p.id === 'h1')!.status).toBe('active'); // skipped, not forfeited
    expect(activeId(after!)).not.toBe('h1'); // turn advanced past them
  }, 15000);

  it('forfeits an offline human past the reconnect grace', async () => {
    const roomId = 'r-forfeit';
    const state = createGame(humans(2), config, 's-forfeit'); // h1 on turn
    await seedRoom(roomId, state, { h1: false });
    await db.ref(`rooms/${roomId}/presence/h1`).set({ online: false, lastSeen: Date.now() - 31000 });

    await driveTurnOnce(roomId, 'h1');

    const after = await loadSecure(roomId);
    expect(after!.players.find((p) => p.id === 'h1')!.status).toBe('out'); // moved to the audience
  }, 15000);
});

describe('project', () => {
  it('ignores a stale projection that lands after a newer one', async () => {
    const roomId = 'r-order';
    const older = createGame(humans(2), config, 's-order');
    await seedRoom(roomId, older);
    const newer = applyMove(older, { type: 'draw', playerId: activeId(older)! });

    await project(roomId, newer);
    await project(roomId, older);                        // late, out-of-order write

    const pub = (await db.ref(`rooms/${roomId}/public`).get()).val();
    expect(pub.rev).toBe(newer.eventSeq);
    expect(pub.turnId).toBe(activeId(newer));
  });
});

describe('guard (rate limit)', () => {
  it('rejects the call past the per-minute limit', async () => {
    const auth = { uid: 'spammer', token: { firebase: { sign_in_provider: 'google.com' } } } as unknown as Parameters<typeof guard>[0];
    for (let i = 0; i < RATE_LIMITS.createRoom.max; i++) await expect(guard(auth, 'createRoom')).resolves.toBe('spammer');
    await expect(guard(auth, 'createRoom')).rejects.toThrow(/Too many requests/);
    await db.ref('ratelimit').set(null);
  });
});
