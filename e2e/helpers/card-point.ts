import type { Locator } from '@playwright/test';

/** A point (relative to the element's box) where the element itself is on top.
 *  The hand is an overlapping, tilted arc: a fixed offset can land on a neighbour or outside the
 *  rotated card, and Playwright then waits for the click until the test times out. */
export async function visiblePoint(card: Locator): Promise<{ x: number; y: number }> {
  await card.scrollIntoViewIfNeeded(); // waits for the card to stop moving (deal / arc animation)
  const point = await card.evaluate((el) => {
    const box = el.getBoundingClientRect();
    for (let fy = 0.5; fy <= 0.9; fy += 0.1) {
      for (let fx = 0.08; fx <= 0.92; fx += 0.06) {
        const x = box.left + box.width * fx;
        const y = box.top + box.height * fy;
        const hit = document.elementFromPoint(x, y);
        if (hit && (hit === el || el.contains(hit))) return { x: x - box.left, y: y - box.top };
      }
    }
    return null;
  });
  if (!point) throw new Error('No visible point on the card');
  return point;
}

export async function clickCard(card: Locator): Promise<void> {
  await card.click({ position: await visiblePoint(card) });
}

export async function tapCard(card: Locator): Promise<void> {
  await card.tap({ position: await visiblePoint(card) });
}
