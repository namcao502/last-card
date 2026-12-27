import type { LeaderboardEntry } from '@last-card/protocol';
import { CARD_SIZE_LARGE, CardBack, Glyph } from '@/components/game/CardBack';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { Mascot } from '@/components/game/table/Mascot';
import type { TableTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

/** Seats left to right: second, first, third. */
const SEATS: readonly { rank: number; panel: string; place: string }[] = [
  { rank: 2, panel: 'bg-lc-blue text-lc-ivory', place: '-rotate-9 translate-y-5' },
  { rank: 1, panel: 'bg-lc-yellow text-lc-ink', place: 'z-10' },
  { rank: 3, panel: 'bg-lc-red text-lc-ivory', place: 'rotate-9 translate-y-5' },
];

/** The top three as playing cards; a place nobody holds yet stays face down. Decorative: the table below carries the same data. */
export function PodiumCards({ rows, theme }: { rows: LeaderboardEntry[]; theme: TableTheme }) {
  return (
    <div aria-hidden data-table-theme={theme} data-testid="podium" className="relative mx-auto flex w-fit pt-14 md:scale-115">
      <Mascot cheerKey={0} className="left-1/2 top-0" />
      {SEATS.map(({ rank, panel, place }) => {
        const player = rows[rank - 1];
        return (
          <div key={rank} className={cn('relative -mx-1', place)}>
            {player ? <PlayerCard player={player} rank={rank} panel={panel} /> : <CardBack large />}
          </div>
        );
      })}
    </div>
  );
}

function PlayerCard({ player, rank, panel }: { player: LeaderboardEntry; rank: number; panel: string }) {
  const corner = 'absolute font-heading text-[22px] font-black leading-none';
  return (
    <span data-testid="podium-player" className={cn('relative block rounded-[14px] bg-lc-ivory shadow-[inset_0_0_0_1px_rgba(0,0,0,.14),var(--paper-lift)]', CARD_SIZE_LARGE)}>
      <span className={cn('absolute inset-[5px] flex flex-col items-center justify-center gap-1.5 rounded-[10px] px-2 pt-3 sm:pb-3 sm:pt-0', panel)} style={{ backgroundImage: 'var(--paper-grain)' }}>
        <Glyph text={String(rank)} className={cn(corner, 'left-2 top-1.5')} />
        <Glyph text={String(rank)} className={cn(corner, 'bottom-1.5 right-2 hidden rotate-180 sm:block')} />
        <PlayerAvatar id={player.uid} name={player.name} photoUrl={player.photoUrl ?? undefined} className="h-11 w-11 ring-2 ring-lc-ivory sm:h-14 sm:w-14" />
        <span className="max-w-full truncate text-xs font-bold">{player.name}</span>
      </span>
    </span>
  );
}
