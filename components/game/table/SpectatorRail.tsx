import { Eye } from 'lucide-react';
import { useT } from '@/lib/i18n/context';
import type { SeatRow } from '@/lib/hooks/useRoom';
import { PlayerAvatar } from '../PlayerAvatar';

const SHOWN_MAX = 5;

/** Spectators as a slim vertical rail on the felt's left edge: eye badge, then small avatars. */
export function SpectatorRail({ spectators }: { spectators: SeatRow[] }) {
  const t = useT();
  const shown = spectators.slice(0, SHOWN_MAX);
  const more = spectators.length - shown.length;
  return (
    <div
      role="group"
      aria-label={t.game.spectatorsLabel}
      className="absolute left-2 top-1/2 z-30 flex -translate-y-1/2 flex-col items-center gap-1.5 rounded-full border-2 border-[var(--frame2)] bg-lc-ink/80 p-1 sm:left-4"
    >
      <span aria-hidden className="grid h-6 w-6 place-items-center rounded-full bg-[var(--frame2)] text-lc-ink sm:h-7 sm:w-7">
        <Eye className="h-3.5 w-3.5 sm:h-4 sm:w-4" strokeWidth={2.5} />
      </span>
      {shown.map((s) => (
        <span key={s.id} title={s.name} className="block rounded-full ring-2 ring-lc-ivory">
          <PlayerAvatar id={s.id} name={s.name} photoUrl={s.photoUrl} className="h-7 w-7 sm:h-8 sm:w-8" />
        </span>
      ))}
      {more > 0 && <span className="pb-0.5 font-sans text-[11px] font-bold text-lc-ivory">+{more}</span>}
    </div>
  );
}
