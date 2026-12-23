import type { LeaderboardEntry } from '@last-card/protocol';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { PlayerBadge } from '@/components/achievements/PlayerBadge';
import { winRate } from '@/lib/hooks/useLeaderboard';
import { useT } from '@/lib/i18n/context';
import { cn } from '@/lib/utils';

/** Medal tint for the top three rows. */
const PODIUM = ['bg-amber-400 text-amber-950', 'bg-slate-300 text-slate-900', 'bg-orange-400 text-orange-950'];

interface LeaderboardTableProps {
  rows: LeaderboardEntry[];
  myUid: string | null;
}

/** Ranked rows; the signed-in player's row is highlighted. */
export function LeaderboardTable({ rows, myUid }: LeaderboardTableProps) {
  const t = useT();
  return (
    <table data-testid="leaderboard" className="w-full overflow-hidden rounded-xl border bg-card text-sm">
      <thead className="border-b text-left text-xs uppercase tracking-wider text-muted-foreground">
        <tr>
          <th scope="col" className="w-12 px-3 py-2 text-center">{t.leaderboard.rank}</th>
          <th scope="col" className="px-3 py-2">{t.leaderboard.player}</th>
          <th scope="col" className="px-3 py-2 text-right">{t.leaderboard.wins}</th>
          <th scope="col" className="hidden px-3 py-2 text-right sm:table-cell">{t.leaderboard.games}</th>
          <th scope="col" className="px-3 py-2 text-right">{t.leaderboard.winRate}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row, i) => {
          const mine = row.uid === myUid;
          return (
            <tr key={row.uid} data-testid="leaderboard-row" className={cn('border-b last:border-0', mine && 'bg-primary/10')}>
              <td className="px-3 py-2 text-center">
                <span className={cn('inline-grid h-7 w-7 place-items-center rounded-full font-bold', PODIUM[i] ?? 'text-muted-foreground')}>{i + 1}</span>
              </td>
              {/* max-w-0: the cell takes the free width and a long name truncates instead of widening the table. */}
              <td className="w-full max-w-0 px-3 py-2">
                <span className="flex items-center gap-2.5">
                  <PlayerAvatar id={row.uid} name={row.name} photoUrl={row.photoUrl ?? undefined} className="h-8 w-8 shrink-0" />
                  <span className="truncate font-semibold">{row.name}</span>
                  {row.badge && <PlayerBadge id={row.badge} />}
                  {mine && <em className="rounded bg-primary px-1.5 text-[10px] font-bold not-italic text-primary-foreground">{t.leaderboard.you}</em>}
                </span>
              </td>
              <td className="px-3 py-2 text-right font-bold tabular-nums">{row.wins}</td>
              <td className="hidden px-3 py-2 text-right tabular-nums text-muted-foreground sm:table-cell">{row.games}</td>
              <td className="px-3 py-2 text-right tabular-nums">{winRate(row)}%</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
