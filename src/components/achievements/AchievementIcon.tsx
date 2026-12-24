import {
  Award, Bomb, Crown, DoorOpen, Dumbbell, Feather, Flag, Flame, Footprints, Hammer, HandFist, HeartPulse, Hourglass, Layers, Medal,
  Palette, Rocket, Shield, Sparkles, Star, Swords, Timer, TrendingUp, Trophy, Users, VenetianMask, Weight, Zap, type LucideIcon,
} from 'lucide-react';
import type { AchievementId } from '@last-card/protocol';

const ICONS: Record<AchievementId, LucideIcon> = {
  firstGame: Flag, regular: Medal, veteran: Award,
  firstWin: Star, ace: Trophy, legend: Crown, streak: Flame, lastStanding: Swords,
  comeback: TrendingUp, ironSkin: Dumbbell, bigPlay: Layers, shieldMaster: Shield,
  fiveColors: Palette, deckOut: Hourglass, bombBlock: Bomb, duelist: HandFist, bigTable: Users,
  unstoppable: Zap, cleanWin: Feather, photoFinish: Footprints, survivor: HeartPulse, timeUp: Timer,
  bomber: Rocket, thief: VenetianMask, bigHit: Hammer, knockOut: DoorOpen,
  overload: Weight, collector: Sparkles,
};

/** Decorative glyph of one achievement; the name is always next to it. */
export function AchievementIcon({ id, className }: { id: AchievementId; className?: string }) {
  const Icon = ICONS[id];
  return <Icon aria-hidden className={className} />;
}
