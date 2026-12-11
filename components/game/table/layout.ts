const ARCH_CENTER = { left: 50, top: 40 };
const ARCH_RADIUS = { x: 34, y: 27 };
const BOT_AVATAR = '🤖';
const AVATARS = ['🦊', '🐼', '🐯', '🐸', '🐵', '🦁', '🐨', '🐙', '🦄', '🐧', '🐰', '🐻', '🦉', '🐢', '🐳', '🦋'];

/** Opponent k of n along the arch (left-middle, over the top, right-middle), in % of the stage. */
export function archSeatPos(k: number, n: number): { left: number; top: number } {
  if (n <= 1) return { left: ARCH_CENTER.left, top: ARCH_CENTER.top - ARCH_RADIUS.y };
  const angle = Math.PI - (k * Math.PI) / (n - 1);
  return {
    left: ARCH_CENTER.left + ARCH_RADIUS.x * Math.cos(angle),
    top: ARCH_CENTER.top - ARCH_RADIUS.y * Math.sin(angle),
  };
}

/** Stable emoji avatar from a hash of the id; bots always get the robot. */
export function avatarFor(id: string, isBot: boolean): string {
  if (isBot) return BOT_AVATAR;
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return AVATARS[(h >>> 0) % AVATARS.length];
}

/** Horizontal step between hand cards: overlap shrinks as the hand grows, capped at 0.66 * cardW. */
export function handStep(count: number, cardW: number, avail: number): number {
  if (count <= 1) return cardW;
  return Math.min(cardW * 0.66, (avail - cardW) / (count - 1));
}
