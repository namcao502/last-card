import type { ReactNode } from 'react';
import type { Card, CardKind } from '@last-card/engine';
import { CARD_COLORS, COLORS } from '@/lib/constants';

/**
 * Centre picture of an action card, drawn for this game: small cards acting out what the card does. Black cards use the
 * deck's colours (and the player's own card back for cards to draw); coloured cards stay in one ink so their own colour is never in doubt. Small cards, corners and hints
 * keep the simple icons (icons.tsx), which read better at 16-22px.
 */

const DECK = [COLORS.red, COLORS.yellow, COLORS.green, COLORS.blue];

/** The two inks of a picture: `fill` for card n of a group, `line` for the outlines that separate shapes. */
interface Inks { fill: (n: number) => string; line: string; panel: string; accent: string; back: string }

function inksOf(card: Card): Inks {
  const panel = CARD_COLORS[card.color];
  return card.color === 'black'
    ? { fill: (n) => DECK[n % DECK.length], line: COLORS.ivory, panel, accent: COLORS.yellow, back: 'var(--card-back, var(--frame, #c9474f))' }
    : { fill: () => 'currentColor', line: panel, panel, accent: 'currentColor', back: 'currentColor' };
}

interface MiniProps { x: number; y: number; w?: number; h?: number; turn?: number; fill: string; line: string; children?: ReactNode }

/** One small card centred on (x, y). */
function Mini({ x, y, w = 20, h = 29, turn = 0, fill, line, children }: MiniProps) {
  return (
    <g transform={`translate(${x} ${y}) rotate(${turn})`}>
      <rect x={-w / 2} y={-h / 2} width={w} height={h} rx={3.5} fill={fill} stroke={line} strokeWidth={2} />
      {children}
    </g>
  );
}

/** The face-down cards a player must draw, fanned out in their own card back: the pile grows with the number. */
function Fan({ count, inks }: { count: number; inks: Inks }) {
  const spread = Math.min(100, 14 + count * 10);
  const few = count <= 4; // room for bigger cards
  return Array.from({ length: count }, (_, i) => (
    <g key={i} transform={`rotate(${(i / (count - 1) - 0.5) * spread} 32 ${few ? 52 : 47})`}>
      <rect x={few ? 22 : 24} y={few ? 5 : 8} width={few ? 20 : 16} height={few ? 32 : 26} rx={3} fill={inks.back} stroke={inks.line} strokeWidth={2} />
      {i === count - 1 && <rect x={28} y={14} width={8} height={8} rx={2} transform="rotate(45 32 18)" fill={inks.line} />}
    </g>
  ));
}

/** A thick arrow: the shaft follows `d`, the head is a triangle at (x, y) turned `turn` degrees (0 points right). */
function Arrow({ d, x, y, turn, color, edge }: { d: string; x: number; y: number; turn: number; color: string; edge?: string }) {
  const head = <path d="M-3-9L10 0L-3 9z" transform={`translate(${x} ${y}) rotate(${turn})`} />;
  return (
    <g strokeLinejoin="round" strokeLinecap="round">
      {edge && <g fill={edge} stroke={edge}><path d={d} fill="none" strokeWidth={11} /><g strokeWidth={5}>{head}</g></g>}
      <path d={d} fill="none" stroke={color} strokeWidth={6} />
      <g fill={color} stroke={color} strokeWidth={1.5}>{head}</g>
    </g>
  );
}

const SWORD = 'M-3.5 12V-20L0-27L3.5-20V12z';

const ART: Partial<Record<CardKind, (inks: Inks, card: Card) => ReactNode>> = {
  draw: (inks, card) => <Fan count={card.value ?? 2} inks={inks} />,
  mult: (inks) => <Fan count={2} inks={inks} />,
  reverseDraw: (inks, card) => (
    <>
      <Fan count={card.value ?? 4} inks={inks} />
      <Arrow d="M52 40C52 57 28 57 18 48" x={16} y={46} turn={218} color={inks.accent} edge={inks.panel} />
    </>
  ),
  skip: (inks) => (
    <>
      <Mini x={32} y={32} w={23} h={34} fill={inks.fill(0)} line={inks.line} />
      <g fill="none" strokeLinecap="round">
        <path d="M32 6a26 26 0 1 0 0 52a26 26 0 1 0 0-52M13.6 13.600L50.4 50.4" stroke={inks.panel} strokeWidth={12} />
        <path d="M32 6a26 26 0 1 0 0 52a26 26 0 1 0 0-52M13.6 13.600L50.4 50.4" stroke="currentColor" strokeWidth={6.5} />
      </g>
    </>
  ),
  playAgain: (inks) => (
    <>
      <Mini x={32} y={33} w={19} h={27} turn={8} fill={inks.fill(0)} line={inks.line} />
      <g transform="matrix(-1 0 0 1 64 0)"><Arrow d="M47 14A24 24 0 1 0 56 34" x={46} y={13.5} turn={32} color="currentColor" /></g>
    </>
  ),
  minus: (inks) => (
    <>
      <Mini x={18} y={24} turn={-22} fill={inks.fill(0)} line={inks.line} />
      <Mini x={46} y={24} turn={22} fill={inks.fill(0)} line={inks.line} />
      <Mini x={32} y={30} w={24} h={35} fill={inks.fill(0)} line={inks.line}>
        <path d="M-6.5 0H6.5" stroke={inks.panel} strokeWidth={5} strokeLinecap="round" />
      </Mini>
    </>
  ),
  div: (inks) => (
    <>
      <path d="M12 12a4 4 0 0 1 4-4H42L12 38z" transform="translate(-3 -2)" fill={inks.fill(3)} stroke={inks.line} strokeWidth={2} strokeLinejoin="round" />
      <path d="M50 12V52a4 4 0 0 1-4 4H16a4 4 0 0 1-4-4V46L46 12z" transform="translate(5 3)" fill={inks.fill(2)} stroke={inks.line} strokeWidth={2} strokeLinejoin="round" />
      <path d="M6 48L52 2" stroke={inks.accent} strokeWidth={3} strokeLinecap="round" strokeDasharray="5 6" />
    </>
  ),
  duel: (inks) => ([-45, 45] as const).map((turn, i) => (
    <g key={turn} transform={`translate(32 32) rotate(${turn}) scale(1.28)`} strokeLinejoin="round">
      <path d={SWORD} fill="currentColor" stroke={inks.panel} strokeWidth={2.5} />
      <path d="M0-20V10" stroke={inks.panel} strokeWidth={1.2} strokeOpacity={0.45} />
      <path d="M-9 11H9V16H-9zM-2.5 16H2.500V26H-2.500z" fill={inks.fill(i === 0 ? 0 : 3)} stroke="currentColor" strokeWidth={1.8} />
    </g>
  )),
  bomb: (inks) => (
    <>
      <path d="M40 18C42 8 50 8 53 13" fill="none" stroke="currentColor" strokeWidth={3.5} strokeLinecap="round" />
      <path d="M54 5l1.8 5.200L61 12l-5.2 1.800L54 19l-1.8-5.200L47 12l5.2-1.800z" fill={COLORS.yellow} stroke={COLORS.yellow} strokeWidth={1.5} strokeLinejoin="round" />
      <path d="M33 15l11 6-4 7-11-6z" fill="currentColor" />
      <circle cx={27} cy={39} r={20} fill={inks.fill(0)} stroke="currentColor" strokeWidth={2.5} />
      <path d="M14.5 36A13 13 0 0 1 23 26.5" fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" />
    </>
  ),
  recycle: (inks) => [0, 120, 240].map((turn, i) => (
    <g key={turn} transform={`rotate(${turn} 32 35)`}>
      <Arrow d="M19 27L30 9Q32 6 34 9L39 17" x={41} y={20} turn={60} color={inks.fill(i + 1)} />
    </g>
  )),
  eye: (inks) => (
    <>
      <Mini x={20} y={22} turn={-14} w={22} h={32} fill={inks.fill(0)} line={inks.line} />
      <Mini x={44} y={22} turn={14} w={22} h={32} fill={inks.fill(2)} line={inks.line} />
      <path d="M3 41Q32 13 61 41Q32 69 3 41z" fill="currentColor" stroke={inks.panel} strokeWidth={3.5} strokeLinejoin="round" />
      <circle cx={32} cy={41} r={10} fill={inks.fill(3)} />
      <circle cx={32} cy={41} r={4.8} fill={inks.panel} />
      <circle cx={35.5} cy={37.5} r={2.2} fill="currentColor" />
    </>
  ),
  swap: (inks) => (
    <>
      <Mini x={19} y={32} w={21} h={31} turn={-8} fill={inks.fill(0)} line={inks.line} />
      <Mini x={45} y={32} w={21} h={31} turn={8} fill={inks.fill(3)} line={inks.line} />
      <Arrow d="M16 12Q32 1 45 9" x={46} y={9.5} turn={32} color={inks.accent} edge={inks.panel} />
      <Arrow d="M48 52Q32 63 19 55" x={18} y={54.5} turn={212} color={inks.accent} edge={inks.panel} />
    </>
  ),
  steal: (inks) => (
    <>
      <Mini x={33} y={20} w={25} h={36} turn={10} fill={inks.fill(0)} line={inks.line} />
      <g fill="currentColor" stroke={inks.panel} strokeWidth={2.2} strokeLinejoin="round">
        <path d="M14 40c0-4 5-5 6-1l2 7h26c4 0 6 3 5 7l-2 9H24c-3 0-5-2-6-5z" />
        <rect x={20} y={27} width={8} height={24} rx={4} />
        <rect x={28} y={24} width={8} height={27} rx={4} />
        <rect x={36} y={26} width={8} height={25} rx={4} />
        <rect x={44} y={31} width={8} height={20} rx={4} />
      </g>
      <path d="M21.5 47H50.500V58H24z" fill="currentColor" />
    </>
  ),
  gift: (inks) => (
    <>
      <Mini x={32} y={18} w={20} h={29} turn={-10} fill={inks.fill(3)} line={inks.line} />
      <g stroke={inks.line} strokeWidth={2} strokeLinejoin="round">
        <path d="M11 34H53V57a3 3 0 0 1-3 3H14a3 3 0 0 1-3-3z" fill={inks.fill(0)} />
        <rect x={7} y={25} width={50} height={11} rx={2.5} fill={inks.fill(0)} />
      </g>
      <path d="M28 26H36V59H28z" fill={inks.accent} />
      <path d="M32 26C22 26 17 21 20 17S31 18 32 26C33 18 41 13 44 17S42 26 32 26z" fill={inks.accent} stroke={inks.panel} strokeWidth={1.8} strokeLinejoin="round" />
    </>
  ),
  drawUntilColor: (inks) => (
    <>
      {[-40, -20].map((turn) => (
        <g key={turn} transform={`rotate(${turn} 36 58)`}><Mini x={34} y={27} w={24} h={36} fill={inks.panel} line={inks.line} /></g>
      ))}
      <g transform="translate(39 31) rotate(8)">
        <path d="M-15-17a5 5 0 0 1 5-5H0V0H-15z" fill={inks.fill(0)} />
        <path d="M15-17a5 5 0 0 0-5-5H0V0H15z" fill={inks.fill(1)} />
        <path d="M-15 17a5 5 0 0 0 5 5H0V0H-15z" fill={inks.fill(3)} />
        <path d="M15 17a5 5 0 0 1-5 5H0V0H15z" fill={inks.fill(2)} />
        <rect x={-15} y={-22} width={30} height={44} rx={5} fill="none" stroke={inks.line} strokeWidth={2.5} />
      </g>
    </>
  ),
  shield: (inks) => (
    <>
      <path d="M32 4L56 12V31C56 46 45 55 32 61C19 55 8 46 8 31V12z" fill={inks.fill(3)} stroke="currentColor" strokeWidth={3.5} strokeLinejoin="round" />
      <path d="M32 11V53.500C22 48.5 14.5 41.5 14.5 31V16.800z" fill="currentColor" fillOpacity={0.28} />
      <path d="M32 21l3.3 6.9 7.5 1-5.5 5.2 1.4 7.500L32 38l-6.7 3.6 1.4-7.5-5.5-5.2 7.5-1z" fill={inks.accent} />
    </>
  ),
  counter: (inks) => (
    <>
      <path d="M42 6L59 12V26C59 37 51 44 42 48C33 44 25 37 25 26V12z" fill={inks.fill(3)} stroke="currentColor" strokeWidth={3} strokeLinejoin="round" />
      <Arrow d="M42 24C42 45 30 49 16 47" x={14} y={46.5} turn={186} color={inks.fill(0)} edge="currentColor" />
    </>
  ),
  wild: (inks) => (
    <g fill="none" strokeWidth={6.5}>
      {[28, 21.5, 15, 8.5].map((radius, i) => (
        <path key={radius} d={`M${32 - radius} 47A${radius} ${radius} 0 0 1 ${32 + radius} 47`} stroke={inks.fill(i)} />
      ))}
      <g fill="currentColor"><path d="M5 54a6 6 0 0 1 1-11 8 8 0 0 1 14 1 5.5 5.5 0 0 1 0 10zM44 54a5.5 5.5 0 0 1 0-10 8 8 0 0 1 14-1 6 6 0 0 1 1 11z" /></g>
    </g>
  ),
};

export function hasCardArt(card: Card): boolean {
  return card.kind in ART;
}

export function CardArt({ card, className }: { card: Card; className?: string }) {
  const draw = ART[card.kind];
  if (!draw) return null;
  return <svg aria-hidden viewBox="0 0 64 64" overflow="visible" className={className} data-card-art={card.kind}>{draw(inksOf(card), card)}</svg>;
}
