import { Link } from 'react-router';
import { toast } from 'sonner';
import type { Profile } from '@last-card/protocol';
import { SiteHeader } from '@/components/marketing/SiteHeader';
import { SiteFooter } from '@/components/marketing/SiteFooter';
import { SceneBackdrop } from '@/components/game/table/SceneBackdrop';
import { AchievementGrid } from '@/components/profile/AchievementGrid';
import { ProfileForm } from '@/components/profile/ProfileForm';
import { Button } from '@/components/ui/button';
import { useAchievements } from '@/lib/hooks/useAchievements';
import { useAuth } from '@/lib/auth-context';
import { useT } from '@/lib/i18n/context';
import { PAGE_WIDTH, SKY_BESIDE_TEXT } from '@/lib/layout';
import { applyProfile, readLocalProfile } from '@/lib/profile';
import { saveProfile } from '@/lib/realtime/api';
import { useTableTheme } from '@/lib/theme';
import { cn } from '@/lib/utils';

export function ProfilePage() {
  const t = useT();
  const { user, ready, nickname, setNickname, signInGoogle } = useAuth();
  const achievements = useAchievements();
  const [theme] = useTableTheme();

  const save = async (profile: Profile): Promise<void> => {
    try {
      // Apply what the server kept: it turns a locked card back into classic.
      applyProfile(await saveProfile(profile), setNickname);
      toast.success(t.profile.saved);
    } catch {
      toast.error(t.profile.saveError);
    }
  };

  return (
    <main>
      <SiteHeader hideSignIn={ready && !user} />
      <section className={cn('relative isolate overflow-hidden', !user && 'min-h-[calc(100svh-132px)]')}>
        {/* The game's scenery, as on the home page and the leaderboard. */}
        <div aria-hidden data-table-theme={theme} className="absolute inset-0 -z-10 -scale-x-100" style={{ background: 'linear-gradient(var(--sky1), var(--sky2))' }}>
          <SceneBackdrop theme={theme} skyClassName={theme === 'neon' ? undefined : cn('max-md:invisible', SKY_BESIDE_TEXT)} />
        </div>
        <div className={cn(PAGE_WIDTH, 'pb-12 pt-6 md:pb-16 md:pt-8')}>
          <Link to="/" className="inline-flex min-h-11 items-center text-sm font-semibold text-foreground/80 hover:text-foreground">&larr; {t.common.backToHome}</Link>
          <header className="mb-6 mt-2">
            <h1 className="font-heading text-[clamp(34px,5vw,54px)] font-semibold leading-[1.1] tracking-[-0.02em]">{t.profile.title}</h1>
            <p className="mt-2 max-w-[42ch] text-[15px] text-foreground/80 md:text-lg">{t.profile.subtitle}</p>
          </header>
          {!ready && <p className="font-semibold">{t.common.loading}</p>}
          {ready && !user && (
            <div className="max-w-md space-y-4 rounded-2xl border bg-card p-6">
              <p>{t.profile.signIn}</p>
              <Button size="lg" onClick={() => { signInGoogle().catch(() => {}); }}>{t.header.signIn}</Button>
            </div>
          )}
          {ready && user && (
            // Keyed by account and nickname: a sign-in sync that lands after mount resets the draft to the saved values.
            <ProfileForm
              key={`${user.uid}:${nickname}`}
              uid={user.uid}
              photoUrl={user.photoURL ?? undefined}
              initial={readLocalProfile(nickname, user.displayName ?? '')}
              unlocked={achievements.unlocked}
              onSave={save}
            />
          )}
        </div>
      </section>
      <div className={PAGE_WIDTH}>
        {ready && user && <div className="py-10"><AchievementGrid load={achievements.load} onBadge={achievements.setBadge} /></div>}
        <SiteFooter />
      </div>
    </main>
  );
}
