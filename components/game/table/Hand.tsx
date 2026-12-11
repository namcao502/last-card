import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { classifySet, type Card } from '@last-card/engine';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/context';
import { GameCard } from '../GameCard';
import { comboMates, comboStarters, setLegality, type ComboContext } from './combo';
import { handStep } from './layout';
import { arcPose } from './hand-arc';

const HAND_SPRING = { type: 'spring', stiffness: 500, damping: 35 } as const;
const SIDE_GAP = 24;       // felt width the hand never uses
const TIGHT_STEP = 46;     // below this overlap the per-card "+" would collide: use one "+ Play several" instead
const ARC_OVERHANG = 0.75; // x cardW: both sides' tilt overhang
const SM_QUERY = '(min-width: 640px)';

interface HandProps {
  /** Display order, pending plays already hidden. */
  cards: Card[];
  /** My turn (not paused/out): unplayable cards are greyed. */
  myTurn: boolean;
  /** My actionable turn: taps play cards and combo mode is available. */
  active: boolean;
  /** A play is in flight: ignore taps. */
  locked: boolean;
  playable: (c: Card) => boolean;
  /** Table state the combo hints and the play button are checked against. */
  comboCtx: ComboContext;
  combo: string[] | null;
  onComboChange: (ids: string[] | null) => void;
  onPlay: (ids: string[]) => void;
  /** Tap on a card that cannot be played now (the caller shows the toast). */
  onBlocked: () => void;
  dragId: string | null;
  onDragChange: (id: string | null) => void;
  onInspect: (c: Card) => void;
  /** Contextual buttons (accept / draw / keep) shown in the bar when not in combo mode. */
  actions: ReactNode;
}

const barButton = 'min-h-11 whitespace-nowrap rounded-full border-[3px] px-4 py-1.5 font-serif font-black shadow-[var(--paper-lift)] focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lc-ivory/70 sm:px-5';
const frameButton = `${barButton} border-lc-ivory bg-[var(--frame2)] text-lc-ink disabled:cursor-not-allowed disabled:opacity-55`;
const cancelButton = `${barButton} border-lc-ink bg-lc-ivory text-lc-ink`;

/** Fits the hand to the felt: measured card width and usable width, as inputs for handStep. */
function useHandSize(rootRef: React.RefObject<HTMLDivElement | null>, hasCards: boolean) {
  const [size, setSize] = useState(() => ({
    avail: Math.min(window.innerWidth, 840) - SIDE_GAP,
    cardW: window.matchMedia(SM_QUERY).matches ? 96 : 74,
  }));
  useLayoutEffect(() => {
    const root = rootRef.current;
    const felt = root?.closest<HTMLElement>('[data-testid="felt"]');
    if (!root || !felt) return;
    const measure = () => {
      const first = root.querySelector<HTMLElement>('[data-testid="hand-card"]');
      const avail = Math.min(felt.offsetWidth, window.innerWidth) - SIDE_GAP;
      setSize((prev) => {
        const cardW = first ? first.offsetWidth : prev.cardW;
        return prev.avail === avail && prev.cardW === cardW ? prev : { avail, cardW };
      });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(felt);
    return () => ro.disconnect();
  }, [rootRef, hasCards]);
  return size;
}

export function Hand(props: HandProps) {
  const { cards, myTurn, active, locked, playable, comboCtx, combo, onComboChange, onPlay, onBlocked, dragId, onDragChange, onInspect, actions } = props;
  const t = useT();
  const rootRef = useRef<HTMLDivElement>(null);
  const faceEls = useRef(new Map<string, HTMLElement>());
  const { avail, cardW } = useHandSize(rootRef, cards.length !== 0);

  // Tilted edge cards overhang by about 0.25 * card height; keep that inside the felt.
  const step = handStep(cards.length, cardW, avail - Math.round(cardW * ARC_OVERHANG));
  const tight = cards.length > 1 && step < TIGHT_STEP;
  const starters = active ? comboStarters(cards, playable, comboCtx) : [];

  // Leaving my turn drops combo mode.
  useEffect(() => { if (!active && combo !== null) onComboChange(null); }, [active, combo, onComboChange]);

  const picked = combo ?? [];
  const pool = new Set<string>(combo === null ? [] : picked.length === 0
    ? starters
    : picked.flatMap((id) => {
      const card = cards.find((c) => c.id === id);
      return card ? comboMates(cards, card, comboCtx) : [];
    }));

  const shake = (id: string) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    faceEls.current.get(id)?.animate(
      [{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], 220,
    );
  };

  const onCardClick = (c: Card) => {
    if (locked || !active) return;
    if (combo !== null) {
      if (picked.includes(c.id)) onComboChange(picked.filter((id) => id !== c.id));
      else if (pool.has(c.id)) onComboChange([...picked, c.id]);
      else shake(c.id);
      return;
    }
    if (playable(c)) { onPlay([c.id]); return; }
    shake(c.id);
    onBlocked();
  };

  return (
    <div ref={rootRef} className="flex flex-col items-center gap-2">
      <HandBar
        cards={cards}
        comboCtx={comboCtx}
        combo={combo}
        showMulti={combo === null && tight && starters.length !== 0}
        actions={combo === null ? actions : null}
        onComboChange={onComboChange}
        onPlay={onPlay}
      />
      <div data-testid="hand" className="flex w-full justify-center pt-[46px] sm:pt-[50px]">
        <div className="flex w-max shrink-0 flex-nowrap">
          {cards.length === 0 && <span className="text-sm text-muted-foreground">{t.game.noCards}</span>}
          <AnimatePresence initial={false}>
            {cards.map((c, i) => {
              const pose = arcPose(i, cards.length);
              const isPicked = picked.includes(c.id);
              const isMate = combo !== null && !isPicked && pool.has(c.id);
              const canDrag = active && combo === null && playable(c);
              const dim = combo !== null ? !isPicked && !isMate : myTurn && !playable(c);
              return (
                <motion.div
                  key={c.id}
                  layout
                  layoutId={c.id}
                  initial={{ y: -80, opacity: 0 }}
                  animate={{ y: pose.y, rotate: pose.rotate, opacity: 1 }}
                  transition={HAND_SPRING}
                  style={{ marginLeft: i === 0 ? 0 : step - cardW, transformOrigin: '50% 100%' }}
                  className="relative has-[:focus-visible]:z-30"
                >
                  {combo === null && !tight && active && starters.includes(c.id) && (
                    <button
                      type="button"
                      aria-label={t.game.playWithOthers}
                      onClick={() => onComboChange([c.id])}
                      className="absolute left-2 top-[-46px] z-10 grid h-10 w-10 place-items-center rounded-full border-[3px] border-lc-ivory bg-[var(--frame2)] font-serif text-[26px] font-black leading-none text-lc-ink shadow-[var(--paper-lift)] sm:top-[-50px] sm:h-11 sm:w-11 sm:text-[28px]"
                    >
                      <span aria-hidden>+</span>
                    </button>
                  )}
                  <div data-testid="hand-card">
                    {/* Plain div keeps the HTML5 drag-and-drop; Motion's own drag stays off. */}
                    <div
                      ref={(el) => { if (el) faceEls.current.set(c.id, el); else faceEls.current.delete(c.id); }}
                      draggable={canDrag}
                      onDragStart={(e) => { e.dataTransfer.setData('text/plain', c.id); e.dataTransfer.effectAllowed = 'move'; onDragChange(c.id); }}
                      onDragEnd={() => onDragChange(null)}
                      className={cn(
                        'rounded-2xl transition-[transform,box-shadow] duration-150',
                        dragId === c.id && 'opacity-40',
                        canDrag && 'cursor-grab active:cursor-grabbing',
                        // GameCard's own selected lift is -16px; this makes the picked card -26px in total.
                        isPicked && '-translate-y-2.5',
                        isMate && 'shadow-[0_0_0_3px_var(--color-lc-ivory),0_0_20px_var(--frame2)]',
                        combo !== null && dim && 'relative after:pointer-events-none after:absolute after:inset-0 after:rounded-2xl after:bg-lc-ivory/60',
                      )}
                    >
                      <GameCard
                        card={c}
                        selected={isPicked}
                        dimmed={dim}
                        onClick={() => onCardClick(c)}
                        onInspect={() => onInspect(c)}
                      />
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

interface HandBarProps {
  cards: Card[];
  comboCtx: ComboContext;
  combo: string[] | null;
  showMulti: boolean;
  actions: ReactNode;
  onComboChange: (ids: string[] | null) => void;
  onPlay: (ids: string[]) => void;
}

/** Row above the hand: combo controls in combo mode, otherwise the contextual actions. */
function HandBar({ cards, comboCtx, combo, showMulti, actions, onComboChange, onPlay }: HandBarProps) {
  const t = useT();
  if (combo === null) {
    if (!showMulti && !actions) return null;
    return (
      <div className="flex flex-wrap items-center justify-center gap-2">
        {actions}
        {showMulti && <button type="button" className={`${frameButton} text-[17px]`} onClick={() => onComboChange([])}>{t.game.playSeveral}</button>}
      </div>
    );
  }

  const chosen = combo.map((id) => cards.find((c) => c.id === id)).filter((c): c is Card => !!c);
  const res = chosen.length > 1 ? classifySet(chosen) : null;
  const sameColorPair = chosen.length === 2 && chosen.every((c) => c.kind === 'number' && c.color === chosen[0].color);
  let label: string;
  let ok = true;
  if (chosen.length === 0) { label = t.game.chooseCards; ok = false; }
  else if (res === null) label = t.game.playCount(1);
  else if (res.ok) {
    const c = res.combo;
    label = c.kind === 'pair' ? t.game.playPair
      : c.kind === 'run' ? t.game.playRun(c.cards[0].value ?? 0, c.cards[c.cards.length - 1].value ?? 0)
      : c.kind === 'pairsRun' ? t.game.playPairs
      : c.kind === 'x2' ? t.game.playX2
      : t.game.playCount(chosen.length);
  } else { label = sameColorPair ? t.game.pickMoreForRun : t.game.invalidSet; ok = false; }
  if (res !== null && res.ok) {
    const legal = setLegality(chosen, comboCtx);
    if (!legal.ok) { label = t.game.comboProblem[legal.reason]; ok = false; }
  }
  const aria = chosen.length === 0 ? undefined
    : label.startsWith(t.game.playCount(chosen.length)) ? label : `${t.game.playCount(chosen.length)}: ${label}`;

  return (
    <div className="flex flex-wrap items-center justify-center gap-2">
      <button type="button" disabled={!ok} aria-label={aria} className={`${frameButton} text-base sm:text-[17px]`} onClick={() => onPlay(combo)}>
        {label}
      </button>
      <button type="button" className={cancelButton} onClick={() => onComboChange(null)}>{t.common.cancel}</button>
    </div>
  );
}
