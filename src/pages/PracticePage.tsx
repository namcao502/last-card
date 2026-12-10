import { useState } from 'react';
import { Link } from 'react-router';
import { Button, buttonVariants } from '@/components/ui/button';
import { GameTable } from '@/components/game/GameTable';
import { PracticeGameSource } from '@/components/game/source/PracticeGameSource';
import { useAuth } from '@/lib/auth';
import { useT } from '@/lib/i18n/context';

const BOT_COUNTS = [1, 2, 3, 4, 5] as const;
const DEFAULT_BOTS = 3;

// Local game against bots: no Firebase database/functions, so this route stays out of those chunks.
export function PracticePage() {
  const t = useT();
  const { nickname } = useAuth();
  const [botCount, setBotCount] = useState<number>(DEFAULT_BOTS);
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
    <PracticeGameSource botCount={botCount} myName={nickname.trim() || t.practice.you}>
      <div className="mx-auto flex max-w-5xl justify-end px-4 pt-4">
        <Link to="/" className={buttonVariants({ variant: 'outline', size: 'sm' })}>{t.practice.exit}</Link>
      </div>
      <GameTable />
    </PracticeGameSource>
  );
}
