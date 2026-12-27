import type { CSSProperties } from 'react';
import type { Profile } from '@last-card/protocol';
import { CardBack } from '@/components/game/CardBack';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { SceneBackdrop } from '@/components/game/table/SceneBackdrop';
import { CARD_BACK_COLOR } from '@/lib/card-back';
import { useT } from '@/lib/i18n/context';

const FAN = [-24, -12, 0, 12, 24];

/** The seat other players see, live from the draft: theme, card back, avatar and name. */
export function ProfilePreview({ draft, uid, photoUrl }: { draft: Profile; uid: string; photoUrl?: string }) {
  const t = useT();
  const name = draft.displayName.trim();
  // The classic back follows the table theme instead of having a colour of its own.
  const back = draft.cardBack === 'classic' ? 'var(--frame)' : CARD_BACK_COLOR[draft.cardBack];
  return (
    <figure
      data-testid="profile-preview"
      data-table-theme={draft.tableTheme}
      className="relative isolate m-0 flex min-h-56 flex-col items-center justify-center overflow-hidden rounded-xl px-4 pb-4 pt-6"
      style={{ '--card-back': back, background: 'linear-gradient(var(--sky1), var(--sky2))' } as CSSProperties}
    >
      <div aria-hidden className="absolute inset-0 -z-10"><SceneBackdrop theme={draft.tableTheme} skyClassName="invisible" /></div>
      <div aria-hidden className="flex">
        {FAN.map((deg) => (
          <span key={deg} className="-mx-2.5" style={{ transform: `translateY(${Math.abs(deg) * 0.45}px) rotate(${deg}deg)` }}><CardBack small /></span>
        ))}
      </div>
      <PlayerAvatar
        id={uid}
        name={name || '?'}
        photoUrl={draft.avatar === 'photo' ? photoUrl : undefined}
        className="relative -mt-5 h-20 w-20 border-4 border-[var(--frame2)] shadow-[var(--paper-lift)]"
      />
      <span className="mt-2 max-w-full truncate rounded-lg bg-lc-ivory px-3 py-1 font-semibold text-lc-ink shadow-[var(--paper-lift)]">{name || '...'}</span>
      <figcaption className="mt-4 rounded-full bg-lc-ink/80 px-3 py-1 text-xs font-medium text-lc-ivory">{t.profile.preview}</figcaption>
    </figure>
  );
}
