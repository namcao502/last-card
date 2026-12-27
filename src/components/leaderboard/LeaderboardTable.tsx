import type { LeaderboardEntry } from '@last-card/protocol';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { PlayerBadge } from '@/components/achievements/PlayerBadge';
import { winRate } from '@/lib/hooks/useLeaderboard';
import { useT } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';

interface LeaderboardTableProps {
  rows: LeaderboardEntry[];
  myUid: string | null;
}

/** Ranked rows; the signed-in player's row is highlighted. */
export function LeaderboardTable({ rows, myUid }: LeaderboardTableProps) {
  const t = useT();
  return (
    <table data-testid="leaderboard" className="w-full text-[15px]">
      <thead className="border-b-2 text-left text-sm text-muted-foreground [&_th]:font-medium sm:[&_th]:whitespace-nowrap">
        <tr>
          <th scope="col" className="w-12 px-3 py-3 text-center">{t.leaderboard.rank}</th>
          <th scope="col" className="px-3 py-3">{t.leaderboard.player}</th>
          <th scope="col" className="px-3 py-3 text-right">{t.leaderboard.wins}</th>
          <th scope="col" className="hidden px-3 py-3 text-right sm:table-cell">{t.leaderboard.games}</th>
          <th scope="col" className="px-3 py-3 text-right">{t.leaderboard.winRate}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => {
          const mine = row.uid === myUid;
          return (
            <tr key={row.uid} data-testid="leaderboard-row" className={cn('border-b last:border-0', mine && 'bg-primary/10')}>
              <td className="px-3 py-3 text-center">
                <span className={cn('font-heading text-xl font-semibold tabular-nums', i < 3 ? 'text-primary' : 'text-muted-foreground')}>{i + 1}</span>
              </td>
              {/* max-w-0: the cell takes the free width and a long name truncates instead of widening the table. */}
              <td className="w-full max-w-0 px-3 py-3">
                <span className="flex items-center gap-2.5">
                  <PlayerAvatar id={row.uid} name={row.name} photoUrl={row.photoUrl ?? undefined} className="h-9 w-9 shrink-0" />
                  <span className="truncate font-semibold">{row.name}</span>
                  {row.badge && <PlayerBadge id={row.badge} />}
                  {mine && <em className="rounded bg-primary px-1.5 text-xs font-semibold not-italic text-primary-foreground">{t.leaderboard.you}</em>}
                </span>
              </td>
              <td className="px-3 py-3 text-right font-bold tabular-nums">{row.wins}</td>
              <td className="hidden px-3 py-3 text-right tabular-nums text-muted-foreground sm:table-cell">{row.games}</td>
              <td className="px-3 py-3 text-right tabular-nums">{winRate(row)}%</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
