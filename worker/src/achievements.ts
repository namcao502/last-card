// Achievement rules. The room tallies each game from its log; the directory adds finished games up per account.
import { CARD_TRAITS, type CardKind, type GameState, type LogEntry } from '@last-card/engine';
import { ACHIEVEMENT_IDS, type AchievementId, type AchievementStatus } from '@last-card/protocol';

const COMEBACK_HAND = 15;
/** A comeback must also outgrow the dealt hand, which the host can set as high as 15. */
const COMEBACK_GROWTH = 5;
const IRON_SKIN_DRAW = 10;

export const ALL_SPECIAL_KINDS: readonly CardKind[] = (Object.keys(CARD_TRAITS) as CardKind[]).filter((k) => k !== 'number');

// ---- One game ------------------------------------------------------------------------------------

export interface PlayerTally {
  peakHand: number;
  /** Most cards drawn at once / played at once. */
  peakDraw: number;
  peakPlay: number;
  /** Shields and counters used. */
  blocks: number;
  overloaded: boolean;
  /** Special kinds played. */
  kinds: CardKind[];
}
/** Running totals of the game with this seed; log lines before `nextSeq` are already counted. */
export interface GameTally { seed: string; nextSeq: number; players: Record<string, PlayerTally> }

const EMPTY_TALLY: PlayerTally = { peakHand: 0, peakDraw: 0, peakPlay: 0, blocks: 0, overloaded: false, kinds: [] };

function playedKinds(e: LogEntry): CardKind[] {
  if (e.kind === 'shield' || e.kind === 'counter') return [e.kind];
  return e.kind === 'play' ? (e.cards ?? []).map((c) => c.kind).filter((k) => k !== 'number') : [];
}

function addEntry(t: PlayerTally, e: LogEntry): PlayerTally {
  // A /2 logs its draw as a detail line: cards, but no drawCount.
  const drawn = e.drawCount ?? (e.detail ? e.cards?.length ?? 0 : 0);
  return {
    ...t,
    peakDraw: Math.max(t.peakDraw, drawn),
    peakPlay: e.kind === 'play' ? Math.max(t.peakPlay, e.cards?.length ?? 0) : t.peakPlay,
    blocks: t.blocks + (e.kind === 'shield' || e.kind === 'counter' ? 1 : 0),
    overloaded: t.overloaded || e.kind === 'eliminate',
    kinds: [...new Set([...t.kinds, ...playedKinds(e)])],
  };
}

/** Count a newly stored game state. Runs on every write because the log only keeps its latest lines. */
export function nextTally(previous: GameTally | undefined, game: GameState): GameTally {
  const base: GameTally = previous?.seed === game.seed ? previous : { seed: game.seed, nextSeq: 0, players: {} };
  const fresh = game.log.filter((e) => e.seq >= base.nextSeq);
  const players = Object.fromEntries(game.players.map((p) => {
    const tally = fresh.filter((e) => e.actorId === p.id).reduce(addEntry, base.players[p.id] ?? EMPTY_TALLY);
    return [p.id, { ...tally, peakHand: Math.max(tally.peakHand, p.hand.length) }];
  }));
  return { seed: game.seed, nextSeq: game.eventSeq, players };
}

/** What one finished game says about one player. */
export interface GameFacts {
  comeback: boolean; ironSkin: boolean; lastStanding: boolean; overloaded: boolean;
  biggestPlay: number; blocks: number; kinds: CardKind[];
}

export function gameFacts(game: GameState, tally: GameTally, uid: string): GameFacts {
  const mine = tally.players[uid] ?? EMPTY_TALLY;
  const won = game.winnerId === uid;
  const handLeft = game.players.find((p) => p.id === uid)?.hand.length ?? 0;
  // Someone must have overloaded: a win only because the others left is not a last stand.
  const beatSomeone = Object.entries(tally.players).some(([id, t]) => id !== uid && t.overloaded);
  // Winning on the fewest cards with others still in is not a last stand either.
  const lastActive = game.players.every((p) => p.id === uid || p.status === 'out');
  return {
    comeback: won && mine.peakHand >= Math.max(COMEBACK_HAND, game.config.startingHandSize + COMEBACK_GROWTH),
    ironSkin: won && mine.peakDraw >= IRON_SKIN_DRAW,
    lastStanding: won && handLeft !== 0 && lastActive && beatSomeone,
    overloaded: mine.overloaded,
    biggestPlay: mine.peakPlay, blocks: mine.blocks, kinds: mine.kinds,
  };
}

// ---- One account ---------------------------------------------------------------------------------

/** Totals over an account's counted games, next to its games / wins in player_stats. */
export interface PlayerProgress {
  /** Wins in a row right now; an unlock is saved, so the best streak is not kept. */
  streak: number; blocks: number; biggestPlay: number; kinds: CardKind[];
  comebacks: number; ironSkins: number; lastStands: number; overloads: number;
}
export const EMPTY_PROGRESS: PlayerProgress = {
  streak: 0, blocks: 0, biggestPlay: 0, kinds: [], comebacks: 0, ironSkins: 0, lastStands: 0, overloads: 0,
};

export function addGame(p: PlayerProgress, won: boolean, f: GameFacts): PlayerProgress {
  return {
    streak: won ? p.streak + 1 : 0,
    blocks: p.blocks + f.blocks,
    biggestPlay: Math.max(p.biggestPlay, f.biggestPlay),
    kinds: [...new Set([...p.kinds, ...f.kinds])],
    comebacks: p.comebacks + Number(f.comeback),
    ironSkins: p.ironSkins + Number(f.ironSkin),
    lastStands: p.lastStands + Number(f.lastStanding),
    overloads: p.overloads + Number(f.overloaded),
  };
}

/** Achievements a move can complete before the game ends; the others need its result. */
export const LIVE_ACHIEVEMENTS: ReadonlySet<AchievementId> = new Set(['bigPlay', 'shieldMaster', 'overload', 'collector']);

/** Changes when a player's facts may complete another live achievement, so the room asks only then. */
export function liveSignature(f: GameFacts): string {
  return [f.biggestPlay, f.blocks, f.kinds.length, f.overloaded].join('/');
}

export interface PlayerTotals extends PlayerProgress { games: number; wins: number }
interface Rule { goal: number; value: (t: PlayerTotals) => number }

const RULES: Record<AchievementId, Rule> = {
  firstGame: { goal: 1, value: (t) => t.games },
  regular: { goal: 25, value: (t) => t.games },
  veteran: { goal: 100, value: (t) => t.games },
  firstWin: { goal: 1, value: (t) => t.wins },
  ace: { goal: 10, value: (t) => t.wins },
  legend: { goal: 50, value: (t) => t.wins },
  streak: { goal: 3, value: (t) => t.streak },
  lastStanding: { goal: 1, value: (t) => t.lastStands },
  comeback: { goal: 1, value: (t) => t.comebacks },
  ironSkin: { goal: 1, value: (t) => t.ironSkins },
  bigPlay: { goal: 4, value: (t) => t.biggestPlay },
  shieldMaster: { goal: 25, value: (t) => t.blocks },
  overload: { goal: 1, value: (t) => t.overloads },
  collector: { goal: ALL_SPECIAL_KINDS.length, value: (t) => t.kinds.length },
};

/** Every achievement's progress, in display order. */
export function achievementProgress(totals: PlayerTotals): Array<Omit<AchievementStatus, 'unlockedAt'>> {
  return ACHIEVEMENT_IDS.map((id) => ({ id, goal: RULES[id].goal, value: Math.min(RULES[id].value(totals), RULES[id].goal) }));
}
