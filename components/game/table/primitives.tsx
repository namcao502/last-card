'use client';
import { useEffect, useState } from 'react';
import { Layers } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useT } from '@/lib/i18n/context';

export function Overlay({ children, onClose }: { children: React.ReactNode; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()}>{children}</div>
    </div>
  );
}

export function Picker({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border bg-card p-5">
      <h3 className="mb-4 text-xl font-bold sm:text-2xl">{title}</h3>
      {/* Stack children vertically so any action (choose player / discard) sits BELOW the cards,
          not in line with them. Card collections wrap within their own row (see callers). */}
      <div className="flex flex-col gap-3">{children}</div>
    </div>
  );
}

/** Primary table action: brand-yellow CTA showing the selected-card count, with a ready-glow when
 *  cards are selected and a muted state when nothing is. */
export function PlaySelectedButton(
  { count, onClick, label, invalid = false }:
  { count: number; onClick: () => void; label?: string; invalid?: boolean },
) {
  const t = useT();
  const ready = count > 0 && !invalid;
  return (
    <button
      type="button"
      disabled={!ready}
      onClick={onClick}
      className={cn(
        'inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-base font-bold shadow-md transition-all duration-150 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-lc-yellow/60',
        ready && 'animate-play-ready bg-lc-yellow text-lc-ink hover:brightness-105 active:scale-95 motion-reduce:animate-none',
        !ready && invalid && 'cursor-not-allowed bg-lc-red/15 text-lc-red',
        !ready && !invalid && 'cursor-not-allowed bg-muted text-muted-foreground opacity-70',
      )}
    >
      <Layers className="h-5 w-5" />
      {count === 0 ? t.game.playSelected : (label ?? t.game.playCount(count))}
    </button>
  );
}

/** Flies its child in from (x, y) px to its resting spot on mount: a card animating from the
 *  player's seat into the center pile. Honors prefers-reduced-motion (no movement). */
export function FlyIn({ x, y, children }: { x: number; y: number; children: React.ReactNode }) {
  const reduce = typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const [landed, setLanded] = useState(reduce);
  useEffect(() => {
    if (reduce) return;
    const id = requestAnimationFrame(() => setLanded(true));
    return () => cancelAnimationFrame(id);
  }, [reduce]);
  return (
    <span
      className="block"
      style={{
        transform: landed ? 'none' : `translate(${x}px, ${y}px) scale(0.65) rotate(-12deg)`,
        opacity: landed ? 1 : 0,
        transition: reduce ? undefined : 'transform 600ms cubic-bezier(0.18,0.89,0.32,1.15), opacity 350ms ease-out',
      }}
    >
      {children}
    </span>
  );
}
