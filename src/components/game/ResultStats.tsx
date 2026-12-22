import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import type { MyStatsResponse, RoomMeta } from '@last-card/protocol';
import { useT } from '@/lib/i18n/context';

interface ResultStatsProps {
  result: NonNullable<RoomMeta['myResult']>;
}

/** Results screen line: what this game did to my leaderboard record, and my rank now. */
export function ResultStats({ result }: ResultStatsProps) {
  const t = useT();
  const [stats, setStats] = useState<MyStatsResponse>(null);
  useEffect(() => {
    if (result === 'notCounted') return;
    let cancelled = false;
    // The room records the game before it pushes game over, so the fetch already sees it.
    import('@/lib/realtime/api')
      .then(({ getMyStats }) => getMyStats())
      .then((s) => { if (!cancelled) setStats(s); })
      .catch(() => { /* the rank line is a bonus; the +1 line still shows */ });
    return () => { cancelled = true; };
  }, [result]);

  if (result === 'notCounted') {
    return <p data-testid="result-stats" className="mt-3 text-xs text-lc-ink/60">{t.roundEnd.statsNotCounted}</p>;
  }
  return (
    <div data-testid="result-stats" className="mt-3 w-full rounded-xl bg-black/5 px-3 py-2 text-sm">
      <p className="font-bold">{result === 'won' ? t.roundEnd.statsWon : t.roundEnd.statsLost}</p>
      {stats && (
        <p className="text-lc-ink/70">
          {t.roundEnd.statsRank(stats.rank, stats.entry.wins, stats.entry.games)}
          {' · '}
          <Link to="/leaderboard" className="font-semibold underline">{t.roundEnd.statsLink}</Link>
        </p>
      )}
    </div>
  );
}
