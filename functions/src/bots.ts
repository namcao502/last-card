import { onValueWritten } from 'firebase-functions/v2/database';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { logger } from 'firebase-functions/v2';
import { botChooseMove, isMoveLegal, applyMove, skipTurn, forfeit, activeId } from '@last-card/engine';
import { db } from './firebase.js';
import { guard } from './guard.js';
import { applyAuthoritative, TURN_MS } from './game.js';

const ACTIONABLE = ['playing', 'duel', 'bombResponse'];
const DISCONNECT_MS = 30000; // grace to reconnect before being moved to the audience

const isPaused = async (roomId: string): Promise<boolean> =>
  (await db.ref(`rooms/${roomId}/meta/paused`).get()).val() === true;

/**
 * Drive the player on turn once: bots play after a short delay; online humans are left to the
 * client-enforced turn timer (forceTimeout); offline humans are skipped (no draw) within their
 * reconnect window and moved to the audience after 30s. All paths run through the same
 * transactional applyAuthoritative as human moves. No-ops while the game is paused (re-checked
 * after each delay so an in-flight bot move / forfeit cannot land during a pause).
 */
export async function driveTurnOnce(roomId: string, turnId: string): Promise<void> {
  if (await isPaused(roomId)) return;
  const phase = (await db.ref(`rooms/${roomId}/meta/phase`).get()).val();
  if (!ACTIONABLE.includes(phase)) return;

  const seat = (await db.ref(`rooms/${roomId}/seats/${turnId}`).get()).val();

  // --- Bot: play after a short pacing delay -------------------------------
  // A bot can stay on turn after its own move - RD7 playAgain (no advance), or a skip in a
  // 2-player game that bounces back to the same seat. public/turnId is then unchanged, so the
  // turnId-change trigger never re-fires; we must drive the same bot again here or it freezes.
  // (redactFor computes public/turnId exactly like activeId, so an unchanged activeId means an
  // unchanged turnId and no trigger.) Loop until the turn leaves this bot; cap as a safety net.
  if (seat?.isBot === true) {
    let actingId = turnId;
    for (let guard = 0; guard < 64; guard++) {
      await new Promise((r) => setTimeout(r, 900));
      if (await isPaused(roomId)) return;                  // host paused during the pacing delay
      const after = await applyAuthoritative(roomId, (state) => {
        if (!ACTIONABLE.includes(state.phase) || activeId(state) !== actingId) return undefined;
        // If the AI ever picks an illegal move (e.g. a targeted card with no valid opponent),
        // fall back to the safe default (draw) so the bot can never freeze its own turn.
        let move = botChooseMove(state, actingId);
        if (!isMoveLegal(state, move).ok) {
          logger.warn('Bot picked an illegal move; falling back to draw', { roomId, botId: actingId, phase: state.phase });
          move = { type: 'draw', playerId: actingId };
        }
        return isMoveLegal(state, move).ok ? applyMove(state, move) : undefined;
      });
      if (!after) return;                                  // aborted (illegal / turn already moved) or game gone
      const nextId = activeId(after);
      if (nextId !== actingId) return;                     // turn advanced -> the turnId trigger drives the next actor
      if (!ACTIONABLE.includes(after.phase)) return;       // game over / non-actionable phase
      if (after.players.find((p) => p.id === nextId)?.isBot !== true) return; // a human now holds the repeat turn
      actingId = nextId;                                   // same bot still on turn -> drive it again
    }
    logger.warn('Bot turn loop hit its iteration cap (possible stuck turn)', { roomId, botId: actingId });
    return;
  }

  // --- Human: the server only acts when they are OFFLINE ------------------
  const presenceRef = db.ref(`rooms/${roomId}/presence/${turnId}`);
  if ((await presenceRef.get()).val()?.online !== false) return; // online -> client handles it

  await new Promise((r) => setTimeout(r, 2000)); // grace for brief blips / disconnect on own turn
  if (await isPaused(roomId)) return;            // host paused during the grace -> no skip / forfeit
  const presence = (await presenceRef.get()).val();
  if (presence?.online !== false) return;        // reconnected during the grace

  const offlineMs = Date.now() - (presence?.lastSeen ?? Date.now());
  const forfeited = offlineMs >= DISCONNECT_MS;
  const result = await applyAuthoritative(roomId, (state) => {
    if (!ACTIONABLE.includes(state.phase) || activeId(state) !== turnId) return undefined;
    return forfeited ? forfeit(state, turnId) : skipTurn(state);
  });
  if (result)
    logger.info(`Offline player ${forfeited ? 'forfeited to the audience' : 'skipped'}`, { roomId, turnId, offlineMs });
}

/** Fires whenever the active turn changes. */
// The trigger must run in the database's region (asia-southeast1) in production, but the Functions
// emulator only fires RTDB triggers registered in us-central1; FUNCTIONS_EMULATOR is unset at deploy.
const TRIGGER_REGION = process.env.FUNCTIONS_EMULATOR === 'true' ? 'us-central1' : 'asia-southeast1';

// 120s: a bot can chain up to 64 paced moves (~58s) in one invocation, too close to the 60s default.
export const driveBots = onValueWritten({
  ref: 'rooms/{roomId}/public/turnId', region: TRIGGER_REGION, timeoutSeconds: 120,
}, async (event) => {
  const turnId = event.data.after.val() as string | null;
  if (!turnId) return;
  const { roomId } = event.params;
  try {
    await driveTurnOnce(roomId, turnId);
  } catch (err) {
    // The platform would log an unhandled rejection with no context; attach room/turn and rethrow
    // so the trigger's normal retry semantics are preserved.
    logger.error('driveBots failed to drive the turn', { roomId, turnId, error: err instanceof Error ? err.message : String(err) });
    throw err;
  }
});

/** Host pauses the game: freeze the turn timer (clear the deadline) and stop all auto-driving. */
export const pauseGame = onCall(async (req) => {
  const uid = await guard(req.auth, 'pauseGame');
  const roomId = String(req.data?.roomId ?? '');
  const meta = (await db.ref(`rooms/${roomId}/meta`).get()).val();
  if (!meta) throw new HttpsError('not-found', 'Room not found');
  if (meta.hostId !== uid) throw new HttpsError('permission-denied', 'Only the host may pause');
  if (!ACTIONABLE.includes(meta.phase)) throw new HttpsError('failed-precondition', 'No game in progress');
  await db.ref(`rooms/${roomId}`).update({ 'meta/paused': true, 'public/turnDeadline': null });
  return { ok: true };
});

/** Host resumes: clear the flag, re-stamp a fresh deadline, and re-kick the current turn driver
 *  (driveBots only fires on a turnId change, so a bot / offline player on turn would otherwise stall). */
export const resumeGame = onCall(async (req) => {
  const uid = await guard(req.auth, 'resumeGame');
  const roomId = String(req.data?.roomId ?? '');
  const meta = (await db.ref(`rooms/${roomId}/meta`).get()).val();
  if (!meta) throw new HttpsError('not-found', 'Room not found');
  if (meta.hostId !== uid) throw new HttpsError('permission-denied', 'Only the host may resume');
  if (meta.paused !== true) return { ok: true };
  await db.ref(`rooms/${roomId}`).update({
    'meta/paused': false,
    'public/turnDeadline': ACTIONABLE.includes(meta.phase) ? Date.now() + TURN_MS : null,
  });
  const turnId = (await db.ref(`rooms/${roomId}/public/turnId`).get()).val() as string | null;
  if (turnId) await driveTurnOnce(roomId, turnId);
  return { ok: true };
});
