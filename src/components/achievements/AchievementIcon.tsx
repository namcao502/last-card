import {
  Award, Crown, Dumbbell, Flag, Flame, Layers, Medal, Shield, Sparkles, Star, Swords, TrendingUp, Trophy, Weight, type LucideIcon,
} from 'lucide-react';
import type { AchievementId } from '@last-card/protocol';

const ICONS: Record<AchievementId, LucideIcon> = {
  firstGame: Flag, regular: Medal, veteran: Award,
  firstWin: Star, ace: Trophy, legend: Crown, streak: Flame, lastStanding: Swords,
  comeback: TrendingUp, ironSkin: Dumbbell, bigPlay: Layers, shieldMaster: Shield,
  overload: Weight, collector: Sparkles,
};

/** Decorative glyph of one achievement; the name is always next to it. */
export function AchievementIcon({ id, className }: { id: AchievementId; className?: string }) {
  const Icon = ICONS[id];
  return <Icon aria-hidden className={className} />;
}
