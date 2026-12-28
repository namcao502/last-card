import { useEffect, useRef, type ReactNode } from 'react';
import { Eye } from 'lucide-react';
import { motion, useAnimationControls } from 'motion/react';
import type { Card, CardColor } from '@last-card/engine';
import { cn } from '@/lib/utils';
import { CARD_COLORS, COLORS } from '@/lib/constants';
import { CardIcon, hasCardIcon } from '@/lib/cards/icons';
import { cardInfo } from '@/lib/cards/info';
import { useT } from '@/lib/i18n/context';
import type { Dict } from '@/lib/i18n';
import { PlayerAvatar } from '../PlayerAvatar';
import { TurnClock } from './TurnTimer';
import { hintKey, type Hint } from './logic/hint';

interface HintPillProps {
  hint: Hint;
  /** Ready-made text for the duel / swap hints (they name seats, so the caller builds it). */
  message: string;
  avatar: { id: string; name: string; photoUrl?: string } | null;
  /** Turn deadline while it is my actionable turn, else null. */
  deadline: number | null;
  /** My actionable turn: the avatar gets the turn ring, glow and pulse. */
  myTurn: boolean;
  /** Why I am only looking on: a spectator's seat, or knocked out of this game. null while I play. */
  watching?: 'spectator' | 'out' | null;
  /** People in the audience, counted at the dock's right end. */
  spectators?: readonly string[];
}

/** A colour chip; with no children it is a plain swatch standing for "any card of this colour". */
function Chip({ color, children }: { color: CardColor; children?: ReactNode }) {
  return (
    <span
      className="inline-grid h-6 min-w-6 place-items-center rounded-lg border-2 border-lc-ivory px-1 font-serif text-sm font-black sm:h-[30px] sm:min-w-[30px] sm:text-base"
      style={{ backgroundColor: CARD_COLORS[color], color: color === 'yellow' ? COLORS.ink : COLORS.white }}
    >
      {children}
    </span>
  );
}

/** Value or icon of the top card for its chip. */
function topFace(card: Card, t: Dict): ReactNode {
  if (card.kind === 'number') return card.value;
  if ((card.kind === 'draw' || card.kind === 'reverseDraw') && card.value !== undefined) return `+${card.value}`;
  if (hasCardIcon(card)) return <CardIcon card={card} className="h-4 w-4" />;
  const info = cardInfo(card, t);
  return info.short || info.name;
}

const Small = ({ children }: { children: ReactNode }) => (
  <small className="font-sans text-[10px] font-extrabold tracking-[0.06em] opacity-70 sm:text-[11px]">{children}</small>
);

/** Plain-text equivalent of the pill for screen readers (the visual pieces are aria-hidden). */
export function hintText(hint: Hint, message: string, t: Dict): string {
  const h = t.game.hint;
  switch (hint.kind) {
    case 'match': return `${t.colors[hint.color]} ${h.orBlack}`;
    case 'locked': return `${h.only} ${t.colors[hint.color]}`;
    case 'stack':
      return `${h.stackHit(hint.total)} ${hint.blackOnly ? h.stackBlockBlack : h.stackBlock} +${hint.minValue} ${h.stackOrDraw(hint.total)}`;
    case 'until': return `${h.drawUntil} ${t.colors[hint.color]} ${h.untilDodge}`;
    case 'bomb': return `${h.bomb} ${h.bombOptions}`;
    case 'swap':
    case 'duel': return message;
    case 'pickColor': return t.game.chooseColor;
    case 'waiting': return h.waiting(hint.who.name);
    case 'info': return hint.text;
  }
}

/** Red = something is being done to me; dim = someone else's turn; ink = a one-off message. */
type Tone = 'normal' | 'red' | 'dim' | 'ink';

function toneOf(hint: Hint): Tone {
  switch (hint.kind) {
    case 'stack':
    case 'bomb':
    case 'swap':
    case 'until': return 'red';
    case 'waiting': return 'dim';
    case 'info': return 'ink';
    default: return 'normal';
  }
}

const TONE_CLASS: Record<Tone, string> = {
  normal: 'border-[var(--frame2)] bg-lc-ivory text-lc-ink shadow-[var(--paper-lift)]',
  red: 'border-lc-red bg-[#fde9e6] text-[#8c1f26] shadow-[var(--paper-lift)]',
  dim: 'border-black/15 bg-lc-ivory text-lc-ink opacity-75 shadow-[var(--paper-lift)]',
  ink: 'border-lc-ink bg-lc-ink text-lc-ivory shadow-[var(--paper-lift)]',
};

function HintBody({ hint, message }: { hint: Hint; message: string }) {
  const t = useT();
  const h = t.game.hint;
  switch (hint.kind) {
    case 'match':
      return (
        <>
          <Chip color={hint.top.color}>{topFace(hint.top, t)}</Chip>
          <Small>{h.or}</Small>
          <Chip color={hint.color} />
          <Small>{h.orBlack}</Small>
        </>
      );
    case 'locked':
      return <><Small>{h.only}</Small><Chip color={hint.color} /></>;
    case 'stack':
      return (
        <>
          <span>{h.stackHit(hint.total)}</span>
          <Small>{hint.blackOnly ? h.stackBlockBlack : h.stackBlock}</Small>
          <Chip color="black">+≥{hint.minValue}</Chip>
          <Small>{h.stackOrDraw(hint.total)}</Small>
        </>
      );
    case 'until':
      return <><span>{h.drawUntil}</span><Chip color={hint.color} /><Small>{h.untilDodge}</Small></>;
    case 'bomb':
      return <><span>{h.bomb}</span><Small>·</Small><span>{h.bombOptions}</span></>;
    case 'swap':
    case 'duel':
      return <span className="text-base sm:text-xl">{message}</span>;
    case 'waiting':
      return (
        <>
          <PlayerAvatar id={hint.who.id} name={hint.who.name} photoUrl={hint.who.photoUrl} className="h-[22px] w-[22px] shrink-0 ring-2 ring-[var(--frame2)]" />
          <span className="font-sans text-xs font-semibold sm:text-[13px]">{h.waiting(hint.who.name)}</span>
        </>
      );
    case 'info':
      return <span className="font-sans text-sm font-semibold sm:text-base">{hint.text}</span>;
    case 'pickColor':
      return (
        <>
          <Chip color={hint.top.color}>{topFace(hint.top, t)}</Chip>
          <Small>{h.or}</Small>
          <Chip color="black">?</Chip>
        </>
      );
  }
}

/** How many people are looking on; it sits in the dock, clear of every seat (just above it on phones, where the chat button covers that corner). */
function SpectatorCount({ names }: { names: readonly string[] }) {
  const t = useT();
  const label = `${t.game.spectatorsLabel} ${names.join(', ')}`;
  return (
    <span role="img" aria-label={label} title={label} data-testid="spectator-count" className="absolute -top-10 right-1 flex items-center gap-1 rounded-full bg-[var(--frame2)] px-2 py-1 font-sans text-xs shadow-[var(--paper-lift)] sm:static sm:shadow-none font-extrabold leading-none text-lc-ink sm:text-sm">
      <Eye aria-hidden className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2.5} />{names.length}
    </span>
  );
}

/** What the player must do now, as a rounded pill at the foot of the stage. */
export function HintPill({ hint, message, avatar, deadline, myTurn, watching = null, spectators = [] }: HintPillProps) {
  const t = useT();
  const tone = toneOf(hint);
  const watchTag = watching === null ? '' : watching === 'out' ? t.game.outTag : t.game.watchingTag;
  // Small bounce when the state changes; MotionConfig reducedMotion="user" drops it for those users.
  const bounce = useAnimationControls();
  const key = hintKey(hint);
  const lastKey = useRef(key);
  useEffect(() => {
    if (lastKey.current === key) return;
    lastKey.current = key;
    void bounce.start({ scale: [0.92, 1], transition: { duration: 0.25, ease: 'easeOut' } });
  }, [key, bounce]);
  // Bottom ledge, apart from the hand: my avatar and timer on the left, the status box centred.
  // The right cell mirrors the avatar's width so the status box stays centred on the table.
  return (
    <div
      data-testid="status-dock"
      className="relative mx-auto grid w-full max-w-3xl shrink-0 grid-cols-[auto_1fr_auto] items-center gap-2 rounded-2xl border-[3px] border-[var(--frame2)] bg-lc-ink/85 px-2 py-1 shadow-[var(--paper-lift)] sm:gap-3 sm:px-3 sm:py-1"
    >
      {avatar ? (
        <span
          data-testid="my-avatar"
          data-seat-id={avatar.id}
          data-turn={myTurn ? 'true' : undefined}
          className={cn(
            // -my: the avatar rises out of the slim dock rather than setting its height.
            'relative -my-3 grid h-[50px] w-[50px] shrink-0 place-items-center rounded-full border-4 border-[var(--frame2)] bg-lc-ivory shadow-[0_8px_14px_-6px_rgba(0,0,0,.5)] sm:-my-5 sm:h-16 sm:w-16',
            myTurn && 'my-turn-ring border-lc-ivory shadow-[0_0_0_3px_var(--frame2),0_0_22px_var(--frame2)]',
          )}
        >
          <PlayerAvatar id={avatar.id} name={avatar.name} photoUrl={avatar.photoUrl} className="h-full w-full" />
          {myTurn && <TurnClock deadline={deadline} />}
          {/* Phones: the pill has no room for the turn chip, so it sits on the avatar instead. */}
          {myTurn && (
            <span aria-hidden className="absolute -bottom-2 left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-full bg-lc-ink px-1.5 font-sans text-[9px] font-extrabold uppercase leading-4 tracking-wider text-[var(--frame2)] sm:hidden">
              {t.game.yourTurn}
            </span>
          )}
        </span>
      ) : <span />}
      <motion.div
        data-testid="hint-pill"
        data-tone={tone}
        aria-live="polite"
        animate={bounce}
        className={cn(
          'flex min-w-0 max-w-full items-center justify-self-center gap-1.5 rounded-3xl border-[3px] px-3 py-1 font-serif text-base font-black transition-[opacity,background-color,border-color] sm:gap-2.5 sm:rounded-full sm:px-[18px] sm:py-1.5 sm:text-xl',
          TONE_CLASS[tone],
          // Someone who only watches reads this line all game long: never faded.
          watching !== null && 'opacity-100',
        )}
        style={{ backgroundImage: 'var(--paper-grain)' }}
      >
        <span className="sr-only">{watchTag && `${watchTag}. `}{hintText(hint, message, t)}</span>
        <span aria-hidden className="flex flex-wrap items-center justify-center gap-x-1.5 sm:gap-x-2.5">
          {myTurn && (
            <span className="hidden whitespace-nowrap rounded-full bg-lc-ink px-2 py-0.5 font-sans text-xs font-extrabold uppercase tracking-wider text-[var(--frame2)] sm:inline">
              {t.game.yourTurn}
            </span>
          )}
          {watchTag && (
            <span data-testid="watching-tag" className={cn('whitespace-nowrap rounded-full px-2 py-0.5 font-sans text-[11px] font-extrabold sm:text-xs', watching === 'out' ? 'bg-lc-red text-white' : 'bg-lc-ink text-lc-ivory')}>
              {watchTag}
            </span>
          )}
          <HintBody hint={hint} message={message} />
        </span>
      </motion.div>
      <span className={cn('flex justify-end', avatar && 'w-[50px] sm:w-16')}>
        {spectators.length !== 0 && <SpectatorCount names={spectators} />}
      </span>
    </div>
  );
}
