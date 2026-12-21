import type { ReactNode } from 'react';

/** Centre of an element on screen and its larger side. */
export interface Box { x: number; y: number; size: number }

export const CHIP = 'flex h-9 min-w-9 items-center justify-center rounded-full border-2 border-lc-ivory px-2 text-sm font-black shadow-lg';

export function boxOf(el: Element | null): Box | null {
  if (!el) return null;
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2, size: Math.max(r.width, r.height) };
}

/** A seat's avatar on screen (opponents on the rim, me in the status dock), or null when not shown. */
export const seatBox = (id: string | null | undefined): Box | null =>
  (id ? boxOf(document.querySelector(`[data-seat-id="${id}"]`)) : null);

export const pileBox = (): Box | null => boxOf(document.querySelector('[data-testid="discard-pile"]'));

/** Every seat on screen except `exceptId`, in document order. */
export function otherSeatBoxes(exceptId: string): Box[] {
  return [...document.querySelectorAll('[data-seat-id]')]
    .filter((el) => el.getAttribute('data-seat-id') !== exceptId)
    .map((el) => boxOf(el))
    .filter((b): b is Box => b !== null);
}

/** Absolutely placed at a screen point, centred on it. */
export function At({ box, children }: { box: Box; children: ReactNode }) {
  return <div className="absolute -translate-x-1/2 -translate-y-1/2" style={{ left: box.x, top: box.y }}>{children}</div>;
}
