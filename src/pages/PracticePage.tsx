import { useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { GameTable } from '@/components/game/GameTable';
import { PracticeGameSource } from '@/components/game/source/PracticeGameSource';
import { useAuth } from '@/lib/auth';
import { readHidePhoto } from '@/lib/avatar';
import { useT } from '@/lib/i18n/context';

const BOT_COUNTS = [1, 2, 3, 4, 5] as const;
const DEFAULT_BOTS = 3;

/** `?bots=1..5` preselects the picker; anything else falls back to the default. */
function parseBots(raw: string | null): number {
  const n = Number(raw);
  return raw !== null && Number.isInteger(n) && n >= BOT_COUNTS[0] && n <= BOT_COUNTS[BOT_COUNTS.length - 1] ? n : DEFAULT_BOTS;
}

// Local game against bots: no Firebase database/functions, so this route stays out of those chunks.
export function PracticePage() {
  const t = useT();
  const { nickname, user } = useAuth();
  const [params] = useSearchParams();
  // Test hook: a fixed `?seed=` makes the deal reproducible; absent or empty keeps the random deal.
  const seed = params.get('seed') || undefined;
  const [botCount, setBotCount] = useState<number>(() => parseBots(params.get('bots')));
  const [started, setStarted] = useState(false);

  if (!started) {
    return (
      <div className="mx-auto max-w-md space-y-5 p-10 text-center">
        <h1 className="text-2xl font-black">{t.practice.title}</h1>
        <div role="group" aria-label={t.practice.botCountLabel} className="flex justify-center gap-2">
          {BOT_COUNTS.map((n) => (
            <Button key={n} variant={n === botCount ? 'default' : 'outline'} aria-pressed={n === botCount} onClick={() => setBotCount(n)}>
              {n}
            </Button>
          ))}
        </div>
        <div className="flex justify-center gap-3">
          <Button size="lg" onClick={() => setStarted(true)}>{t.practice.start}</Button>
          <Link to="/" className={buttonVariants({ variant: 'outline', size: 'lg' })}>{t.practice.exit}</Link>
        </div>
      </div>
    );
  }

  return (
    <PracticeGameSource botCount={botCount} myName={nickname.trim() || t.practice.you} myPhotoUrl={readHidePhoto() ? undefined : user?.photoURL ?? undefined} seed={seed}>
      {/* Top-left corner: the practice table has no room code there. */}
      <div className="fixed left-3 top-3 z-40">
        <Link to="/" className={buttonVariants({ variant: 'ghost', size: 'sm' }) + ' h-11 rounded-xl bg-lc-ivory px-3.5 font-serif text-base font-semibold text-lc-ink shadow-[inset_0_0_0_1px_rgba(0,0,0,.14),var(--paper-lift)] hover:bg-lc-ivory hover:text-lc-ink hover:brightness-95'}>{t.practice.exit}</Link>
      </div>
      <GameTable />
    </PracticeGameSource>
  );
}
