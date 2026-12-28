import type { CardColor, LogEntry } from '@last-card/engine';
import type { Dict } from '@/lib/i18n';

type Rule = [RegExp, (m: RegExpMatchArray, t: Dict) => string];

const COLORS: ReadonlySet<string> = new Set(['red', 'green', 'blue', 'yellow', 'purple', 'black']);
const color = (name: string, t: Dict): string => (COLORS.has(name) ? t.colors[name as CardColor] : name);

// Mirrors the English phrases the engine writes (moves.ts, effects.ts, turn-helpers.ts); first match wins.
const RULES: readonly Rule[] = [
  [/^played a pair of /, (_m, t) => t.log.playedPair],
  [/^played a run (\d+)-(\d+)$/, (m, t) => t.log.playedRun(m[1], m[2])],
  [/^played (\d+) consecutive pairs$/, (m, t) => t.log.playedPairs(m[1])],
  [/ with x2$/, (_m, t) => t.log.playedX2],
  [/^played /, (_m, t) => t.log.played],
  [/^drew a card$/, (_m, t) => t.log.drewOne],
  [/^kept the drawn card$/, (_m, t) => t.log.keptDrawn],
  [/^drew (\d+) until (\w+)$/, (m, t) => t.log.drewUntil(m[1], color(m[2], t))],
  [/^drew (\d+)$/, (m, t) => t.log.drewN(m[1])],
  [/^took (\d+) from the bomb$/, (m, t) => t.log.bombTook(m[1])],
  [/^took (\d+) back from the bomb$/, (m, t) => t.log.bombBack(m[1])],
  [/^shielded the bomb$/, (_m, t) => t.log.shieldedBomb],
  [/^countered the bomb$/, (_m, t) => t.log.counteredBomb],
  [/^shielded the swap$/, (_m, t) => t.log.shieldedSwap],
  [/^countered the swap$/, (_m, t) => t.log.counteredSwap],
  [/^shielded$/, (_m, t) => t.log.shielded],
  [/^countered$/, (_m, t) => t.log.countered],
  [/^was skipped$/, (_m, t) => t.log.skipped],
  [/^overloaded \((\d+)\) before playing a card: back in with (\d+)$/, (m, t) => t.log.secondChance(m[1], m[2])],
  [/^overloaded \((\d+)\) and is out$/, (m, t) => t.log.overloaded(m[1])],
  [/^wins!$/, (_m, t) => t.log.wins],
  [/^wins with the fewest cards!$/, (_m, t) => t.log.fewestCards],
  [/^wins on time with the fewest cards!$/, (_m, t) => t.log.timeUp],
  [/^won the duel against (.+)$/, (m, t) => t.log.wonDuel(m[1])],
  [/^is the last player standing!$/, (_m, t) => t.log.lastStanding],
  [/^joined the game$/, (_m, t) => t.log.joined],
  [/^left the game$/, (_m, t) => t.log.left],
  [/^rejoined$/, (_m, t) => t.log.rejoined],
  [/^took over (.+)'s seat$/, (m, t) => t.log.tookOver(m[1])],
  [/^(.+) must draw until (\w+)$/, (m, t) => t.log.mustDrawUntil(m[1], color(m[2], t))],
  [/^\/([24]) - drew (\d+)/, (m, t) => t.log.halved(m[1], m[2])],
  [/^challenges (.+) to a \+4 duel$/, (m, t) => t.log.duel(m[1])],
  [/^copied (.+)$/, (m, t) => t.log.copied(m[1])],
  [/^x2 - draw stack is now (\d+)/, (m, t) => t.log.stackX2(m[1])],
  [/^reversed; draw stack is now (\d+)$/, (m, t) => t.log.stackReversed(m[1])],
  [/^draw stack is now (\d+)$/, (m, t) => t.log.stackNow(m[1])],
  [/^dumped (\d+) (\w+) cards?$/, (m, t) => t.log.dumped(m[1], color(m[2], t))],
  [/^gave a card to (.+)$/, (m, t) => t.log.gave(m[1])],
  [/^took a random card from (.+)$/, (m, t) => t.log.stole(m[1])],
  [/^tried to steal from (.+) \(no cards\)$/, (m, t) => t.log.stealEmpty(m[1])],
  [/^peeked at (.+)'s hand$/, (m, t) => t.log.peeked(m[1])],
  [/^wants to swap hands with (.+)$/, (m, t) => t.log.wantsSwap(m[1])],
  [/^swapped hands with (.+)$/, (m, t) => t.log.swapped(m[1])],
  [/^skips (.+)$/, (m, t) => t.log.skips(m[1])],
  [/^opened a \+(\d+) draw stack$/, (m, t) => t.log.openedStack(m[1])],
  [/^reversed direction; \+(\d+) stack on (.+)$/, (m, t) => t.log.reversedOn(m[1], m[2])],
  [/^bomb!/, (_m, t) => t.log.bomb],
  [/^plays again$/, (_m, t) => t.log.playsAgain],
  [/^passed the stack/, (_m, t) => t.log.passedStack],
  [/^bounced the stack/, (_m, t) => t.log.bouncedStack],
];

/** The history line for an entry in the UI language; an unknown phrase is shown as the engine wrote it. */
export function logText(e: LogEntry, t: Dict): string {
  for (const [re, fmt] of RULES) {
    const m = e.text.match(re);
    if (m) return fmt(m, t);
  }
  return e.text;
}
