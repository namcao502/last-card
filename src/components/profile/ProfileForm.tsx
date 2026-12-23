import { useState, type CSSProperties, type ReactNode } from 'react';
import { Lock } from 'lucide-react';
import type { AchievementId, CardBackId, Profile } from '@last-card/protocol';
import { CARD_BACK_REWARDS } from '@last-card/protocol/achievements';
import { CardBack } from '@/components/game/CardBack';
import { PlayerAvatar } from '@/components/game/PlayerAvatar';
import { Button } from '@/components/ui/button';
import { CARD_BACK_COLOR, CARD_BACKS } from '@/lib/card-back';
import { useT } from '@/lib/i18n/context';
import { DISPLAY_NAME_MAX } from '@/lib/profile';
import { TABLE_THEME_SWATCH, TABLE_THEMES } from '@/lib/theme';
import { cn } from '@/lib/utils';

interface ProfileFormProps {
  initial: Profile;
  uid: string;
  /** The account's Google photo, previewed when the avatar is set to photo. */
  photoUrl?: string;
  /** Unlocked achievements; they open the reward card backs. */
  unlocked: ReadonlySet<AchievementId>;
  onSave: (profile: Profile) => Promise<void>;
}

const CHOICE = 'flex items-center gap-2 rounded-xl border-2 px-3 py-2 text-sm font-semibold transition-colors';
const choiceClass = (selected: boolean) => cn(CHOICE, selected ? 'border-primary bg-primary/10' : 'border-border hover:border-foreground/30');

/** Edits a draft of the profile; nothing is applied until Save. */
export function ProfileForm({ initial, uid, photoUrl, unlocked, onSave }: ProfileFormProps) {
  const t = useT();
  const [draft, setDraft] = useState<Profile>(initial);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Profile>(key: K, value: Profile[K]) => setDraft((d) => ({ ...d, [key]: value }));
  const nameMissing = draft.displayName.trim() === '';

  const submit = async () => {
    if (nameMissing) return;
    setBusy(true);
    try { await onSave({ ...draft, displayName: draft.displayName.trim() }); }
    finally { setBusy(false); }
  };

  return (
    <form className="space-y-6 rounded-xl border bg-card p-5" onSubmit={(e) => { e.preventDefault(); void submit(); }}>
      <Field label={t.profile.displayName} htmlFor="profile-name">
        <input
          id="profile-name"
          value={draft.displayName}
          maxLength={DISPLAY_NAME_MAX}
          onChange={(e) => set('displayName', e.target.value)}
          className="h-11 w-full max-w-xs rounded-lg border bg-background px-3 text-base"
        />
        <p className={cn('mt-1 text-xs', nameMissing ? 'text-destructive' : 'text-muted-foreground')}>
          {nameMissing ? t.profile.nameRequired : t.profile.displayNameHint}
        </p>
      </Field>

      <Field label={t.profile.avatar}>
        <div className="flex flex-wrap gap-2">
          {(['photo', 'drawing'] as const).map((kind) => (
            <button key={kind} type="button" aria-pressed={draft.avatar === kind} onClick={() => set('avatar', kind)} className={choiceClass(draft.avatar === kind)}>
              <PlayerAvatar id={uid} name={draft.displayName || '?'} photoUrl={kind === 'photo' ? photoUrl : undefined} className="h-9 w-9 ring-1 ring-border" />
              {kind === 'photo' ? t.profile.avatarPhoto : t.profile.avatarDrawing}
            </button>
          ))}
        </div>
      </Field>

      <Field label={t.profile.tableTheme}>
        <div className="flex flex-wrap gap-2">
          {TABLE_THEMES.map((id) => (
            <button key={id} type="button" aria-pressed={draft.tableTheme === id} onClick={() => set('tableTheme', id)} className={choiceClass(draft.tableTheme === id)}>
              <span aria-hidden className="h-6 w-6 rounded-full" style={{ background: TABLE_THEME_SWATCH[id] }} />
              {t.game.themes[id]}
            </button>
          ))}
        </div>
      </Field>

      <Field label={t.profile.cardBack}>
        <div className="flex flex-wrap gap-3">
          {CARD_BACKS.map((id: CardBackId) => {
            const reward = CARD_BACK_REWARDS[id];
            const locked = reward !== undefined && !unlocked.has(reward);
            return (
              <button key={id} type="button" disabled={locked} aria-pressed={draft.cardBack === id} onClick={() => set('cardBack', id)} className={cn(choiceClass(draft.cardBack === id), 'flex-col', locked && 'border-dashed text-muted-foreground hover:border-border')}>
                <span className={cn(locked && 'opacity-50')} style={{ '--card-back': CARD_BACK_COLOR[id] } as CSSProperties}><CardBack small /></span>
                {t.profile.cardBacks[id]}
                {locked && (
                  <span className="flex max-w-28 items-center gap-1 text-left text-xs font-normal">
                    <Lock aria-hidden className="h-3 w-3 shrink-0" />{t.profile.cardBackLocked(t.achievements.items[reward].name)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </Field>

      <label className="flex items-center gap-3 text-sm font-semibold">
        <input type="checkbox" checked={draft.sound} onChange={(e) => set('sound', e.target.checked)} className="h-5 w-5 accent-[var(--primary)]" />
        {t.profile.sound}
      </label>

      <Button type="submit" size="lg" disabled={busy || nameMissing}>{busy ? t.common.processing : t.profile.save}</Button>
    </form>
  );
}

function Field({ label, htmlFor, children }: { label: string; htmlFor?: string; children: ReactNode }) {
  return (
    <div>
      {htmlFor ? <label htmlFor={htmlFor} className="mb-2 block text-sm font-bold">{label}</label> : <p className="mb-2 text-sm font-bold">{label}</p>}
      {children}
    </div>
  );
}
