import {
  Award, Bomb, Crown, Dumbbell, Flag, Flame, HandFist, Hourglass, Layers, Medal, Palette, Shield, Sparkles, Star, Swords, TrendingUp, Trophy, Users, Weight, type LucideIcon,
} from 'lucide-react';
import type { AchievementId } from '@last-card/protocol';

const ICONS: Record<AchievementId, LucideIcon> = {
  firstGame: Flag, regular: Medal, veteran: Award,
  firstWin: Star, ace: Trophy, legend: Crown, streak: Flame, lastStanding: Swords,
  comeback: TrendingUp, ironSkin: Dumbbell, bigPlay: Layers, shieldMaster: Shield,
  fiveColors: Palette, deckOut: Hourglass, bombBlock: Bomb, duelist: HandFist, bigTable: Users,
  overload: Weight, collector: Sparkles,
};

/** Decorative glyph of one achievement; the name is always next to it. */
export function AchievementIcon({ id, className }: { id: AchievementId; className?: string }) {
  const Icon = ICONS[id];
  return <Icon aria-hidden className={className} />;
}
