import { buildDeck, type Card, type CardColor } from './cards';
import { colorsOf, type RuleConfig } from './config';
import { createRng, shuffle } from './rng';

export type GamePhase = 'playing' | 'duel' | 'bombResponse' | 'targetResponse' | 'gameOver';

export interface PlayerSeed { id: string; name: string; isBot: boolean }
export interface PlayerState {
  id: string; name: string; isBot: boolean; connected: boolean;
  status: 'active' | 'out';
  hand: Card[];
  /** Overloaded (RD20): out for the rest of this game, unlike a player who left. */
  knockedOut?: true;
  /** Overloading deals a new hand instead of knocking out (RD26): until the first card played, and once. Absent on older games. */
  secondChance?: boolean;
}
export interface PendingDraw { total: number; topValue: number; source: 'colorDraw' | 'blackDraw' }
/** A draw-until-color threat awaiting the next player's response (bounce or accept). */
export interface PendingUntil { color: CardColor }
export interface DuelState { challengerId: string; opponentId: string; activeId: string }
/** A targeted card waiting for its target to block it with a shield / counter, or accept it (RD25). */
export interface TargetResponse { kind: 'swap'; actorId: string; targetId: string }
export interface BombResponse { bomberId: string; pending: string[]; bomberDraw: number; endColor: CardColor }

/** Log text of each way to win; the Worker and the client tell them apart by it. */
export const WIN_TEXT = {
  emptied: 'wins!',
  lastStanding: 'is the last player standing!',
  deckOut: 'wins with the fewest cards!',
  timeUp: 'wins on time with the fewest cards!',
} as const;

/** One entry in the game history. `text` is a verb phrase WITHOUT the actor name (the UI prefixes it). */
export interface LogEntry {
  seq: number;            // unique monotonic id -> React key / ordering
  actorId: string;
  actorName: string;
  kind: 'play' | 'draw' | 'shield' | 'counter' | 'skip' | 'eliminate' | 'win' | 'system';
  text: string;
  cards?: Card[];         // cards played (kind 'play'), or drawn by a penalty draw (public by design)
  drawCount?: number;     // cards drawn (kind 'draw')
  stackId?: number;       // present -> part of a draw-stack chain (grouped in the UI)
  targetId?: string;      // the seat a targeted effect (swap / steal / gift / eye) was aimed at
  detail?: boolean;       // an indented consequence sub-line (no actor name / glyphs in the UI)
  chosenColor?: CardColor; // a color the play set/chose -> UI shows a color chip
}

export interface GameState {
  phase: GamePhase;
  config: RuleConfig;
  players: PlayerState[];
  drawPile: Card[];
  discardPile: Card[];
  currentColor: CardColor;
  colorLocked: boolean;
  turnIndex: number;
  direction: 1 | -1;
  pending: PendingDraw | null;
  pendingUntil: PendingUntil | null;   // a draw-until-color threat the player on turn must answer
  duel: DuelState | null;
  bombResponse: BombResponse | null;
  /** Non-null only in phase 'targetResponse' (absent on games stored before the rule). */
  targetResponse?: TargetResponse | null;
  goAgain: boolean;
  drawnPlayable: { playerId: string; cardId: string } | null; // a card just drawn that may be played, or kept by drawing again
  winnerId: string | null;
  /** Turns in a row passed with nothing left to draw (absent on games stored before the rule = 0). */
  emptyPasses?: number;
  seed: string;
  log: LogEntry[];
  chainId: number;        // bumped each time a draw stack opens; ties chain entries together
  eventSeq: number;       // next LogEntry.seq to assign
}

export function createGame(seeds: PlayerSeed[], config: RuleConfig, seed: string): GameState {
  const rng = createRng(seed);
  const deck = shuffle(buildDeck(config.deck, colorsOf(config)), rng);
  if (seeds.length * config.startingHandSize + 1 > deck.length)
    throw new Error(`Cannot deal ${config.startingHandSize} to ${seeds.length} players from a ${deck.length}-card deck`);

  const players: PlayerState[] = seeds.map(s => ({
    id: s.id, name: s.name, isBot: s.isBot, connected: true, status: 'active', hand: [], secondChance: true,
  }));
  let idx = 0;
  for (let r = 0; r < config.startingHandSize; r++)
    for (const p of players) p.hand.push(deck[idx++]);

  // Start on a random colored (non-black) card. A black opener would leave the active color
  // undefined, so it is skipped; an opening special card's effect (if any) is not applied.
  let firstIdx = idx;
  while (firstIdx < deck.length && deck[firstIdx].color === 'black') firstIdx++;
  if (firstIdx >= deck.length) throw new Error('No colored card available to start the discard pile');
  const first = deck[firstIdx];
  const drawPile = deck.slice(idx).filter(c => c.id !== first.id);

  return {
    phase: 'playing', config, players,
    drawPile, discardPile: [first], currentColor: first.color, colorLocked: false,
    turnIndex: 0, direction: 1, pending: null, pendingUntil: null, duel: null, bombResponse: null, goAgain: false,
    drawnPlayable: null, winnerId: null, seed, log: [], chainId: 0, eventSeq: 0,
  };
}

export const topCard = (s: GameState): Card => s.discardPile[s.discardPile.length - 1];

/** The card a recycle on top of `discardPile` would copy: the nearest non-recycle card below the
 *  top, seeing through any stacked recycles. Returns null if there is no real card to copy. */
export function recycleTarget(discardPile: Card[]): { card: Card; index: number } | null {
  let j = discardPile.length - 1;                            // the card the recycle is played onto
  while (j >= 0 && discardPile[j].kind === 'recycle') j--;   // skip stacked recycles
  return j >= 0 ? { card: discardPile[j], index: j } : null;
}
export const currentPlayer = (s: GameState): PlayerState => s.players[s.turnIndex];
/** Cards that can still be drawn: the draw pile plus what a reshuffle returns (all discards but the top). */
export const cardsLeft = (s: GameState): number => s.drawPile.length + Math.max(0, s.discardPile.length - 1);
export const activePlayers = (s: GameState): PlayerState[] => s.players.filter(p => p.status === 'active');

/** The id of the player who must act now, accounting for the duel / bomb sub-phases:
 *  the bomb-response queue head, else the target of a swap, else the duel's active duelist, else the seat at turnIndex.
 *  Returns undefined only for a malformed state (e.g. an empty bomb queue or bad turnIndex). */
export function activeId(s: GameState): string | undefined {
  return s.phase === 'bombResponse' && s.bombResponse ? s.bombResponse.pending[0]
    : s.phase === 'targetResponse' && s.targetResponse ? s.targetResponse.targetId
    : s.phase === 'duel' && s.duel ? s.duel.activeId
    : s.players[s.turnIndex]?.id;
}

/** Index of the player `steps` active seats from `from`, in s.direction, skipping 'out' players. */
export function nextActiveIndex(s: GameState, from: number, steps: number): number {
  const n = s.players.length;
  let i = from, moved = 0;
  while (moved < steps) {
    i = ((i + s.direction) % n + n) % n;
    if (s.players[i].status === 'active') moved++;
    if (activePlayers(s).length === 0) break; // safety
  }
  return i;
}
