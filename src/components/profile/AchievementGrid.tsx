import { useState } from 'react';
import { toast } from 'sonner';
import type { AchievementId, AchievementStatus } from '@last-card/protocol';
import { AchievementIcon } from '@/components/achievements/AchievementIcon';
import { ACHIEVEMENT_GROUP_IDS, ACHIEVEMENT_GROUPS } from '@/lib/achievement-groups';
import { rewardBackOf } from '@/lib/card-back';
import type { AchievementsLoad } from '@/lib/hooks/useAchievements';
import { useLocale, useT } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';

interface AchievementGridProps {
  load: AchievementsLoad;
  onBadge: (badge: AchievementId | null) => Promise<void>;
}

/** The signed-in player's badges: unlocked ones lit with their date, locked ones dimmed with progress. */
export function AchievementGrid({ load, onBadge }: AchievementGridProps) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const items = load.status === 'ready' ? load.data.items : [];
  const unlockedIn = (list: AchievementStatus[]): number => list.filter((a) => a.unlockedAt !== null).length;
  const unlockedCount = unlockedIn(items);
  const groups = ACHIEVEMENT_GROUP_IDS
    .map((id) => ({ id, items: ACHIEVEMENT_GROUPS[id].flatMap((a) => items.find((i) => i.id === a) ?? []) }))
    .filter((g) => g.items.length !== 0);
  const pickBadge = async (badge: AchievementId | null): Promise<void> => {
    setBusy(true);
    try {
      await onBadge(badge);
    } catch (e) {
      console.error('Could not save the badge', e);
      toast.error(t.achievements.badgeError);
    } finally {
      setBusy(false);
    }
  };

  return (
    <section aria-labelledby="achievements-title" className="space-y-6">
      <header>
        <h2 id="achievements-title" className="flex items-baseline justify-between font-heading text-2xl font-black sm:text-3xl">
          {t.achievements.title}
          {load.status === 'ready' && (
            <span className="text-sm font-semibold tabular-nums text-muted-foreground">{t.achievements.count(unlockedCount, items.length)}</span>
          )}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t.achievements.subtitle}</p>
        {unlockedCount !== 0 && <p className="mt-1 text-sm text-muted-foreground">{t.achievements.badgeHint}</p>}
      </header>
      {load.status === 'loading' && <p className="text-muted-foreground">{t.common.loading}</p>}
      {load.status === 'error' && <p className="text-destructive">{t.achievements.error}</p>}
      {load.status === 'ready' && (
        groups.map((g) => (
          <section key={g.id} aria-labelledby={`achievements-${g.id}`}>
            <h3 id={`achievements-${g.id}`} className="mb-3 flex items-baseline gap-2 font-heading text-lg font-bold">
              {t.achievements.groups[g.id]}
              <span className="font-sans text-sm font-semibold tabular-nums text-muted-foreground">{t.achievements.count(unlockedIn(g.items), g.items.length)}</span>
            </h3>
            <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {g.items.map((a) => (
                <AchievementCard key={a.id} achievement={a} isBadge={load.data.badge === a.id} busy={busy} onBadge={(badge) => void pickBadge(badge)} />
              ))}
            </ul>
          </section>
        ))
      )}
    </section>
  );
}

interface AchievementCardProps {
  achievement: AchievementStatus;
  isBadge: boolean;
  busy: boolean;
  onBadge: (badge: AchievementId | null) => void;
}

function AchievementCard({ achievement: { id, value, goal, unlockedAt }, isBadge, busy, onBadge }: AchievementCardProps) {
  const t = useT();
  const [locale] = useLocale();
  const { name, hint } = t.achievements.items[id];
  const reward = rewardBackOf(id);
  const unlocked = unlockedAt !== null;
  return (
    <li data-testid={`achievement-${id}`} data-unlocked={unlocked} className={cn('flex items-center gap-3 rounded-xl border-2 p-3', unlocked ? 'border-primary/50 bg-primary/10' : 'border-border bg-card')}>
      <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-full', unlocked ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
        <AchievementIcon id={id} className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('font-bold', !unlocked && 'text-muted-foreground')}>{name}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
        {reward && <p className="mt-0.5 text-xs font-semibold text-muted-foreground">{t.achievements.reward(t.profile.cardBacks[reward])}</p>}
        {unlocked && <p className="mt-1 text-xs font-semibold">{t.achievements.unlockedOn(new Date(unlockedAt).toLocaleDateString(locale))}</p>}
        {unlocked && (
          <button
            type="button"
            aria-pressed={isBadge}
            aria-label={`${isBadge ? t.achievements.badgeShown : t.achievements.showBadge}: ${name}`}
            disabled={busy}
            onClick={() => onBadge(isBadge ? null : id)}
            className={cn('mt-1.5 min-h-8 rounded-full border px-3 text-xs font-semibold disabled:opacity-60', isBadge ? 'border-primary bg-primary text-primary-foreground' : 'border-primary/50 hover:bg-primary/10')}
          >
            {isBadge ? t.achievements.badgeShown : t.achievements.showBadge}
          </button>
        )}
        {!unlocked && goal > 1 && (
          <div className="mt-1.5 flex items-center gap-2">
            <div role="progressbar" aria-label={name} aria-valuemin={0} aria-valuenow={value} aria-valuemax={goal} className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-primary" style={{ width: `${(value / goal) * 100}%` }} />
            </div>
            <span className="text-xs font-semibold tabular-nums text-muted-foreground">{value}/{goal}</span>
          </div>
        )}
      </div>
    </li>
  );
}
