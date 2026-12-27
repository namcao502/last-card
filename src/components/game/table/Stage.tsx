import { createContext, useContext, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { motion } from 'motion/react';
import { Mascot } from './Mascot';
import { SceneBackdrop } from './SceneBackdrop';
import type { TableTheme } from '@/lib/theme';
import { tableEllipse, type TableEllipse } from './logic/table-shape';

interface StageProps {
  /** Hex of the current colour: tints the felt's inner ring. */
  accent: string;
  cheerKey: number;
  /** Picks the sky decoration (sun and birds, moon and stars, lanterns). */
  theme: TableTheme;
  /** Absolutely positioned pieces (seats, piles) placed in the table box. */
  overlay?: ReactNode;
  children: ReactNode;
}

/** Design size of the table box; pieces inside are laid out in px for this size. */
const BASE_W = 980;
const BASE_H = 760;
/** Widest the box gets on a landscape screen (width / height), so seats spread into the sides. */
const MAX_ASPECT = 1.6;
/** Share of the viewport height the table may fill. */
const FIT_H = 0.97;
const PHONE_MAX_W = 640;
/** Shorter than this (a phone in landscape), the table scales down to fit instead of squeezing its pieces together. */
const MIN_UNSCALED_H = 600;

export interface StageFit { zoom: number; width: number }

/** Scale that grows the table to fill a large screen (or shrinks it on a short one), and its widened design width; null keeps the base layout. */
export function stageFit(vw: number, vh: number): StageFit | null {
  if (vw < PHONE_MAX_W) return null;
  const zoom = Math.min((vh * FIT_H) / BASE_H, vw / BASE_W);
  if (zoom <= 1 && vh >= MIN_UNSCALED_H) return null;
  return { zoom, width: Math.min(vw / zoom, BASE_H * MAX_ASPECT) };
}

/** Fit for the stage's own box (not the window): a docked side panel leaves the table less width. */
function useStageFit(ref: RefObject<HTMLDivElement | null>): StageFit | null {
  const [fit, setFit] = useState<StageFit | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => setFit(stageFit(el.clientWidth, el.clientHeight));
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return fit;
}

/** The round table's ellipse in the table box's own (unscaled) pixels, and whether the phone layout is on. */
export interface TableShape { e: TableEllipse; compact: boolean; /** Height of the table box. */ h: number }

const TableShapeContext = createContext<TableShape | null>(null);

/** The table's shape for seats, arrows and the hand; null until the box has been measured. */
export function useTableShape(): TableShape | null {
  return useContext(TableShapeContext);
}

const WIDE_QUERY = '(min-width: 640px)';

function useMeasuredShape(ref: RefObject<HTMLDivElement | null>): TableShape | null {
  const [shape, setShape] = useState<TableShape | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const compact = !window.matchMedia(WIDE_QUERY).matches;
      setShape({ e: tableEllipse(el.offsetWidth, el.offsetHeight, compact), compact, h: el.offsetHeight });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return shape;
}

/** Absolute px box for an ellipse grown by `grow` around the table's centre. */
function ellipseBox(e: TableEllipse, grow: number): CSSProperties {
  return { left: e.cx - e.rx - grow, top: e.cy - e.ry - grow, width: 2 * (e.rx + grow), height: 2 * (e.ry + grow), borderRadius: '50%' };
}

export function Stage({ accent, cheerKey, theme, overlay, children }: StageProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const fit = useStageFit(stageRef);
  const boxRef = useRef<HTMLDivElement>(null);
  const shape = useMeasuredShape(boxRef);
  return (
    <div
      ref={stageRef}
      className="absolute inset-0 overflow-hidden text-[color:var(--ink)]"
      style={{ background: 'linear-gradient(var(--sky1), var(--sky2))' }}
    >
      <SceneBackdrop theme={theme} />
      {/* Large screens: scale every px-sized piece (cards, seats, text) with the table, and widen the box to
          the screen's aspect so the sides are used too. A Motion `scale` (not CSS zoom) lets the card
          flights (layoutId) correct for it; under zoom they start offset by the zoom factor. */}
      <div className="absolute inset-x-0 bottom-0 flex justify-center">
      <motion.div
        ref={boxRef}
        layoutRoot
        className={fit ? 'relative shrink-0' : 'relative h-[min(92dvh,760px)] w-full max-w-[980px]'}
        style={fit ? { width: fit.width, height: BASE_H, scale: fit.zoom, originX: 0.5, originY: 1 } : undefined}
      >
        {shape && (
          <>
            {/* Rim: a top-lit gloss over the theme colour, tinted toward the active card colour. */}
            <div
              aria-hidden
              className="absolute"
              style={{
                ...ellipseBox(shape.e, shape.e.band),
                background: `linear-gradient(180deg, rgba(255,255,255,.28), rgba(255,255,255,0) 18%, rgba(0,0,0,.12) 60%), var(--paper-grain), color-mix(in oklab, var(--frame), ${accent} 18%)`,
                transition: 'background 400ms',
                boxShadow: 'inset 0 0 0 1.5px rgba(0,0,0,.25), 0 2px 0 rgba(0,0,0,.15), 0 24px 50px -16px rgba(50,30,20,.55)',
              }}
            />
            <div
              aria-hidden
              className="absolute border-2 border-dashed opacity-85 transition-[border-color] duration-[400ms]"
              style={{ ...ellipseBox(shape.e, shape.e.band * 0.55), borderColor: `color-mix(in oklab, var(--frame2), ${accent} 45%)` }}
            />
            <div
              aria-hidden
              className="absolute overflow-hidden"
              style={{
                ...ellipseBox(shape.e, 0),
                background: 'radial-gradient(ellipse at 50% 35%, var(--felt), var(--felt2) 75%)',
                boxShadow: 'inset 0 0 0 1.5px rgba(0,0,0,.35), inset 0 12px 30px rgba(0,0,0,.35)',
              }}
            >
              <div className="pointer-events-none absolute inset-0 mix-blend-screen" style={{ background: 'var(--paper-grain)' }} />
              <div
                className="pointer-events-none absolute inset-0 rounded-[inherit] transition-[box-shadow] duration-[400ms]"
                style={{ borderRadius: '50%', boxShadow: 'inset 0 0 0 4px color-mix(in oklab, var(--accent), transparent 40%)', '--accent': accent } as CSSProperties}
              />
            </div>
          </>
        )}
        {/* The layout box covers the whole table box; the round felt above is only its picture. */}
        <div data-testid="felt" className="absolute inset-0" style={{ '--accent': accent } as CSSProperties}>
          <TableShapeContext.Provider value={shape}>
            {overlay}
            <div className="absolute inset-0 flex flex-col overflow-hidden px-3 pb-2 pt-8 sm:px-6">
              <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col gap-2">{children}</div>
            </div>
          </TableShapeContext.Provider>
        </div>
        <Mascot cheerKey={cheerKey} />
      </motion.div>
      </div>
    </div>
  );
}
