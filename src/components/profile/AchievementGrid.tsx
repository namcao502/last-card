import { useEffect, useState } from 'react';
import type { AchievementStatus } from '@last-card/protocol';
import { AchievementIcon } from '@/components/achievements/AchievementIcon';
import { useLocale, useT } from '@/lib/i18n/context';
import { getMyAchievements } from '@/lib/realtime/api';
import { cn } from '@/lib/utils';

type Load = { status: 'loading' | 'error' } | { status: 'ready'; items: AchievementStatus[] };

/** The signed-in player's badges: unlocked ones lit with their date, locked ones dimmed with progress. */
export function AchievementGrid() {
  const t = useT();
  const [load, setLoad] = useState<Load>({ status: 'loading' });
  useEffect(() => {
    let cancelled = false;
    getMyAchievements()
      .then((items) => { if (!cancelled) setLoad({ status: 'ready', items }); })
      .catch((e: unknown) => {
        console.error('Could not load achievements', e);
        if (!cancelled) setLoad({ status: 'error' });
      });
    return () => { cancelled = true; };
  }, []);

  return (
    <section aria-labelledby="achievements-title" className="space-y-4 rounded-xl border bg-card p-5">
      <header>
        <h2 id="achievements-title" className="flex items-baseline justify-between text-xl font-black">
          {t.achievements.title}
          {load.status === 'ready' && (
            <span className="text-sm font-semibold tabular-nums text-muted-foreground">
              {t.achievements.count(load.items.filter((a) => a.unlockedAt !== null).length, load.items.length)}
            </span>
          )}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t.achievements.subtitle}</p>
      </header>
      {load.status === 'loading' && <p className="text-muted-foreground">{t.common.loading}</p>}
      {load.status === 'error' && <p className="text-destructive">{t.achievements.error}</p>}
      {load.status === 'ready' && (
        <ul className="grid gap-3 sm:grid-cols-2">
          {load.items.map((a) => <AchievementCard key={a.id} achievement={a} />)}
        </ul>
      )}
    </section>
  );
}

function AchievementCard({ achievement: { id, value, goal, unlockedAt } }: { achievement: AchievementStatus }) {
  const t = useT();
  const [locale] = useLocale();
  const { name, hint } = t.achievements.items[id];
  const unlocked = unlockedAt !== null;
  return (
    <li data-testid={`achievement-${id}`} data-unlocked={unlocked} className={cn('flex items-center gap-3 rounded-xl border-2 p-3', unlocked ? 'border-primary/50 bg-primary/10' : 'border-dashed border-border')}>
      <span className={cn('grid h-11 w-11 shrink-0 place-items-center rounded-full', unlocked ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground')}>
        <AchievementIcon id={id} className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className={cn('font-bold', !unlocked && 'text-muted-foreground')}>{name}</p>
        <p className="text-xs text-muted-foreground">{hint}</p>
        {unlocked && <p className="mt-1 text-xs font-semibold">{t.achievements.unlockedOn(new Date(unlockedAt).toLocaleDateString(locale))}</p>}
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
