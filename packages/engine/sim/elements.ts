// Bot-vs-bot comparison of the four-colour game with the five-element variants. Run: npm run sim:elements [games]
import {
  activeId, applyMove, botChooseMove, createGame, getPlayableCards, isBlack, isMoveLegal, mergeConfig,
  type GameState, type RuleConfig,
} from '../src/index';

const GAMES = Number(process.argv[2] ?? 2000);
const PLAYERS = [2, 4, 6];
const MAX_MOVES = 5000;

const VARIANTS: Array<[string, RuleConfig]> = [
  ['4 colours', mergeConfig({})],
  ['5 colours', mergeConfig({ elements: { generate: false, overcome: false } })],
  ['5 + generate', mergeConfig({ elements: { generate: true, overcome: false } })],
  ['5 + overcome', mergeConfig({ elements: { generate: false, overcome: true } })],
  ['5 + both', mergeConfig({ elements: { generate: true, overcome: true } })],
];

interface Tally { moves: number[]; turns: number; stuck: number; colouredOptions: number; drawn: number; overcomes: number; knockedOut: number; firstSeatWins: number; unfinished: number }

/** A turn that starts free: no stack, threat, chain or just-drawn card limits what may be played. */
const isFreeTurn = (s: GameState): boolean =>
  s.phase === 'playing' && !s.pending && !s.pendingUntil && !s.goAgain && !s.drawnPlayable;

function playGame(config: RuleConfig, players: number, seed: string, t: Tally): void {
  const seeds = Array.from({ length: players }, (_, i) => ({ id: `p${i}`, name: `p${i}`, isBot: true }));
  let s = createGame(seeds, config, seed);
  let moves = 0;
  while (s.phase !== 'gameOver' && moves < MAX_MOVES) {
    const id = activeId(s)!;
    if (isFreeTurn(s)) {
      const playable = getPlayableCards(s, id);
      t.turns += 1;
      t.stuck += playable.length === 0 ? 1 : 0;
      t.colouredOptions += playable.filter((c) => !isBlack(c)).length;
    }
    const move = botChooseMove(s, id);
    const legal = isMoveLegal(s, move);
    if (!legal.ok) throw new Error(`Illegal bot move in ${seed}: ${legal.reason}`);
    const next = applyMove(s, move);
    for (const e of next.log.filter((x) => x.seq >= s.eventSeq)) {
      t.drawn += e.drawCount ?? 0;
      t.overcomes += e.detail && / overcomes /.test(e.text) ? 1 : 0;
      t.knockedOut += e.kind === 'eliminate' ? 1 : 0;
    }
    s = next;
    moves += 1;
  }
  t.moves.push(moves);
  t.unfinished += s.phase === 'gameOver' ? 0 : 1;
  t.firstSeatWins += s.winnerId === 'p0' ? 1 : 0;
}

for (const players of PLAYERS) {
  console.log(`\n${players} players, ${GAMES} games each`);
  console.table(Object.fromEntries(VARIANTS.map(([name, config]) => {
    const t: Tally = { moves: [], turns: 0, stuck: 0, colouredOptions: 0, drawn: 0, overcomes: 0, knockedOut: 0, firstSeatWins: 0, unfinished: 0 };
    for (let g = 0; g < GAMES; g++) playGame(config, players, `sim-${g}`, t);
    const sorted = [...t.moves].sort((a, b) => a - b);
    const mean = sorted.reduce((a, b) => a + b, 0) / GAMES;
    const sd = Math.sqrt(sorted.reduce((a, b) => a + (b - mean) ** 2, 0) / GAMES);
    const round = (n: number): number => Math.round(n * 100) / 100;
    return [name, {
      meanMoves: round(mean), '+-95%': round((1.96 * sd) / Math.sqrt(GAMES)),
      median: sorted[Math.floor(GAMES / 2)], p90: sorted[Math.floor(GAMES * 0.9)],
      'stuck%': round((100 * t.stuck) / t.turns), colouredOptions: round(t.colouredOptions / t.turns),
      cardsDrawn: round(t.drawn / GAMES), overcomes: round(t.overcomes / GAMES), knockedOut: round(t.knockedOut / GAMES),
      'firstSeat%': round((100 * t.firstSeatWins) / GAMES), unfinished: t.unfinished,
    }];
  })));
}
