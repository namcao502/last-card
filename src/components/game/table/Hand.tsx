import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { classifySet, type Card } from '@last-card/engine';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/context';
import { GameCard } from '../GameCard';
import { comboMates, setLegality, type ComboContext } from './logic/combo';
import { nextSelection } from './logic/hand-select';
import { handRows } from './logic/layout';
import { arcPose } from './logic/hand-arc';
import { cancelButton, frameButton } from './buttons';
import { useTableShape } from './Stage';

const HAND_SPRING = { type: 'spring', stiffness: 500, damping: 35 } as const;
const SIDE_GAP = 24;       // felt width the hand never uses
const TABLE_SHARE = 0.9;   // share of the table's width the hand may span
const ARC_OVERHANG = 0.3; // x cardW: both sides' tilt overhang (the fan is nearly flat)
const SM_QUERY = '(min-width: 640px)';
const ROW_PEEK = 0.36;     // x card height: what a row shows above the row in front of it (its corner marks)
/** A long hand wraps into rows; a tall phone has room for three, everything else for two. */
const MAX_ROWS = 2;
const MAX_ROWS_TALL_PHONE = 3;
const TALL_PX = 700;
const CARD_RATIO = 1.4;    // height / width of a hand card

interface HandProps {
  /** Display order, pending plays already hidden. */
  cards: Card[];
  /** My turn (not paused/out): unplayable cards are greyed. */
  myTurn: boolean;
  /** My actionable turn: taps play cards and a selection is available. */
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


/** Fits the hand to the felt: measured card width and usable width, as inputs for handStep. */
function useHandSize(rootRef: React.RefObject<HTMLDivElement | null>, hasCards: boolean) {
  const [size, setSize] = useState(() => ({
    avail: Math.min(window.innerWidth, 840) - SIDE_GAP,
    cardW: window.matchMedia(SM_QUERY).matches ? 110 : 84,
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
  const size = useHandSize(rootRef, cards.length !== 0);
  const shape = useTableShape();
  const cardW = size.cardW;
  // Keep the hand on the round felt: no wider than the table, less the side gap.
  const avail = shape ? Math.min(size.avail, Math.round(2 * shape.e.rx * TABLE_SHARE) - SIDE_GAP) : size.avail;

  // Tilted edge cards overhang by about 0.25 * card height; keep that inside the felt.
  const maxRows = shape?.compact && window.innerHeight >= TALL_PX ? MAX_ROWS_TALL_PHONE : MAX_ROWS;
  const { rows, perRow, step } = handRows(cards.length, cardW, avail - Math.round(cardW * ARC_OVERHANG), maxRows);
  const cardH = Math.ceil(cardW * CARD_RATIO);
  const rowTop = Math.round(cardH * ROW_PEEK);
  const rowWidth = (n: number) => cardW + step * (n - 1);

  // Leaving my turn drops combo mode.
  useEffect(() => { if (!active && combo !== null) onComboChange(null); }, [active, combo, onComboChange]);

  const picked = combo ?? [];
  const pool = new Set<string>(picked.flatMap((id) => {
    const card = cards.find((c) => c.id === id);
    return card ? comboMates(cards, card, comboCtx) : [];
  }));

  // Escape or a tap outside the hand (the bar's own buttons count as inside) cancels the selection.
  useEffect(() => {
    if (combo === null) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onComboChange(null); };
    const onDown = (e: PointerEvent) => {
      if (e.target instanceof Node && !rootRef.current?.contains(e.target)) onComboChange(null);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    return () => { window.removeEventListener('keydown', onKey); window.removeEventListener('pointerdown', onDown); };
  }, [combo, onComboChange]);

  const shake = (id: string) => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    faceEls.current.get(id)?.animate(
      [{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], 220,
    );
  };

  const onCardClick = (c: Card) => {
    if (locked || !active) return;
    const step = nextSelection(combo, c, cards, comboCtx, playable);
    if (step.shake) {
      shake(c.id);
      if (combo === null) onBlocked();
      return;
    }
    if (step.playNow !== null) { onPlay(step.playNow); return; }
    onComboChange(step.selection);
  };

  return (
    <div ref={rootRef} className="flex flex-col items-center gap-2">
      <HandBar
        cards={cards}
        comboCtx={comboCtx}
        combo={combo}
        actions={combo === null ? actions : null}
        onComboChange={onComboChange}
        onPlay={onPlay}
      />
      <div data-testid="hand" className="flex w-full justify-center pt-3">
        {/* Cards are placed by hand (not by flex), so one still leaving the hand never pushes the others around. */}
        <div className="relative shrink-0" style={cards.length === 0 ? undefined : { width: rowWidth(perRow), height: cardH + rowTop * (rows - 1) }}>
          {cards.length === 0 && <span className="text-sm text-muted-foreground">{t.game.noCards}</span>}
          <AnimatePresence initial={false}>
            {cards.map((c, i) => {
              const row = Math.floor(i / perRow);
              const col = i % perRow;
              const inRow = Math.min(perRow, cards.length - row * perRow);
              const pose = arcPose(col, inRow);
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
                  style={{ left: (rowWidth(perRow) - rowWidth(inRow)) / 2 + col * step, top: row * rowTop, transformOrigin: '50% 100%' }}
                  className="absolute has-[:focus-visible]:z-30"
                >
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
                      )}
                    >
                      <GameCard
                        card={c}
                        large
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
  actions: ReactNode;
  onComboChange: (ids: string[] | null) => void;
  onPlay: (ids: string[]) => void;
}

/** Row above the hand: combo controls in combo mode, otherwise the contextual actions.
 *  z-30 keeps it over the tray, which it can reach on short screens. */
function HandBar({ cards, comboCtx, combo, actions, onComboChange, onPlay }: HandBarProps) {
  const t = useT();
  if (combo === null) {
    if (!actions) return null;
    return (
      <div className="relative z-30 flex flex-wrap items-center justify-center gap-2">
        {actions}
      </div>
    );
  }

  const chosen = combo.map((id) => cards.find((c) => c.id === id)).filter((c): c is Card => !!c);
  const res = chosen.length > 1 ? classifySet(chosen) : null;
  const sameColorPair = chosen.length === 2 && chosen.every((c) => c.kind === 'number' && c.color === chosen[0].color);
  let label: string;
  let ok = true;
  if (res === null) label = t.game.playCount(1);
  else if (res.ok) {
    const c = res.combo;
    label = c.kind === 'pair' ? t.game.playPair
      : c.kind === 'run' ? t.game.playRun(c.cards[0].value ?? 0, c.cards[c.cards.length - 1].value ?? 0)
      : c.kind === 'pairsRun' ? t.game.playPairs
      : c.kind === 'x2' ? t.game.playX2
      : c.kind === 'divPair' ? t.game.playDivPair
      : t.game.playCount(chosen.length);
  } else { label = sameColorPair ? t.game.pickMoreForRun : t.game.invalidSet; ok = false; }
  if (res !== null && res.ok) {
    const legal = setLegality(chosen, comboCtx);
    if (!legal.ok) { label = t.game.comboProblem[legal.reason]; ok = false; }
  }
  const aria = label.startsWith(t.game.playCount(chosen.length)) ? label : `${t.game.playCount(chosen.length)}: ${label}`;

  return (
    <div className="relative z-30 flex flex-wrap items-center justify-center gap-2">
      <button type="button" disabled={!ok} aria-label={aria} className={`${frameButton} text-base sm:text-[17px]`} onClick={() => onPlay(combo)}>
        {label}
      </button>
      <button type="button" className={cancelButton} onClick={() => onComboChange(null)}>{t.common.cancel}</button>
    </div>
  );
}
